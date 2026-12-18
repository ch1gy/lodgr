use std::time::Duration;

pub fn f64_to_u64_truncated(x: f64) -> Option<u64> {
    Duration::try_from_secs_f64(x).ok().map(|d| d.as_secs())
}
