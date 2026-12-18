use std::{
    collections::BTreeSet,
    fs,
    path::{Path, PathBuf},
};

const EXPECTED_LINTS: [&str; 10] = [
    "clippy::allow_attributes",
    "clippy::allow_attributes_without_reason",
    "clippy::unwrap_used",
    "clippy::expect_used",
    "clippy::panic",
    "clippy::string_slice",
    "clippy::cast_possible_truncation",
    "clippy::cast_sign_loss",
    "clippy::cast_possible_wrap",
    "clippy::disallowed_methods",
];

fn src_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("src")
}

fn deny_list(file: &str) -> BTreeSet<String> {
    let path = src_dir().join(file);
    let text = fs::read_to_string(&path).unwrap();
    let start = text
        .find("#![deny(")
        .unwrap_or_else(|| panic!("{file} has no #![deny(...)]"))
        + "#![deny(".len();
    let end = start + text[start..].find(")]").unwrap();
    text[start..end]
        .split(',')
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .map(str::to_owned)
        .collect()
}

#[test]
fn lib_and_main_deny_exactly_the_expected_lints() {
    let expected: BTreeSet<String> = EXPECTED_LINTS.iter().map(|l| (*l).to_owned()).collect();
    assert_eq!(
        deny_list("lib.rs"),
        expected,
        "backend/src/lib.rs #![deny(...)] differs from the expected ten lints"
    );
    assert_eq!(
        deny_list("main.rs"),
        expected,
        "backend/src/main.rs #![deny(...)] differs from the expected ten lints"
    );
}

fn is_ident_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_'
}

fn blank(out: &mut [u8], from: usize, to: usize) {
    for b in &mut out[from..to] {
        if *b != b'\n' {
            *b = b' ';
        }
    }
}

fn utf8_len(lead: u8) -> usize {
    match lead {
        0xF0..=0xFF => 4,
        0xE0..=0xEF => 3,
        0xC0..=0xDF => 2,
        _ => 1,
    }
}

fn raw_string_end(src: &[u8], quote: usize, hashes: usize) -> usize {
    let mut j = quote + 1;
    while j < src.len() {
        if src[j] == b'"' && src[j + 1..].iter().take(hashes).all(|&b| b == b'#') {
            return (j + 1 + hashes).min(src.len());
        }
        j += 1;
    }
    src.len()
}

fn without_comments_and_literals(source: &str) -> String {
    let src = source.as_bytes();
    let mut out = src.to_vec();
    let mut i = 0;
    while i < src.len() {
        let b = src[i];
        if b == b'/' && src.get(i + 1) == Some(&b'/') {
            let end = src[i..]
                .iter()
                .position(|&c| c == b'\n')
                .map_or(src.len(), |p| i + p);
            blank(&mut out, i, end);
            i = end;
        } else if b == b'/' && src.get(i + 1) == Some(&b'*') {
            let mut depth = 0;
            let mut j = i;
            while j < src.len() {
                if src[j..].starts_with(b"/*") {
                    depth += 1;
                    j += 2;
                } else if src[j..].starts_with(b"*/") {
                    depth -= 1;
                    j += 2;
                    if depth == 0 {
                        break;
                    }
                } else {
                    j += 1;
                }
            }
            blank(&mut out, i, j);
            i = j;
        } else if b == b'r' && raw_string_start(src, i).is_some() {
            let (quote, hashes) = raw_string_start(src, i).unwrap_or((i, 0));
            let end = raw_string_end(src, quote, hashes);
            blank(&mut out, i, end);
            i = end;
        } else if b == b'"' {
            let mut j = i + 1;
            while j < src.len() && src[j] != b'"' {
                j += if src[j] == b'\\' { 2 } else { 1 };
            }
            let end = (j + 1).min(src.len());
            blank(&mut out, i, end);
            i = end;
        } else if b == b'\'' {
            let end = char_literal_end(src, i);
            if let Some(end) = end {
                blank(&mut out, i, end);
                i = end;
            } else {
                i += 1;
            }
        } else {
            i += 1;
        }
    }
    String::from_utf8(out).unwrap()
}

fn raw_string_start(src: &[u8], r: usize) -> Option<(usize, usize)> {
    let prefix_ok = match r.checked_sub(1).map(|p| src[p]) {
        None => true,
        Some(b'b') => r < 2 || !is_ident_byte(src[r - 2]),
        Some(p) => !is_ident_byte(p),
    };
    if !prefix_ok {
        return None;
    }
    let hashes = src[r + 1..].iter().take_while(|&&b| b == b'#').count();
    (src.get(r + 1 + hashes) == Some(&b'"')).then_some((r + 1 + hashes, hashes))
}

fn char_literal_end(src: &[u8], quote: usize) -> Option<usize> {
    let next = *src.get(quote + 1)?;
    if next == b'\\' {
        let mut j = quote + 2;
        while j < src.len() && src[j] != b'\'' {
            j += 1;
        }
        return Some((j + 1).min(src.len()));
    }
    let close = quote + 1 + utf8_len(next);
    (src.get(close) == Some(&b'\'')).then_some(close + 1)
}

fn silencer_lines(source: &str) -> Vec<usize> {
    let code = without_comments_and_literals(source);
    let bytes = code.as_bytes();
    let mut lines = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] != b'#' {
            i += 1;
            continue;
        }
        let mut j = i + 1;
        while bytes.get(j).is_some_and(u8::is_ascii_whitespace) {
            j += 1;
        }
        if bytes.get(j) == Some(&b'!') {
            j += 1;
            while bytes.get(j).is_some_and(u8::is_ascii_whitespace) {
                j += 1;
            }
        }
        if bytes.get(j) != Some(&b'[') {
            i += 1;
            continue;
        }
        let body_start = j + 1;
        let mut depth = 1;
        let mut k = body_start;
        while k < bytes.len() && depth > 0 {
            match bytes[k] {
                b'[' => depth += 1,
                b']' => depth -= 1,
                _ => {}
            }
            k += 1;
        }
        collect_silencers(bytes, body_start, k, &mut lines);
        i = k;
    }
    lines
}

fn collect_silencers(bytes: &[u8], from: usize, to: usize, lines: &mut Vec<usize>) {
    let mut p = from;
    while p < to {
        if !is_ident_byte(bytes[p]) {
            p += 1;
            continue;
        }
        let start = p;
        while p < to && is_ident_byte(bytes[p]) {
            p += 1;
        }
        let ident = &bytes[start..p];
        let mut q = p;
        while bytes.get(q).is_some_and(u8::is_ascii_whitespace) {
            q += 1;
        }
        if (ident == b"allow" || ident == b"expect") && bytes.get(q) == Some(&b'(') {
            lines.push(bytes[..start].iter().filter(|&&c| c == b'\n').count() + 1);
        }
    }
}

fn rust_files(dir: &Path, out: &mut Vec<PathBuf>) {
    let mut entries: Vec<_> = fs::read_dir(dir)
        .unwrap()
        .map(|e| e.unwrap().path())
        .collect();
    entries.sort();
    for path in entries {
        if path.is_dir() {
            rust_files(&path, out);
        } else if path.extension().is_some_and(|e| e == "rs") {
            out.push(path);
        }
    }
}

#[test]
fn no_allow_or_expect_attribute_exists_under_backend_src() {
    let root = src_dir();
    let mut files = Vec::new();
    rust_files(&root, &mut files);
    assert!(!files.is_empty());
    let mut found = Vec::new();
    for file in files {
        let text = fs::read_to_string(&file).unwrap();
        for line in silencer_lines(&text) {
            let rel = file.strip_prefix(&root).unwrap().display();
            found.push(format!("backend/src/{rel}:{line}"));
        }
    }
    assert!(
        found.is_empty(),
        "allow(...) and expect(...) attributes are not permitted in backend/src:\n{}",
        found.join("\n")
    );
}

#[test]
fn scanner_flags_an_outer_expect_with_a_reason() {
    let src = "#[expect(clippy::unwrap_used, reason = \"x\")]\nfn f() {}\n";
    assert_eq!(silencer_lines(src), vec![1]);
}

#[test]
fn scanner_flags_an_inner_allow_inside_a_module() {
    let src = "mod m {\n    #![allow(clippy::unwrap_used, reason = \"x\")]\n}\n";
    assert_eq!(silencer_lines(src), vec![2]);
}

#[test]
fn scanner_flags_a_plain_allow() {
    assert_eq!(silencer_lines("#[allow(dead_code)]\nstruct S;\n"), vec![1]);
}

#[test]
fn scanner_flags_an_attribute_split_across_lines() {
    let src = "#[\n    allow\n    (\n        dead_code\n    )\n]\nstruct S;\n";
    assert_eq!(silencer_lines(src), vec![2]);
}

#[test]
fn scanner_flags_allow_inside_cfg_attr() {
    let src = "#[cfg_attr(test, allow(dead_code))]\nstruct S;\n";
    assert_eq!(silencer_lines(src), vec![1]);
}

#[test]
fn scanner_ignores_expect_method_calls() {
    let src = "fn f(o: Option<u8>) -> u8 {\n    o.expect(\"x\")\n}\n";
    assert!(silencer_lines(src).is_empty());
}

#[test]
fn scanner_ignores_the_words_in_strings_and_comments() {
    let src = concat!(
        "/// #[allow(dead_code)] in a doc comment\n",
        "// #[expect(dead_code)]\n",
        "/* #[allow(dead_code)] /* nested #[allow(x)] */ */\n",
        "const A: &str = \"#[allow(dead_code)]\";\n",
        "const B: &str = r#\"#[expect(x)] \" #[allow(y)]\"#;\n",
        "const C: char = '\"';\n",
        "fn f<'a>(s: &'a str) -> &'a str { s }\n",
    );
    assert!(silencer_lines(src).is_empty());
}

#[test]
fn scanner_does_not_flag_the_deny_list_or_lookalike_names() {
    let src = concat!(
        "#![deny(clippy::allow_attributes, clippy::expect_used)]\n",
        "#[derive(Debug)]\n",
        "#[cfg(test)]\n",
        "fn allow(x: u8) -> u8 { x }\n",
    );
    assert!(silencer_lines(src).is_empty());
}

#[test]
fn scanner_reports_the_line_after_literals_and_comments() {
    let src = "// one\nconst S: &str = \"a\nb\";\n#[allow(dead_code)]\nstruct S;\n";
    assert_eq!(silencer_lines(src), vec![4]);
}
