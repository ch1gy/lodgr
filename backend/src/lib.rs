#![deny(
    clippy::allow_attributes,
    clippy::allow_attributes_without_reason,
    clippy::unwrap_used,
    clippy::expect_used,
    clippy::panic,
    clippy::string_slice,
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    clippy::cast_possible_wrap,
    clippy::disallowed_methods
)]
// Library root — exposes all backend modules so integration tests in tests/
// can import them via `use backend::...`.
pub mod auth;
pub mod config;
pub mod crypto;
pub mod db;
pub mod dto;
pub mod email;
pub mod error;
pub mod markdown;
pub mod middleware;
pub mod models;
pub mod notify;
pub mod num;
pub mod pdf;
pub mod rate_limit;
pub mod routes;
pub mod services;
pub mod tasks;
pub mod text;
pub mod ticket_status;
