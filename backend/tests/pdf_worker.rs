//! `pdf::render` against stand-in worker scripts: it pipes HTML in and bytes
//! out, reports a failing worker, kills a hung one, and never runs more than
//! two at once.
//!
//! Needs `node` on the PATH (present on CI runners). The tests set
//! process-wide environment variables, so they take a lock and run one at a
//! time.

use std::{
    path::{Path, PathBuf},
    time::{Duration, Instant},
};

use backend::{error::AppError, pdf};
use tokio::sync::Mutex;

static ENV: Mutex<()> = Mutex::const_new(());

const ECHO: &str = "let s = '';
process.stdin.on('data', (c) => (s += c));
process.stdin.on('end', () => process.stdout.write('PDF:' + s));
";

const FAIL: &str = "process.stdin.resume();
process.stdin.on('end', () => {
  process.exitCode = 1;
  process.stderr.write('boom');
});
";

// Writes the marker after 3 s unless it is killed first.
const HANG: &str = "const fs = require('fs');
process.stdin.resume();
setTimeout(() => fs.writeFileSync(process.env.PDF_TEST_MARKER, 'alive'), 3000);
";

const NAP: &str = "process.stdin.resume();
process.stdin.on('end', () => setTimeout(() => process.stdout.write('ok'), 1500));
";

/// Writes `source` as a worker script and points `pdf::render` at it.
fn use_worker(dir: &Path, name: &str, source: &str) -> PathBuf {
    let path = dir.join(name);
    std::fs::write(&path, source).unwrap();
    std::env::set_var("PDF_WORKER_PATH", &path);
    std::env::remove_var("PDF_TIMEOUT_SECS");
    path
}

#[tokio::test]
async fn render_pipes_html_to_the_worker_and_returns_its_output() {
    let _env = ENV.lock().await;
    let dir = tempfile::tempdir().unwrap();
    let script = use_worker(dir.path(), "echo.js", ECHO);
    assert_eq!(pdf::worker_path(), script);

    let out = pdf::render("<p>hello</p>").await.unwrap();

    assert_eq!(out, b"PDF:<p>hello</p>");
}

#[tokio::test]
async fn a_failing_worker_reports_its_error() {
    let _env = ENV.lock().await;
    let dir = tempfile::tempdir().unwrap();
    use_worker(dir.path(), "fail.js", FAIL);

    let err = pdf::render("<p>x</p>").await.unwrap_err();

    assert!(
        matches!(&err, AppError::Internal(m) if m.contains("boom")),
        "got {err:?}"
    );
}

#[tokio::test]
async fn a_hung_worker_times_out_and_is_killed() {
    let _env = ENV.lock().await;
    let dir = tempfile::tempdir().unwrap();
    use_worker(dir.path(), "hang.js", HANG);
    let marker = dir.path().join("alive.txt");
    std::env::set_var("PDF_TEST_MARKER", &marker);
    std::env::set_var("PDF_TIMEOUT_SECS", "1");

    let started = Instant::now();
    let err = pdf::render("<p>x</p>").await.unwrap_err();

    assert!(started.elapsed() < Duration::from_secs(3));
    assert!(
        matches!(&err, AppError::Internal(m) if m.contains("timed out")),
        "got {err:?}"
    );
    tokio::time::sleep(Duration::from_secs(4)).await;
    assert!(
        !marker.exists(),
        "the worker must be killed, not left running"
    );
    std::env::remove_var("PDF_TIMEOUT_SECS");
}

#[tokio::test]
async fn at_most_two_renders_run_at_once() {
    let _env = ENV.lock().await;
    let dir = tempfile::tempdir().unwrap();
    use_worker(dir.path(), "nap.js", NAP);
    assert_eq!(pdf::MAX_CONCURRENT, 2);

    let started = Instant::now();
    let (a, b, c, d) = tokio::join!(
        pdf::render("a"),
        pdf::render("b"),
        pdf::render("c"),
        pdf::render("d")
    );

    for result in [a, b, c, d] {
        assert_eq!(result.unwrap(), b"ok");
    }
    // Four 1.5 s renders, two at a time, need two rounds.
    assert!(
        started.elapsed() >= Duration::from_millis(2900),
        "ran more than two at once: {:?}",
        started.elapsed()
    );
}
