use std::{collections::BTreeSet, fs, path::Path};

fn deny_list(file: &str) -> BTreeSet<String> {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("src").join(file);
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
fn lib_and_main_deny_the_same_lints() {
    let lib = deny_list("lib.rs");
    let main = deny_list("main.rs");
    assert!(!lib.is_empty());
    assert_eq!(
        lib, main,
        "backend/src/lib.rs and backend/src/main.rs must carry the same #![deny(...)] list"
    );
}
