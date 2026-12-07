//! Markdown written by clients (ticket descriptions) rendered to HTML that is
//! safe to embed in a report.
//!
//! Reports are turned into PDFs by a headless browser running on the server, so
//! this HTML must never be able to run script or make the browser fetch
//! anything. Two layers enforce that:
//!
//! 1. Raw HTML in the Markdown source is treated as plain text, not passed
//!    through, so `<img onerror=...>` shows up as the literal characters.
//! 2. The rendered HTML is run through an allow-list sanitiser that drops every
//!    tag and attribute not needed for formatting, including all images.
//!
//! The PDF worker adds a third layer: JavaScript is disabled and every request
//! other than `data:` is blocked (see `pdf-worker.js`).

use ammonia::Builder;
use pulldown_cmark::{html, Event, Options, Parser};

/// Renders `markdown` to sanitised HTML.
pub fn render_markdown(markdown: &str) -> String {
    let options = Options::ENABLE_TABLES | Options::ENABLE_STRIKETHROUGH;
    let parser = Parser::new_ext(markdown, options).map(|event| match event {
        // Never trust embedded HTML: show it as text.
        Event::Html(raw) | Event::InlineHtml(raw) => Event::Text(raw),
        other => other,
    });

    let mut unsafe_html = String::new();
    html::push_html(&mut unsafe_html, parser);

    Builder::default()
        // No images at all: an <img> is a request to wherever the author likes.
        .rm_tags(["img"])
        // Links are printed, not followed, but keep them to ordinary schemes.
        .url_schemes(["http", "https", "mailto"].into_iter().collect())
        .clean(&unsafe_html)
        .to_string()
}
