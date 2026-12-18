pub fn char_len(s: &str) -> usize {
    s.chars().count()
}

pub fn byte_len(s: &str) -> usize {
    let bytes = s.as_bytes();
    bytes.len()
}

#[cfg(test)]
mod tests {
    use super::{byte_len, char_len};

    #[test]
    fn char_len_counts_characters_in_a_multi_byte_string() {
        assert_eq!(char_len("héllo €"), 7);
    }

    #[test]
    fn byte_len_counts_utf8_bytes_in_a_multi_byte_string() {
        assert_eq!(byte_len("héllo €"), 10);
    }

    #[test]
    fn both_agree_on_ascii() {
        assert_eq!(char_len("hello"), byte_len("hello"));
    }
}
