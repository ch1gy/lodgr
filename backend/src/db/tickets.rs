use chrono::Utc;
use sqlx::SqlitePool;

use crate::{error::AppResult, models::Ticket};

/// Columns for plain FROM tickets queries (no join — sub_client_name defaults to None).
const TICKET_COLS: &str = "id, title, description, status, created_by, client_id, created_at,
     priority, category, due_date, estimated_completion,
     ticket_type, recurring, recurring_interval_days, last_recurred_at, deleted_at,
     sub_client_id";

/// Columns + sub_client_name for JOIN queries.
const TICKET_COLS_J: &str =
    "t.id, t.title, t.description, t.status, t.created_by, t.client_id, t.created_at,
     t.priority, t.category, t.due_date, t.estimated_completion,
     t.ticket_type, t.recurring, t.recurring_interval_days, t.last_recurred_at, t.deleted_at,
     t.sub_client_id, sc.name AS sub_client_name";

const TICKET_JOIN: &str = "FROM tickets t LEFT JOIN sub_clients sc ON sc.id = t.sub_client_id";

pub struct NewTicket<'a> {
    pub id: &'a str,
    pub title: &'a str,
    pub description: &'a str,
    pub created_by: &'a str,
    pub client_id: &'a str,
    pub priority: &'a str,
    pub category: Option<&'a str>,
    pub due_date: Option<&'a str>,
    pub estimated_completion: Option<&'a str>,
    pub ticket_type: &'a str,
    pub recurring: bool,
    pub recurring_interval_days: Option<i64>,
    pub sub_client_id: Option<&'a str>,
}

pub struct UpdateFields<'a> {
    pub priority: Option<&'a str>,
    pub category: Option<Option<&'a str>>,
    pub due_date: Option<Option<&'a str>>,
    pub estimated_completion: Option<Option<&'a str>>,
    pub ticket_type: Option<&'a str>,
    pub recurring: Option<bool>,
    pub recurring_interval_days: Option<Option<i64>>,
}

/// Returns (page of active tickets, total matching count). Soft-deleted tickets
/// are excluded; the desk accesses them by ID via `find_by_id`.
pub async fn list_all_paginated(
    pool: &SqlitePool,
    limit: i64,
    offset: i64,
) -> AppResult<(Vec<Ticket>, i64)> {
    let total: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM tickets WHERE deleted_at IS NULL")
        .fetch_one(pool)
        .await?;

    let tickets = sqlx::query_as::<_, Ticket>(sqlx::AssertSqlSafe(format!(
        "SELECT {TICKET_COLS_J} {TICKET_JOIN}
         WHERE t.deleted_at IS NULL
         ORDER BY t.created_at DESC LIMIT ? OFFSET ?"
    )))
    .bind(limit)
    .bind(offset)
    .fetch_all(pool)
    .await?;

    Ok((tickets, total.0))
}

/// Returns (page of tickets, total matching count) for a specific client.
pub async fn list_for_client_paginated(
    pool: &SqlitePool,
    client_id: &str,
    limit: i64,
    offset: i64,
) -> AppResult<(Vec<Ticket>, i64)> {
    let total: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM tickets WHERE client_id = ? AND deleted_at IS NULL")
            .bind(client_id)
            .fetch_one(pool)
            .await?;

    let tickets = sqlx::query_as::<_, Ticket>(sqlx::AssertSqlSafe(format!(
        "SELECT {TICKET_COLS_J} {TICKET_JOIN}
         WHERE t.client_id = ? AND t.deleted_at IS NULL
         ORDER BY t.created_at DESC LIMIT ? OFFSET ?"
    )))
    .bind(client_id)
    .bind(limit)
    .bind(offset)
    .fetch_all(pool)
    .await?;

    Ok((tickets, total.0))
}

pub async fn find_by_id(pool: &SqlitePool, id: &str) -> AppResult<Option<Ticket>> {
    Ok(sqlx::query_as::<_, Ticket>(sqlx::AssertSqlSafe(format!(
        "SELECT {TICKET_COLS_J} {TICKET_JOIN} WHERE t.id = ?"
    )))
    .bind(id)
    .fetch_optional(pool)
    .await?)
}

pub async fn create(pool: &SqlitePool, t: NewTicket<'_>) -> AppResult<Ticket> {
    let created_at = Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO tickets
         (id, title, description, status, created_by, client_id, created_at,
          priority, category, due_date, estimated_completion,
          ticket_type, recurring, recurring_interval_days, sub_client_id)
         VALUES (?, ?, ?, 'open', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(t.id)
    .bind(t.title)
    .bind(t.description)
    .bind(t.created_by)
    .bind(t.client_id)
    .bind(&created_at)
    .bind(t.priority)
    .bind(t.category)
    .bind(t.due_date)
    .bind(t.estimated_completion)
    .bind(t.ticket_type)
    .bind(t.recurring as i64)
    .bind(t.recurring_interval_days)
    .bind(t.sub_client_id)
    .execute(pool)
    .await?;

    Ok(Ticket {
        id: t.id.to_owned(),
        title: t.title.to_owned(),
        description: t.description.to_owned(),
        status: "open".into(),
        created_by: t.created_by.to_owned(),
        client_id: t.client_id.to_owned(),
        created_at,
        priority: t.priority.to_owned(),
        category: t.category.map(str::to_owned),
        due_date: t.due_date.map(str::to_owned),
        estimated_completion: t.estimated_completion.map(str::to_owned),
        ticket_type: t.ticket_type.to_owned(),
        recurring: t.recurring as i64,
        recurring_interval_days: t.recurring_interval_days,
        last_recurred_at: None,
        deleted_at: None,
        sub_client_id: t.sub_client_id.map(str::to_owned),
        sub_client_name: None,
    })
}

/// The only place ticket status is written to the database.
/// Callers must validate via `ticket_status::transition` first.
pub async fn update_status(pool: &SqlitePool, id: &str, new_status: &str) -> AppResult<()> {
    let result = sqlx::query("UPDATE tickets SET status = ? WHERE id = ?")
        .bind(new_status)
        .bind(id)
        .execute(pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(crate::error::AppError::Internal(
            "ticket vanished during status update".into(),
        ));
    }
    Ok(())
}

pub async fn update_fields(pool: &SqlitePool, id: &str, f: UpdateFields<'_>) -> AppResult<()> {
    // Build a dynamic UPDATE only touching the fields that were supplied.
    let mut parts: Vec<&str> = Vec::new();
    if f.priority.is_some() {
        parts.push("priority = ?");
    }
    if f.category.is_some() {
        parts.push("category = ?");
    }
    if f.due_date.is_some() {
        parts.push("due_date = ?");
    }
    if f.estimated_completion.is_some() {
        parts.push("estimated_completion = ?");
    }
    if f.ticket_type.is_some() {
        parts.push("ticket_type = ?");
    }
    if f.recurring.is_some() {
        parts.push("recurring = ?");
    }
    if f.recurring_interval_days.is_some() {
        parts.push("recurring_interval_days = ?");
    }

    if parts.is_empty() {
        return Ok(());
    }

    let sql = format!("UPDATE tickets SET {} WHERE id = ?", parts.join(", "));
    let mut q = sqlx::query(sqlx::AssertSqlSafe(sql));
    if let Some(v) = f.priority {
        q = q.bind(v);
    }
    if let Some(v) = f.category {
        q = q.bind(v);
    }
    if let Some(v) = f.due_date {
        q = q.bind(v);
    }
    if let Some(v) = f.estimated_completion {
        q = q.bind(v);
    }
    if let Some(v) = f.ticket_type {
        q = q.bind(v);
    }
    if let Some(v) = f.recurring {
        q = q.bind(v as i64);
    }
    if let Some(v) = f.recurring_interval_days {
        q = q.bind(v);
    }
    q.bind(id).execute(pool).await?;
    Ok(())
}

pub async fn update_last_recurred(pool: &SqlitePool, id: &str, ts: &str) -> AppResult<()> {
    sqlx::query("UPDATE tickets SET last_recurred_at = ? WHERE id = ?")
        .bind(ts)
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

/// Returns all non-deleted recurring tickets whose interval has elapsed.
///
/// The due check is done in Rust rather than via SQLite's `datetime()` —
/// `last_recurred_at` is stored as an RFC-3339 string (with a `+00:00`
/// offset), which older SQLite builds don't parse, and even when parsed the
/// result is compared against `datetime('now')`'s space-separated format,
/// silently collapsing the comparison to day granularity.
pub async fn list_due_for_recurrence(pool: &SqlitePool) -> AppResult<Vec<Ticket>> {
    let candidates = sqlx::query_as::<_, Ticket>(sqlx::AssertSqlSafe(format!(
        "SELECT {TICKET_COLS} FROM tickets
         WHERE recurring = 1
           AND deleted_at IS NULL
           AND recurring_interval_days IS NOT NULL"
    )))
    .fetch_all(pool)
    .await?;

    let now = Utc::now();
    Ok(candidates
        .into_iter()
        .filter(|t| {
            let Some(days) = t.recurring_interval_days else {
                return false;
            };
            match &t.last_recurred_at {
                None => true,
                Some(s) => match chrono::DateTime::parse_from_rfc3339(s) {
                    Ok(last) => last.with_timezone(&Utc) + chrono::Duration::days(days) <= now,
                    Err(_) => true,
                },
            }
        })
        .collect())
}

/// Returns true if a non-deleted `security_log` ticket already exists for this
/// client created within the last 24 hours. Prevents duplicate auto-tickets when
/// a brute-force attacker keeps hammering a permanently-locked account.
pub async fn has_recent_security_lockout_ticket(
    pool: &SqlitePool,
    client_id: &str,
) -> AppResult<bool> {
    let cutoff = (Utc::now() - chrono::Duration::hours(24)).to_rfc3339();
    let row: (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM tickets
         WHERE client_id = ?
           AND ticket_type = 'security_log'
           AND deleted_at IS NULL
           AND created_at >= ?",
    )
    .bind(client_id)
    .bind(&cutoff)
    .fetch_one(pool)
    .await?;
    Ok(row.0 > 0)
}

/// Tickets for a client's report: soft-deleted tickets are left out, and each
/// carries its sub-client's name. (`list_all_for_client` keeps deleted tickets
/// because an export must be complete.)
pub async fn list_for_report(pool: &SqlitePool, client_id: &str) -> AppResult<Vec<Ticket>> {
    Ok(sqlx::query_as::<_, Ticket>(sqlx::AssertSqlSafe(format!(
        "SELECT {TICKET_COLS_J} {TICKET_JOIN}
         WHERE t.client_id = ? AND t.deleted_at IS NULL
         ORDER BY t.created_at DESC"
    )))
    .bind(client_id)
    .fetch_all(pool)
    .await?)
}

/// Fetch all tickets for a client, including deleted — used for export.
pub async fn list_all_for_client(pool: &SqlitePool, client_id: &str) -> AppResult<Vec<Ticket>> {
    Ok(sqlx::query_as::<_, Ticket>(sqlx::AssertSqlSafe(format!(
        "SELECT {TICKET_COLS} FROM tickets WHERE client_id = ? ORDER BY created_at DESC"
    )))
    .bind(client_id)
    .fetch_all(pool)
    .await?)
}
