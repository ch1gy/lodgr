//! What goes into a PDF: the Markdown renderer, the report and invoice HTML,
//! and the report's data and date handling. (Running the PDF worker itself is
//! covered in `pdf_worker.rs` and by the end-to-end suite.)
//!
//! Note for assertions: every page embeds its fonts as base64, so look for
//! strings containing a space or punctuation, never a bare short word.

mod common;

use backend::{
    db,
    dto::{InvoiceItem, InvoiceResponse},
    error::AppError,
    markdown::render_markdown,
    models::{DeskProfile, Ticket},
    routes::{invoices::render_invoice_html_pub, reports::parse_report_date},
    services::reports::{local_date, render_report_html},
};
use chrono::NaiveDate;
use uuid::Uuid;

// ── Fixtures ─────────────────────────────────────────────────────────────────

fn desk() -> DeskProfile {
    DeskProfile {
        id: "desk".into(),
        name: "Example Studio".into(),
        tagline: "Web and IT".into(),
        email: "hello@studio.test".into(),
        website: "studio.test".into(),
        city: "Nairobi".into(),
        phone: "".into(),
        vat_number: "".into(),
        payment_details: "".into(),
    }
}

fn ticket(title: &str, description: &str, created_at: &str) -> Ticket {
    Ticket {
        id: "11111111-2222-3333-4444-555555555555".into(),
        title: title.into(),
        description: description.into(),
        status: "open".into(),
        created_by: "desk".into(),
        client_id: "client".into(),
        created_at: created_at.into(),
        priority: "high".into(),
        category: None,
        due_date: None,
        estimated_completion: None,
        ticket_type: "standard".into(),
        recurring: 0,
        recurring_interval_days: None,
        last_recurred_at: None,
        deleted_at: None,
        sub_client_id: None,
        sub_client_name: None,
    }
}

fn report(tickets: &[Ticket], tz_offset_minutes: i32) -> String {
    render_report_html(
        "Acme",
        "accounts@acme.test",
        "2025-03-01 – 2025-04-15",
        tickets,
        &desk(),
        tz_offset_minutes,
    )
}

fn invoice() -> InvoiceResponse {
    InvoiceResponse {
        id: "i1".into(),
        client_id: None,
        number: "INV-0042".into(),
        status: "draft".into(),
        currency: "KES".into(),
        terms: "Net 14".into(),
        issued_date: "2025-03-01".into(),
        due_date: "2025-03-15".into(),
        project_type: "IT".into(),
        project_location: "Nairobi".into(),
        billed_to_name: "Acme".into(),
        billed_to_role: "".into(),
        billed_to_addr1: "".into(),
        billed_to_addr2: "".into(),
        billed_to_pin: "".into(),
        billed_to_email: "".into(),
        billed_to_phone: "".into(),
        items: vec![InvoiceItem {
            name: "Service".into(),
            sub: None,
            qty: 1,
            rate: 10000,
        }],
        notes: vec![],
        editor_note: "".into(),
        kra_number: None,
        tax_rate: 0.0,
        recurring: false,
        recur_interval: None,
        next_recur_date: None,
        created_at: "2025-03-01T00:00:00Z".into(),
        sub_client_id: None,
        sub_client_name: None,
    }
}

// ── Markdown ─────────────────────────────────────────────────────────────────

#[test]
fn markdown_keeps_ordinary_formatting() {
    let html = render_markdown("**bold** and *italic*\n\n- one\n- two\n\n`code`");
    assert!(html.contains("<strong>bold</strong>"));
    assert!(html.contains("<em>italic</em>"));
    assert!(html.contains("<li>one</li>"));
    assert!(html.contains("<code>code</code>"));
}

#[test]
fn markdown_never_emits_active_or_fetching_elements() {
    for hostile in [
        "<script>alert(1)</script>",
        "<img src=x onerror=alert(1)>",
        "text <img src=x onerror=alert(1)> inline",
        "![tracking](http://169.254.169.254/latest)",
        "<iframe src=\"http://localhost:3000\"></iframe>",
        "<style>body{display:none}</style>",
        "<link rel=stylesheet href=http://evil.test/x.css>",
        "[click](javascript:alert(1))",
        "<a href=\"javascript:alert(1)\">x</a>",
    ] {
        let html = render_markdown(hostile).to_lowercase();
        for forbidden in [
            "<script",
            "<img",
            "<iframe",
            "<style",
            "<link",
            "<a href=\"javascript",
        ] {
            assert!(
                !html.contains(forbidden),
                "{hostile:?} produced {forbidden}: {html}"
            );
        }
    }
}

// ── Report HTML ──────────────────────────────────────────────────────────────

#[test]
fn report_embeds_no_script_and_fetches_nothing() {
    let hostile = "Hello <img src=x onerror=alert(1)> <script>fetch('//evil.test')</script>";
    let html = report(
        &[ticket("Printer down", hostile, "2025-03-10T09:00:00+00:00")],
        0,
    );
    let lower = html.to_lowercase();

    for forbidden in [
        "<script",
        "<img",
        "<link",
        "fonts.googleapis",
        "cdn.jsdelivr",
    ] {
        assert!(!lower.contains(forbidden), "report contains {forbidden}");
    }
    assert!(
        html.contains("default-src 'none'"),
        "page-level CSP present"
    );
    assert!(
        html.contains("&lt;img src=x"),
        "the client's text is still shown, as characters"
    );
}

#[test]
fn report_uses_the_desk_profile_and_range_wording() {
    let html = report(&[], 0);
    assert!(html.contains("Example Studio"));
    assert!(html.contains("studio.test"));
    assert!(html.contains("A period <em>on paper.</em>"));
    assert!(!html.contains("Monthly report"));
    assert!(!html.contains("A month <em>"));
    assert!(!html.contains("lodgr.app"));
}

#[test]
fn report_footer_has_no_stray_separator_without_a_website() {
    let with_site = "<span>Acme</span><span class=\"sep\">·</span><span>studio.test</span>";
    assert!(report(&[], 0).contains(with_site));

    let mut no_site = desk();
    no_site.website = "".into();
    let html = render_report_html("Acme", "a@acme.test", "p", &[], &no_site, 0);
    assert!(!html.contains("<span>Acme</span><span class=\"sep\">"));
}

#[test]
fn report_truncates_long_titles_by_characters_not_bytes() {
    // 59 one-byte characters, then two-byte ones: byte 60 falls inside the first.
    let title = format!("{}{}", "a".repeat(59), "é".repeat(10));
    let html = report(&[ticket(&title, "x", "2025-03-10T09:00:00+00:00")], 0);
    assert!(html.contains(&format!("{}é…", "a".repeat(59))));
}

#[test]
fn report_prints_the_sub_client_and_renders_markdown() {
    let mut t = ticket("T", "**urgent** fix", "2025-03-10T09:00:00+00:00");
    t.sub_client_name = Some("Riverside Branch".into());
    let html = report(&[t], 0);
    assert!(html.contains("Riverside Branch"));
    assert!(html.contains("<strong>urgent</strong>"));
}

#[test]
fn report_dates_follow_the_viewers_time_zone() {
    // 23:30 UTC on 31 January is 02:30 on 1 February in Nairobi (+180).
    let t = ticket("T", "x", "2025-01-31T23:30:00+00:00");

    let nairobi = report(std::slice::from_ref(&t), 180);
    assert!(nairobi.contains("2025-02-01"));
    assert!(!nairobi.contains("2025-01-31"));

    assert!(report(&[t], 0).contains("2025-01-31"));
}

#[test]
fn local_date_shifts_by_the_offset_and_clamps_nonsense() {
    assert_eq!(
        local_date("2025-01-31T23:30:00+00:00", 180),
        NaiveDate::from_ymd_opt(2025, 2, 1)
    );
    assert_eq!(
        local_date("2025-02-01T02:00:00+00:00", -300),
        NaiveDate::from_ymd_opt(2025, 1, 31)
    );
    // Far outside any real zone: clamped to +14 h instead of jumping days.
    assert_eq!(
        local_date("2025-01-01T00:00:00+00:00", 1_000_000),
        NaiveDate::from_ymd_opt(2025, 1, 1)
    );
    assert_eq!(local_date("not a timestamp", 0), None);
}

#[test]
fn report_range_dates_must_be_real_calendar_dates() {
    assert!(parse_report_date("from", "2025-02-28").is_ok());
    for bad in ["2025-02-30", "2025-13-01", "abcdefghij", "", "01/02/2025"] {
        assert!(
            matches!(parse_report_date("from", bad), Err(AppError::BadRequest(_))),
            "{bad:?} must be rejected"
        );
    }
}

// ── Report data ──────────────────────────────────────────────────────────────

#[tokio::test]
async fn report_tickets_skip_deleted_ones_and_carry_the_sub_client() {
    let (pool, _dir) = common::setup_test_db().await;
    let (client_id, _, _) = common::create_test_client(&pool).await;
    let (desk_id, _, _) = common::create_test_desk(&pool).await;
    let sub_id = Uuid::new_v4().to_string();
    db::sub_clients::create(&pool, &sub_id, &client_id, "Riverside Branch")
        .await
        .unwrap();

    let kept = Uuid::new_v4().to_string();
    let deleted = Uuid::new_v4().to_string();
    for (id, title) in [(&kept, "kept"), (&deleted, "deleted")] {
        db::tickets::create(
            &pool,
            db::tickets::NewTicket {
                id,
                title,
                description: "d",
                created_by: &desk_id,
                client_id: &client_id,
                priority: "medium",
                category: None,
                due_date: None,
                estimated_completion: None,
                ticket_type: "standard",
                recurring: false,
                recurring_interval_days: None,
                sub_client_id: Some(&sub_id),
            },
        )
        .await
        .unwrap();
    }
    sqlx::query("UPDATE tickets SET deleted_at = ? WHERE id = ?")
        .bind("2025-03-01T00:00:00+00:00")
        .bind(&deleted)
        .execute(&pool)
        .await
        .unwrap();

    let for_report = db::tickets::list_for_report(&pool, &client_id)
        .await
        .unwrap();
    assert_eq!(for_report.len(), 1);
    assert_eq!(for_report[0].id, kept);
    assert_eq!(
        for_report[0].sub_client_name.as_deref(),
        Some("Riverside Branch")
    );

    // An export must still be complete.
    let for_export = db::tickets::list_all_for_client(&pool, &client_id)
        .await
        .unwrap();
    assert_eq!(for_export.len(), 2);
}

// ── Invoice HTML and payment details ─────────────────────────────────────────

#[test]
fn invoice_prints_the_desk_contact_tax_id_and_payment_details() {
    let mut d = desk();
    d.phone = "+254 700 000 000".into();
    d.vat_number = "P051234567X".into();
    d.payment_details = "Bank: Example Bank\nAccount <12345>".into();

    let html = render_invoice_html_pub(&invoice(), &d).unwrap();

    assert!(html.contains("+254 700 000 000"));
    assert!(html.contains("VAT / PIN"));
    assert!(html.contains("P051234567X"));
    assert!(
        html.contains("Bank: Example Bank\nAccount &lt;12345&gt;"),
        "payment details keep their line breaks and are escaped"
    );
}

#[test]
fn invoice_omits_blank_desk_lines_and_has_no_placeholders_or_network_links() {
    let html = render_invoice_html_pub(&invoice(), &desk()).unwrap();
    let lower = html.to_lowercase();

    assert!(!html.contains("class=\"inv__pay\""));
    assert!(!html.contains("VAT / PIN"));
    assert!(!html.contains(">Tel</span>"));
    assert!(!html.contains("est. "));
    assert!(!html.contains("Vol. 1"));
    assert!(html.contains("Invoice INV-0042"));
    for forbidden in ["<script", "<link", "<button", "fonts.googleapis"] {
        assert!(!lower.contains(forbidden), "invoice contains {forbidden}");
    }
    assert!(
        html.contains("font-family:\"DM Serif Display\""),
        "fonts are embedded in the page"
    );
}

#[tokio::test]
async fn payment_details_are_stored_with_the_desk_profile() {
    let (pool, _dir) = common::setup_test_db().await;

    let before = db::desk_profile::get(&pool).await.unwrap();
    assert_eq!(
        before.payment_details, "",
        "migration 006 defaults to empty"
    );

    db::desk_profile::upsert(
        &pool,
        &db::desk_profile::UpdateDeskProfile {
            name: "Example Studio",
            tagline: "",
            email: "",
            website: "",
            city: "",
            phone: "",
            vat_number: "",
            payment_details: "Paybill 123456\nAccount: invoice number",
        },
    )
    .await
    .unwrap();

    let after = db::desk_profile::get(&pool).await.unwrap();
    assert_eq!(
        after.payment_details,
        "Paybill 123456\nAccount: invoice number"
    );
}
