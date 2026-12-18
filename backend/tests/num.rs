use backend::num::f64_to_u64_truncated;

#[test]
fn negative_is_rejected() {
    assert_eq!(f64_to_u64_truncated(-1.0), None);
    assert_eq!(f64_to_u64_truncated(f64::MIN), None);
}

#[test]
fn nan_is_rejected() {
    assert_eq!(f64_to_u64_truncated(f64::NAN), None);
}

#[test]
fn infinities_are_rejected() {
    assert_eq!(f64_to_u64_truncated(f64::INFINITY), None);
    assert_eq!(f64_to_u64_truncated(f64::NEG_INFINITY), None);
}

#[test]
fn fractional_value_truncates_toward_zero() {
    assert_eq!(f64_to_u64_truncated(1.9), Some(1));
    assert_eq!(f64_to_u64_truncated(0.4), Some(0));
}

#[test]
fn zero_and_negative_zero_give_zero() {
    assert_eq!(f64_to_u64_truncated(0.0), Some(0));
    assert_eq!(f64_to_u64_truncated(-0.0), Some(0));
}

#[test]
fn whole_value_is_exact() {
    assert_eq!(f64_to_u64_truncated(1500.0), Some(1500));
}

#[test]
fn the_largest_f64_below_two_to_the_64_fits() {
    let below = 18_446_744_073_709_549_568.0_f64;
    assert_eq!(
        f64_to_u64_truncated(below),
        Some(18_446_744_073_709_549_568)
    );
}

#[test]
fn two_to_the_64_is_the_first_value_that_does_not_fit() {
    let first_out = 18_446_744_073_709_551_616.0_f64;
    assert_eq!(f64_to_u64_truncated(first_out), None);
    assert_eq!(f64_to_u64_truncated(f64::MAX), None);
}
