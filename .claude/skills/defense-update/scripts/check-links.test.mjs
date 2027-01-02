// Tests for check-links.mjs: each rule is shown a guide that breaks it.
//
//   node --test .claude/skills/defense-update/scripts/check-links.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { excerptProblem, fileLists, headingSlugs, isExcerptGap } from "./check-links.mjs";

const SOURCE = `<?php
class ScoreController
{
    public function update()
    {
        // The professor may have changed it.
        $score = Score::firstOrNew();

        if ($score->official_score !== null) {
            throw new Refused;
        }
        $score->save();
    }
}
`;

test("an excerpt that is still in its file is fine, whatever its indentation", () => {
    const excerpt = `$score = Score::firstOrNew();
if ($score->official_score !== null) {
    throw new Refused;
}`;
    assert.equal(excerptProblem(excerpt, SOURCE), null);
});

test("a changed line is found", () => {
    const problem = excerptProblem(`$score = Score::firstOrCreate();`, SOURCE);
    assert.match(problem, /firstOrCreate/);
});

test("a line left out must be marked with …", () => {
    const silent = `public function update()
{
    $score = Score::firstOrNew();`;
    assert.match(excerptProblem(silent, SOURCE), /firstOrNew/);

    const marked = `public function update()
{
    // …
    $score = Score::firstOrNew();`;
    assert.equal(excerptProblem(marked, SOURCE), null);
});

test("lines must come in the file's order", () => {
    const excerpt = `$score->save();
// …
$score = Score::firstOrNew();`;
    assert.match(excerptProblem(excerpt, SOURCE), /firstOrNew/);
});

test("the … of each language is a gap, and code with … in it isn't", () => {
    for (const line of ["…", "// …", "# …", "{/* … */}", "/* … */", "<!-- … -->"]) {
        assert.equal(isExcerptGap(line), true, line);
    }
    assert.equal(isExcerptGap('title: "Saving…"'), false);
});

test("heading anchors are GitHub's: code marks dropped, repeats numbered, code blocks ignored", () => {
    const slugs = headingSlugs(`# The back end (Laravel API)
## 1.3.2 Walkthrough: \`ScoreController\` saves a score
## Questions
## Questions
## A [linked](x.md) heading
\`\`\`sh
# not a heading
\`\`\`
`);
    assert.deepEqual(
        [...slugs],
        [
            "the-back-end-laravel-api",
            "132-walkthrough-scorecontroller-saves-a-score",
            "questions",
            "questions-1",
            "a-linked-heading",
        ],
    );
});

const LISTS = [
    "## 1.3 Lead Backend Developer",
    "See [api.php](../../backend/routes/api.php).",
    "| File | What it does |",
    "| --- | --- |",
    "| [mentioned.php](../../backend/app/mentioned.php) | Not in a list |",
    "### 1.3.7 Your files",
    "| File | What it does | Used by |",
    "| --- | --- | --- |",
    "| [A.php](../../backend/app/A.php), [a.blade.php](../../backend/resources/a.blade.php) | Two | [C.php](../../backend/app/C.php) |",
    "| [migrations/](../../backend/database/migrations/) | A folder |",
    "### 1.4.1 What to know",
    "| [B.php](../../backend/app/B.php) | Not in a list |",
    "### 1.5.7 Your files",
    "| [A.php](../../backend/app/A.php) | Again |",
].join("\n");

test("a file is listed when it or its folder is in a Your files table", () => {
    const { unlisted } = fileLists(LISTS, [
        "backend/app/A.php",
        "backend/resources/a.blade.php",
        "backend/database/migrations/one.php",
    ]);
    assert.deepEqual(unlisted, []);
});

test("a file that is only mentioned elsewhere isn't listed", () => {
    const { unlisted } = fileLists(LISTS, [
        "backend/routes/api.php",
        "backend/app/mentioned.php",
        "backend/app/B.php",
        "backend/app/C.php",
    ]);
    assert.deepEqual(unlisted, [
        "backend/routes/api.php",
        "backend/app/mentioned.php",
        "backend/app/B.php",
        "backend/app/C.php",
    ]);
});

test("a file in two lists is named", () => {
    assert.deepEqual(fileLists(LISTS, ["backend/app/A.php"]).twice, ["backend/app/A.php"]);
});
