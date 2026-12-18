use axum::http::{header::RETRY_AFTER, StatusCode};
use backend::rate_limit::too_many_requests;

fn retry_after(rate_per_sec: f64) -> Option<String> {
    let resp = too_many_requests(rate_per_sec);
    assert_eq!(resp.status(), StatusCode::TOO_MANY_REQUESTS);
    resp.headers()
        .get(RETRY_AFTER)
        .map(|v| v.to_str().unwrap().to_owned())
}

#[test]
fn retry_after_is_the_wait_for_one_token() {
    assert_eq!(retry_after(5.0).as_deref(), Some("1"));
    assert_eq!(retry_after(0.2).as_deref(), Some("5"));
    assert_eq!(retry_after(0.4).as_deref(), Some("3"));
}

#[test]
fn retry_after_is_present_and_capped_when_the_rate_never_refills() {
    for rate in [0.0, 1e-300, -1.0, f64::NAN] {
        assert_eq!(retry_after(rate).as_deref(), Some("3600"), "rate {rate}");
    }
}

#[test]
fn retry_after_is_capped_for_a_very_slow_rate() {
    assert_eq!(retry_after(1e-6).as_deref(), Some("3600"));
}
