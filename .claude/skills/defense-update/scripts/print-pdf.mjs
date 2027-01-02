#!/usr/bin/env node
// Prints the study pack's HTML to a PDF with the Chromium that frontend/'s Playwright installed
// (T-JM-92). Called by build-study-pack.py; nothing is downloaded or sent anywhere.
//
//   node .claude/skills/defense-update/scripts/print-pdf.mjs <in.html> <out.pdf> "<footer title>"
//
// The PDF gets a footer with the page number, and bookmarks from the headings.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [input, output, title = "Code Defense Guide"] = process.argv.slice(2);
if (!input || !output) {
    console.error("usage: print-pdf.mjs <in.html> <out.pdf> [footer title]");
    process.exit(2);
}

// Playwright lives in frontend/node_modules (npm ci in frontend/ first).
const requireFromFrontend = createRequire(
    new URL("../../../../frontend/package.json", import.meta.url),
);
const { chromium } = requireFromFrontend("@playwright/test");

const escapeHtml = (text) =>
    text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);

const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(resolve(input)).href, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({
        path: resolve(output),
        format: "A4",
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: "<div></div>",
        footerTemplate:
            '<div style="font-size:8px;width:100%;padding:0 16mm;color:#6b7280;display:flex;justify-content:space-between">' +
            `<span>${escapeHtml(title)}</span>` +
            '<span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
        margin: { top: "16mm", bottom: "18mm", left: "16mm", right: "16mm" },
        outline: true,
        tagged: true,
    });
} finally {
    await browser.close();
}
console.log(`PDF written: ${output}`);
