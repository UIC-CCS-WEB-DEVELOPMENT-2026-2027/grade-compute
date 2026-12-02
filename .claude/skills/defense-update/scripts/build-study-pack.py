"""Builds one defense's PDF study pack from the Code Defense Guide (T-JM-92).

    python .claude/skills/defense-update/scripts/build-study-pack.py <prelim|midterm|final>

Writes docs/defense/export/<defense>.pdf: a cover, the contents, that defense's rehearsal file,
then every chapter, the glossary and the AI log. Made from the Markdown, never edited by hand.

- Mermaid diagrams are rendered to SVG on this machine with @mermaid-js/mermaid-cli (npx); the
  draw.io pictures are used as they are. Nothing is sent to an online service.
- Each chapter's self-quiz becomes numbered questions, with the answers at the chapter's end.
- Links to code point at GitHub, at the commit the chapter was checked against; links between
  chapters jump inside the PDF.

Needs: Python 3 with `markdown` (pip install --user markdown), Node and npx, and frontend/'s
packages installed (npm ci in frontend/), whose Playwright Chromium prints the PDF.
"""

import argparse
import html
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import markdown

ROOT = Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip())
GUIDE = ROOT / "docs" / "defense"
HERE = Path(__file__).resolve().parent
ASSETS = ROOT / "frontend" / "src" / "assets"

DEFENSES = {
    "prelim": ("Prelim", "The local React + Laravel CRUD demo"),
    "midterm": ("Midterm", "The API security exam and audit"),
    "final": ("Final", "The cloud demo and the one-on-one code defense"),
}

# The chapters after the defense's own rehearsal file, in study order.
CHAPTERS = [
    "architecture.md",
    "backend.md",
    "features/grade-maths.md",
    "features/term-records.md",
    "features/auth.md",
    "features/subjects.md",
    "features/grade-rules.md",
    "features/sandbox.md",
    "features/history.md",
    "features/settings.md",
    "features/professor.md",
    "features/admin.md",
    "features/parent.md",
    "features/qa.md",
    "glossary.md",
    "ai-log.md",
]

LINK = re.compile(r"(!?)\[([^\]]*)\]\(([^)\s]+)\)")
QUIZ = re.compile(r"<details>\s*<summary><b>(.*?)</b></summary>\s*(.*?)</details>", re.S)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def repo_url():
    url = git("remote", "get-url", "origin")
    url = re.sub(r"^git@github\.com:", "https://github.com/", url)
    return re.sub(r"\.git$", "", url)


def slug_of(rel):
    return "chap-" + re.sub(r"[^a-z0-9]+", "-", rel.lower().removesuffix(".md")).strip("-")


def run_mermaid(source, work, name):
    """Renders the file's Mermaid blocks to SVG beside a copy of it, and returns that copy's text."""
    if "```mermaid" not in source:
        return source
    src = work / f"{name}.src.md"
    out = work / f"{name}.md"
    src.write_text(source, encoding="utf-8")
    npx = shutil.which("npx") or shutil.which("npx.cmd")
    subprocess.run(
        [npx, "-y", "@mermaid-js/mermaid-cli", "-q", "-i", str(src), "-o", str(out), "-e", "svg",
         "-c", str(HERE / "mermaid-config.json"), "-b", "white"],
        check=True,
    )
    return out.read_text(encoding="utf-8")


def quiz(text):
    """Folded questions become numbered questions; their answers go to the chapter's end."""
    answers = []

    def replace(match):
        number = len(answers) + 1
        question, answer = match.group(1).strip(), match.group(2).strip()
        answers.append(f'<p class="q"><b>Q{number}.</b> {question}</p>\n\n{answer}\n')
        return f'<p class="q"><b>Q{number}.</b> {question}</p>\n'

    text = QUIZ.sub(replace, text)
    if answers:
        text += (
            "\n\n## Answers to the self-quiz\n\n"
            "Cover this page, answer each question out loud, then check.\n\n" + "\n".join(answers)
        )
    return text


def fix_indents(text):
    """GitHub nests a list with two or three spaces; Python-Markdown wants four."""
    lines, fenced = [], False
    for line in text.split("\n"):
        if line.lstrip().startswith("```"):
            fenced = not fenced
        if not fenced:
            line = re.sub(r"^ {2,3}(?=[-*] |\d+\. )", "    ", line)
        lines.append(line)
    return "\n".join(lines)


def rewrite_links(text, md_dir, work, sha, in_pack, url):
    def replace(match):
        bang, label, target = match.groups()
        if re.match(r"^(https?:|mailto:|#)", target):
            return match.group(0)
        path, _, fragment = target.partition("#")
        candidate = (work / path) if bang and (work / path).exists() else (md_dir / path)
        resolved = candidate.resolve()
        if bang:
            return f"{bang}[{label}]({resolved.as_uri()})"
        try:
            rel = resolved.relative_to(ROOT).as_posix()
        except ValueError:
            return label
        if rel in in_pack:
            return f"[{label}](#{in_pack[rel]})"
        anchor = f"#{fragment}" if fragment and re.match(r"^L\d+", fragment) else ""
        kind = "tree" if resolved.is_dir() else "blob"
        return f"[{label}]({url}/{kind}/{sha}/{rel}{anchor})"

    return LINK.sub(replace, text)


def chapter_html(rel, work, main_sha, in_pack, url, extra_class=""):
    path = GUIDE / rel
    text = path.read_text(encoding="utf-8")
    found = re.search(r"Last checked against: `([0-9a-f]{7,40})`", text)
    sha = found.group(1) if found else main_sha
    name = slug_of(rel)
    text = run_mermaid(text, work, name)
    text = quiz(text)
    text = rewrite_links(text, path.parent, work, sha, in_pack, url)
    text = fix_indents(text)
    body = markdown.markdown(
        text,
        extensions=["tables", "fenced_code", "sane_lists", "md_in_html"],
        output_format="html",
    )
    return f'<section class="chapter {extra_class}" id="{name}">\n{body}\n</section>'


def title_of(rel):
    first = (GUIDE / rel).read_text(encoding="utf-8").split("\n", 1)[0]
    return re.sub(r"`", "", first.lstrip("# ").strip())


CSS = """
@font-face { font-family: Khand; font-weight: 600; src: url("{khand}") format("woff2"); }
@font-face { font-family: General Sans; font-weight: 400; src: url("{gs400}") format("woff2"); }
@font-face { font-family: General Sans; font-weight: 600; src: url("{gs600}") format("woff2"); }
@font-face { font-family: General Sans; font-weight: 700; src: url("{gs700}") format("woff2"); }
html { font-family: "General Sans", Arial, sans-serif; font-size: 10pt; color: #1f2937; line-height: 1.45; }
h1, h2, h3 { font-family: Khand, "General Sans", sans-serif; font-weight: 600; color: #111827; line-height: 1.1; }
h1 { font-size: 26pt; margin: 0 0 6pt; border-bottom: 2pt solid #2563eb; padding-bottom: 4pt; }
h2 { font-size: 16pt; margin: 16pt 0 6pt; color: #1e3a8a; break-after: avoid; }
h3 { font-size: 13pt; margin: 12pt 0 4pt; break-after: avoid; }
p, li { orphans: 3; widows: 3; }
a { color: #1d4ed8; text-decoration: none; }
code { font-family: Consolas, "Courier New", monospace; font-size: 8.5pt; background: #f3f4f6;
       padding: 0 2pt; border-radius: 2pt; overflow-wrap: anywhere; }
pre { background: #f3f4f6; padding: 6pt 8pt; border-radius: 4pt; white-space: pre-wrap;
      overflow-wrap: anywhere; break-inside: avoid; }
pre code { background: none; padding: 0; }
table { border-collapse: collapse; width: 100%; margin: 6pt 0 10pt; font-size: 8.5pt; }
th, td { border: 0.6pt solid #d1d5db; padding: 3pt 5pt; vertical-align: top; text-align: left;
         overflow-wrap: anywhere; }
th { background: #eff6ff; }
tr { break-inside: avoid; }
img { max-width: 100%; max-height: 235mm; display: block; margin: 8pt auto; break-inside: avoid; }
.chapter { break-before: page; }
.chapter > ul:first-of-type { font-size: 8pt; color: #6b7280; padding-left: 12pt; }
p.q { background: #eff6ff; border-left: 3pt solid #2563eb; padding: 4pt 8pt; margin: 6pt 0 2pt;
      break-inside: avoid; }
.cover { height: 250mm; display: flex; flex-direction: column; justify-content: center; }
.cover .eyebrow { font-family: Khand, sans-serif; font-size: 16pt; color: #2563eb; letter-spacing: 1pt; }
.cover h1 { font-size: 44pt; border: none; }
.cover .what { font-size: 14pt; color: #374151; }
.cover .meta { margin-top: 24pt; font-size: 9pt; color: #6b7280; }
.contents { break-before: page; }
.contents ol { font-size: 11pt; line-height: 1.8; }
.howto { font-size: 10pt; }
"""


def build(defense, keep_work=False):
    label, what = DEFENSES[defense]
    main_sha = git("rev-parse", "--short", "origin/main")
    url = repo_url()
    order = [f"rehearsal/{defense}.md", *CHAPTERS]
    in_pack = {f"docs/defense/{rel}": slug_of(rel) for rel in order}
    work = Path(tempfile.mkdtemp(prefix="study-pack-"))
    try:
        sections = [
            chapter_html(rel, work, main_sha, in_pack, url, "rehearsal" if rel.startswith("rehearsal/") else "")
            for rel in order
        ]
        contents = "\n".join(
            f'<li><a href="#{slug_of(rel)}">{html.escape(title_of(rel))}</a></li>' for rel in order
        )
        css = CSS
        for key, file in {
            "khand": "Khand-SemiBold-latin.woff2",
            "gs400": "GeneralSans-Regular.woff2",
            "gs600": "GeneralSans-Semibold.woff2",
            "gs700": "GeneralSans-Bold.woff2",
        }.items():
            css = css.replace("{" + key + "}", (ASSETS / file).as_uri())
        page = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Code Defense Guide: {label}</title>
<style>{css}</style></head><body>
<section class="cover">
  <div class="eyebrow">COMPUGRADE · CC013.23 CODE DEFENSE</div>
  <h1>{label} study pack</h1>
  <div class="what">{html.escape(what)}</div>
  <div class="meta">Made from <code>docs/defense/</code> at commit <code>{main_sha}</code> on <code>main</code>.
  Never edited by hand: the <code>defense-update</code> skill makes it again before each defense.</div>
</section>
<section class="contents">
  <h1>Contents</h1>
  <div class="howto">
  <p><b>How to study with it.</b> Start with this defense's rehearsal pages. Then, for each chapter:
  look at the diagram, follow the trace, answer the self-quiz out loud (the answers are at the
  chapter's end), then the self-check. Links to code open the exact lines on GitHub.</p>
  </div>
  <ol>{contents}</ol>
</section>
{"".join(sections)}
</body></html>"""
        html_path = work / "study-pack.html"
        html_path.write_text(page, encoding="utf-8")
        out = GUIDE / "export" / f"{defense}.pdf"
        out.parent.mkdir(exist_ok=True)
        subprocess.run(
            ["node", str(HERE / "print-pdf.mjs"), str(html_path), str(out),
             f"CompUGrade Code Defense Guide · {label} · {main_sha}"],
            check=True,
        )
        if keep_work:
            print(f"Work folder kept: {work}")
        return out
    finally:
        if not keep_work:
            shutil.rmtree(work, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("defense", choices=[*DEFENSES, "all"])
    parser.add_argument("--keep-work", action="store_true", help="keep the HTML and SVGs, to check them")
    args = parser.parse_args()
    for defense in DEFENSES if args.defense == "all" else [args.defense]:
        print(build(defense, args.keep_work))


if __name__ == "__main__":
    sys.exit(main())
