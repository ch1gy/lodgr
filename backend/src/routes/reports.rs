use axum::{
    extract::{Path, Query, State},
    http::header,
    response::{IntoResponse, Response},
};
use chrono::NaiveDate;
use serde::Deserialize;
use sqlx::SqlitePool;

use crate::{
    crypto::EncryptionKey,
    error::{AppError, AppResult},
    middleware::DeskUser,
    services,
};

#[derive(Deserialize)]
pub struct RangeQuery {
    pub from: String, // YYYY-MM-DD
    pub to: String,   // YYYY-MM-DD
    /// Minutes east of UTC of the viewer's time zone (e.g. 180 for Nairobi),
    /// so the range means the calendar dates they see. Defaults to UTC.
    #[serde(default)]
    pub tz_offset_minutes: i32,
}

/// Parses a `YYYY-MM-DD` query value into a real calendar date.
pub fn parse_report_date(field: &str, value: &str) -> AppResult<NaiveDate> {
    NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .map_err(|_| AppError::BadRequest(format!("{field} must be a real date, YYYY-MM-DD")))
}

/// GET /reports/range/:client_id?from=YYYY-MM-DD&to=YYYY-MM-DD[&tz_offset_minutes=N]
pub async fn range(
    State(pool): State<SqlitePool>,
    State(enc_key): State<EncryptionKey>,
    _: DeskUser,
    Path(client_id): Path<String>,
    Query(q): Query<RangeQuery>,
) -> AppResult<Response> {
    let from = parse_report_date("from", &q.from)?;
    let to = parse_report_date("to", &q.to)?;
    if from > to {
        return Err(AppError::BadRequest("from must not be after to".into()));
    }

    let report =
        services::reports::range_report(&pool, &enc_key, &client_id, from, to, q.tz_offset_minutes)
            .await?;

    let filename = format!("lodgr-report-{from}-{to}.pdf");
    Ok((
        [
            (header::CONTENT_TYPE, "application/pdf".to_owned()),
            (
                header::CONTENT_DISPOSITION,
                format!("attachment; filename=\"{filename}\""),
            ),
        ],
        report.pdf_bytes,
    )
        .into_response())
}
