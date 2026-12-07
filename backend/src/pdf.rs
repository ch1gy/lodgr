//! HTML to PDF, in one place.
//!
//! Invoices and reports are rendered to HTML in Rust and printed to PDF by
//! `pdf-worker.js` (Node + puppeteer + Chromium), which reads HTML on stdin and
//! writes the PDF to stdout. Everything that runs it goes through [`render`] so
//! the limits below apply to every caller:
//!
//! * at most [`MAX_CONCURRENT`] renders at once (a headless browser is heavy);
//!   a caller that would have to wait longer than [`QUEUE_WAIT`] gets a
//!   "busy, try again" error instead of piling up;
//! * each render is killed after the timeout (default 30 s, `PDF_TIMEOUT_SECS`);
//!   the child is killed when the future is dropped, so a hung worker cannot
//!   outlive its request.
//!
//! Configuration (environment):
//! * `PDF_WORKER_PATH`: path to the worker script (default: `pdf-worker.js`
//!   beside this crate's `Cargo.toml`).
//! * `NODE_BIN`: the node executable (default `node`).
//! * `PDF_NO_SANDBOX=1`: pass `--no-sandbox` to Chromium. Needed in containers
//!   and some CI images, where the sandbox cannot start. Off by default.
//! * `PUPPETEER_EXECUTABLE_PATH`: use this Chromium instead of the one puppeteer
//!   downloaded.

use std::{
    path::PathBuf,
    process::Stdio,
    sync::{Arc, OnceLock},
    time::Duration,
};

use base64::{engine::general_purpose::STANDARD, Engine as _};
use tokio::{io::AsyncWriteExt, sync::Semaphore};

use crate::error::{AppError, AppResult};

/// Concurrent renders allowed across the whole server.
pub const MAX_CONCURRENT: usize = 2;
/// How long a request may wait for a free render slot.
pub const QUEUE_WAIT: Duration = Duration::from_secs(10);

fn slots() -> &'static Arc<Semaphore> {
    static SLOTS: OnceLock<Arc<Semaphore>> = OnceLock::new();
    SLOTS.get_or_init(|| Arc::new(Semaphore::new(MAX_CONCURRENT)))
}

fn timeout() -> Duration {
    let secs = std::env::var("PDF_TIMEOUT_SECS")
        .ok()
        .and_then(|v| v.parse::<u64>().ok())
        .filter(|s| *s > 0)
        .unwrap_or(30);
    Duration::from_secs(secs)
}

/// Where the worker script lives.
pub fn worker_path() -> PathBuf {
    match std::env::var("PDF_WORKER_PATH") {
        Ok(p) if !p.trim().is_empty() => PathBuf::from(p),
        _ => PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("pdf-worker.js"),
    }
}

/// Renders `html` to an A4 PDF.
pub async fn render(html: &str) -> AppResult<Vec<u8>> {
    let _slot = match tokio::time::timeout(QUEUE_WAIT, slots().clone().acquire_owned()).await {
        Ok(Ok(permit)) => permit,
        Ok(Err(_)) => return Err(AppError::Internal("pdf slots closed".into())),
        Err(_) => {
            return Err(AppError::TooManyRequests(
                "the PDF renderer is busy, try again in a moment".into(),
            ))
        }
    };

    let limit = timeout();
    match tokio::time::timeout(limit, run_worker(html)).await {
        Ok(result) => result,
        Err(_) => Err(AppError::Internal(format!(
            "pdf worker timed out after {}s",
            limit.as_secs()
        ))),
    }
}

async fn run_worker(html: &str) -> AppResult<Vec<u8>> {
    let node = std::env::var("NODE_BIN").unwrap_or_else(|_| "node".to_owned());
    let mut child = tokio::process::Command::new(&node)
        .arg(worker_path())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        // If this future is dropped (timeout, client gone) the worker dies with it.
        .kill_on_drop(true)
        .spawn()
        .map_err(|e| AppError::Internal(format!("spawn {node}: {e}")))?;

    let mut stdin = child
        .stdin
        .take()
        .ok_or_else(|| AppError::Internal("pdf worker has no stdin".into()))?;
    stdin
        .write_all(html.as_bytes())
        .await
        .map_err(|e| AppError::Internal(format!("write to pdf worker: {e}")))?;
    drop(stdin);

    let output = child
        .wait_with_output()
        .await
        .map_err(|e| AppError::Internal(format!("pdf worker: {e}")))?;

    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        return Err(AppError::Internal(format!("pdf worker failed: {err}")));
    }
    Ok(output.stdout)
}

// ── Fonts ─────────────────────────────────────────────────────────────────────
//
// PDFs must not fetch anything over the network (the worker blocks it), so the
// fonts are compiled in and embedded as data: URLs. Latin subsets only; other
// scripts fall back to the system serif/sans in the font stacks.

macro_rules! font {
    ($family:expr, $style:expr, $weight:expr, $file:expr) => {
        (
            $family,
            $style,
            $weight,
            include_bytes!(concat!(env!("CARGO_MANIFEST_DIR"), "/assets/fonts/", $file))
                as &'static [u8],
        )
    };
}

/// `@font-face` rules for every font the invoice and report templates use.
pub fn font_face_css() -> &'static str {
    static CSS: OnceLock<String> = OnceLock::new();
    CSS.get_or_init(|| {
        let fonts = [
            font!(
                "Archivo Narrow",
                "normal",
                400,
                "archivo-narrow-latin-400-normal.woff2"
            ),
            font!(
                "Archivo Narrow",
                "normal",
                500,
                "archivo-narrow-latin-500-normal.woff2"
            ),
            font!(
                "Archivo Narrow",
                "normal",
                600,
                "archivo-narrow-latin-600-normal.woff2"
            ),
            font!(
                "Archivo Narrow",
                "italic",
                400,
                "archivo-narrow-latin-400-italic.woff2"
            ),
            font!(
                "DM Serif Display",
                "normal",
                400,
                "dm-serif-display-latin-400-normal.woff2"
            ),
            font!(
                "DM Serif Display",
                "italic",
                400,
                "dm-serif-display-latin-400-italic.woff2"
            ),
            font!(
                "JetBrains Mono",
                "normal",
                400,
                "jetbrains-mono-latin-400-normal.woff2"
            ),
            font!(
                "JetBrains Mono",
                "normal",
                500,
                "jetbrains-mono-latin-500-normal.woff2"
            ),
        ];
        fonts
            .iter()
            .map(|(family, style, weight, bytes)| {
                format!(
                    "@font-face{{font-family:\"{family}\";font-style:{style};font-weight:{weight};\
                     src:url(data:font/woff2;base64,{}) format(\"woff2\")}}",
                    STANDARD.encode(bytes)
                )
            })
            .collect::<Vec<_>>()
            .join("\n")
    })
}
