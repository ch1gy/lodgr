use backend::routes::invoices::compute_totals;

#[test]
fn compute_totals_reports_vat_beyond_u64_instead_of_saturating() {
    assert!(compute_totals(u64::MAX, 100.0).is_err());
}

#[test]
fn compute_totals_still_rounds_half_up_in_range() {
    assert_eq!(compute_totals(1000, 8.1).unwrap(), (81, 1081));
}

#[test]
fn compute_totals_rejects_a_non_finite_rate() {
    assert!(compute_totals(1000, f64::INFINITY).is_err());
    assert!(compute_totals(1000, f64::NAN).is_err());
}
