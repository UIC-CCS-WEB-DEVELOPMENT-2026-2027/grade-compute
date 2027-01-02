#!/usr/bin/env node
// Checks the Code Defense Guide (docs/defense/) against the code.
//
//   node .claude/skills/defense-update/scripts/check-links.mjs          check every chapter
//   node .claude/skills/defense-update/scripts/check-links.mjs --print  also print the first
//                                                                       line each link points to
//   node .claude/skills/defense-update/scripts/check-links.mjs <file>   check one chapter
//
// For every Markdown link in docs/defense/ it checks that:
// - the linked file exists (relative to the chapter);
// - a line anchor (#L12 or #L12-L20) stays inside the file and the range is in order;
// - a heading anchor (#13-lead-backend-developer) names a heading of the linked file.
// For every block of php, js or jsx it checks that the line above says what it is:
// - <!-- excerpt: backend/app/Models/Score.php -->  its lines are in that file, in that order, with
//   nothing left out except where a … line says so;
// - <!-- example -->                                it isn't from our code.
// For every chapter (all files except README.md, glossary.md and ai-log.md) it checks that the
// header has "Last checked against:" with a commit git knows, and "Covers:" with paths that exist,
// and that it links back to the role guide. No file may be too large for GitHub to show as a page.
// Exit code 1 when anything is wrong, so the skill can stop.
//
// It cannot check that a sentence is true. --print shows the first line of each linked range, so
// the person or agent updating the guide can compare it with the claim next to the link.
//
// Its own tests: node --test .claude/skills/defense-update/scripts/check-links.test.mjs
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const NOT_CHAPTERS = new Set(["README.md", "glossary.md", "ai-log.md"]);
const ROLE_GUIDE = "role-guide.md";
// GitHub shows a larger file as plain text: no headings, links or diagrams.
const GITHUB_LIMIT = 512 * 1024;

function markdownFiles(folder) {
    return readdirSync(folder).flatMap((name) => {
        const path = join(folder, name);
        if (statSync(path).isDirectory()) return markdownFiles(path);
        return name.endsWith(".md") ? [path] : [];
    });
}

function lineCount(path) {
    return readFileSync(path, "utf8").split("\n").length;
}

// Every heading's anchor, as GitHub makes it.
export function headingSlugs(text) {
    const slugs = new Set();
    const seen = new Map();
    let inFence = false;
    for (const line of text.split("\n")) {
        if (/^\s*```/.test(line)) inFence = !inFence;
        const heading = inFence ? null : /^#{1,6} (.+?)\s*$/.exec(line);
        if (!heading) continue;
        const slug = heading[1]
            .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
            .toLowerCase()
            .replace(/[^\p{L}\p{N}_\- ]/gu, "")
            .replaceAll(" ", "-");
        const repeats = seen.get(slug) ?? 0;
        seen.set(slug, repeats + 1);
        slugs.add(repeats ? `${slug}-${repeats}` : slug);
    }
    return slugs;
}

// A line that says something was left out: … on its own, or in a comment.
export function isExcerptGap(line) {
    return /^(\/\/|#|\{?\/\*|<!--)?\s*…\s*(\*\/\}?|-->)?$/.test(line.trim());
}

const codeLines = (text) =>
    text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

// Why an excerpt is no longer what its file says, or null. Between two gaps its
// lines must follow each other in the file; empty lines and indentation don't count.
export function excerptProblem(excerpt, source) {
    const wanted = codeLines(excerpt);
    const actual = codeLines(source);
    const pieces = [[]];
    for (const line of wanted) {
        if (isExcerptGap(line)) pieces.push([]);
        else pieces.at(-1).push(line);
    }
    let from = 0;
    for (const piece of pieces.filter((lines) => lines.length > 0)) {
        let best = 0;
        let found = -1;
        for (let start = from; start < actual.length && found < 0; start += 1) {
            let same = 0;
            while (same < piece.length && actual[start + same] === piece[same]) same += 1;
            best = Math.max(best, same);
            if (same === piece.length) found = start;
        }
        if (found < 0) return `"${piece[best]}" isn't the next line in the file`;
        from = found + piece.length;
    }
    return null;
}

function main() {
    const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], {
        encoding: "utf8",
    }).trim();
    const guideRoot = join(repoRoot, "docs", "defense");
    const args = process.argv.slice(2);
    const print = args.includes("--print");
    const only = args.filter((arg) => !arg.startsWith("--")).map((arg) => resolve(arg));
    const shownPath = (path) => relative(repoRoot, path).replaceAll("\\", "/");

    function commitExists(sha) {
        try {
            execFileSync("git", ["cat-file", "-e", `${sha}^{commit}`], {
                cwd: repoRoot,
                stdio: "ignore",
            });
            return true;
        } catch {
            return false;
        }
    }

    const slugsByFile = new Map();
    function slugsOf(path) {
        if (!slugsByFile.has(path)) slugsByFile.set(path, headingSlugs(readFileSync(path, "utf8")));
        return slugsByFile.get(path);
    }

    const problems = [];
    let linkCount = 0;
    let excerptCount = 0;
    const files = (only.length ? only : markdownFiles(guideRoot)).sort();

    function checkHeader(name, shown, text) {
        const checked = /^- Last checked against: `([0-9a-f]{7,40})`/m.exec(text);
        if (!checked) problems.push(`${shown}: no "- Last checked against: \`<sha>\`" line`);
        else if (!commitExists(checked[1]))
            problems.push(`${shown}: git does not know commit ${checked[1]}`);

        const covers = /^- Covers: (.+)$/m.exec(text);
        if (!covers) problems.push(`${shown}: no "- Covers:" line`);
        else {
            for (const [, path] of covers[1].matchAll(/`([^`]+)`/g)) {
                if (!existsSync(join(repoRoot, path)))
                    problems.push(`${shown}: Covers path does not exist: ${path}`);
            }
        }
        if (name !== ROLE_GUIDE && !text.includes(`${ROLE_GUIDE}#`))
            problems.push(`${shown}: no link back to a section of ${ROLE_GUIDE}`);
    }

    function checkCodeBlock({ where, language, label, code }) {
        const excerpt = /^<!-- excerpt: (\S+) -->$/.exec(label);
        if (!excerpt) {
            if (/^(php|js|jsx)$/.test(language) && label !== "<!-- example -->")
                problems.push(
                    `${where}: say where this code is from: <!-- excerpt: path --> or <!-- example -->`,
                );
            return;
        }
        excerptCount += 1;
        const source = join(repoRoot, excerpt[1]);
        if (!existsSync(source)) {
            problems.push(`${where}: missing file ${excerpt[1]}`);
            return;
        }
        const problem = excerptProblem(code, readFileSync(source, "utf8"));
        if (problem) problems.push(`${where}: not what ${excerpt[1]} says now: ${problem}`);
    }

    function checkLink(file, where, target) {
        const [pathPart, anchor = ""] = target.split("#");
        const linked = pathPart ? resolve(dirname(file), decodeURI(pathPart)) : file;
        if (!existsSync(linked)) {
            problems.push(`${where}: missing file ${target}`);
            return;
        }
        if (!anchor) return;
        const range = /^L(\d+)(?:-L(\d+))?$/.exec(anchor);
        if (!range) {
            if (!statSync(linked).isFile()) return;
            if (!linked.endsWith(".md")) problems.push(`${where}: unknown anchor #${anchor}`);
            else if (!slugsOf(linked).has(decodeURIComponent(anchor)))
                problems.push(`${where}: no heading #${anchor} in ${shownPath(linked)}`);
            return;
        }
        const start = Number(range[1]);
        const end = Number(range[2] ?? range[1]);
        const total = lineCount(linked);
        if (start < 1 || end < start || end > total) {
            problems.push(`${where}: #${anchor} is outside ${pathPart} (${total} lines)`);
            return;
        }
        if (print) {
            const first = readFileSync(linked, "utf8").split("\n")[start - 1].trim();
            console.log(`${where} -> ${shownPath(linked)}#${anchor}\n    ${first}`);
        }
    }

    for (const file of files) {
        const shown = shownPath(file);
        const text = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
        const name = file.split(/[\\/]/).pop();
        if (!NOT_CHAPTERS.has(name)) checkHeader(name, shown, text);
        if (Buffer.byteLength(text) > GITHUB_LIMIT)
            problems.push(`${shown}: over 512 KB, so GitHub shows it as plain text`);

        // Links inside fenced code blocks and `inline code` are examples, not claims.
        let block = null;
        let lastText = "";
        text.split("\n").forEach((rawLine, index) => {
            const where = `${shown}:${index + 1}`;
            const fence = /^\s*```(\w*)/.exec(rawLine);
            if (fence && block) {
                checkCodeBlock({ ...block, code: block.lines.join("\n") });
                block = null;
                lastText = "";
                return;
            }
            if (fence) {
                block = { where, language: fence[1], label: lastText.trim(), lines: [] };
                return;
            }
            if (block) {
                block.lines.push(rawLine);
                return;
            }
            if (rawLine.trim()) lastText = rawLine;
            const line = rawLine.replace(/`[^`]*`/g, "");
            for (const [, target] of line.matchAll(/\]\(([^)\s]+)\)/g)) {
                if (/^(https?:|mailto:)/.test(target)) continue;
                linkCount += 1;
                checkLink(file, where, target);
            }
        });
    }

    if (problems.length) {
        console.error(`${problems.length} problem(s) in ${files.length} file(s):`);
        problems.forEach((problem) => console.error(`- ${problem}`));
        process.exit(1);
    }
    console.log(
        `OK: ${files.length} file(s), ${linkCount} link(s) and ${excerptCount} code excerpt(s) checked.`,
    );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
