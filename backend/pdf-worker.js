'use strict';
// pdf-worker.js — reads HTML from stdin, writes A4 PDF bytes to stdout.
// Spawned by the Rust backend (src/pdf.rs); no HTTP, no ports.
//
// The HTML can contain text that clients wrote, so the page is locked down:
// JavaScript is off and the only requests allowed are data: and about: URLs
// (the fonts are embedded in the HTML), so nothing in a document can run code
// or reach localhost or the internal network.
//
// Environment:
//   PDF_NO_SANDBOX=1           pass --no-sandbox to Chromium (containers, some CI
//                              images where the sandbox cannot start). Off by default.
//   PUPPETEER_EXECUTABLE_PATH  use this Chromium instead of puppeteer's download.

const puppeteer = require('puppeteer');

const PAGE_TIMEOUT_MS = 20000;

async function render(html) {
  const args = [];
  if (process.env.PDF_NO_SANDBOX === '1') {
    args.push('--no-sandbox', '--disable-setuid-sandbox');
  }

  const browser = await puppeteer.launch({ args });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(PAGE_TIMEOUT_MS);
    page.setDefaultNavigationTimeout(PAGE_TIMEOUT_MS);

    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const url = request.url();
      if (url.startsWith('data:') || url.startsWith('about:')) {
        request.continue();
      } else {
        request.abort('blockedbyclient');
      }
    });

    await page.setContent(html, { waitUntil: 'load' });
    return await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '0', bottom: '0', left: '0', right: '0' },
    });
  } finally {
    await browser.close();
  }
}

let html = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  html += chunk;
});
process.stdin.on('end', () => {
  render(html)
    .then((pdf) => {
      // Let stdout drain before the process ends; a large PDF is written in chunks.
      process.stdout.write(pdf);
    })
    .catch((err) => {
      process.stderr.write(`${err && err.message ? err.message : err}\n`);
      process.exitCode = 1;
    });
});
