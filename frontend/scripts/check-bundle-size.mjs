// Fails when the built app grows past its performance budget (T-JM-24). The
// budget is the one approved in docs/LOAD_PERFORMANCE.md §5, from T-JM-25's
// measurements: a new library in the entry script, or a font added in the
// wrong format, fails the check instead of quietly slowing the first load.
//
// Run from frontend/ after `npm run build`:
//   node scripts/check-bundle-size.mjs
// It reads dist/assets/ and needs no package.
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const assets = path.join(root, "dist", "assets");

// Unpacked sizes in kB (1 kB = 1000 bytes, as the build log shows them).
const BUDGET = {
    entryScript: 350,
    anyScript: 500,
    allFonts: 200,
};

const KB = 1000;

async function sizesOf(names) {
    return Promise.all(
        names.map(async (name) => ({ name, size: (await stat(path.join(assets, name))).size })),
    );
}

let files;
try {
    files = await readdir(assets);
} catch {
    console.error("No build found in dist/assets. Run `npm run build` first.");
    process.exit(1);
}

const scripts = await sizesOf(files.filter((name) => name.endsWith(".js")));
const fonts = await sizesOf(files.filter((name) => /\.(woff2?|ttf|otf)$/.test(name)));
const entry = scripts.filter((file) => /^index-.*\.js$/.test(file.name));
const largest = [...scripts].sort((a, b) => b.size - a.size)[0];
const fontTotal = fonts.reduce((total, file) => total + file.size, 0);

const checks = [
    {
        what: "The entry script",
        detail: entry.map((file) => file.name).join(", "),
        size: entry.reduce((total, file) => total + file.size, 0),
        budget: BUDGET.entryScript,
    },
    {
        what: "The largest JavaScript file",
        detail: largest?.name ?? "none",
        size: largest?.size ?? 0,
        budget: BUDGET.anyScript,
    },
    {
        what: "All font files together",
        detail: `${fonts.length} files`,
        size: fontTotal,
        budget: BUDGET.allFonts,
    },
];

let failed = false;
for (const check of checks) {
    const kb = check.size / KB;
    const over = kb > check.budget;
    failed ||= over;
    console.log(
        `${over ? "OVER" : "ok  "}  ${check.what}: ${kb.toFixed(1)} kB of ${check.budget} kB (${check.detail})`,
    );
}

if (failed) {
    console.error(
        "\nThe build is over its performance budget (docs/LOAD_PERFORMANCE.md §5). Make the code" +
            " smaller, load it later with lazy(), or ask the owner to change the budget.",
    );
    process.exit(1);
}
