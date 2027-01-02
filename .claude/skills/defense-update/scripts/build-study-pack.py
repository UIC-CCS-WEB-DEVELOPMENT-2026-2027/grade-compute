"""Builds one defense's PDF study pack from the Code Defense Guide (T-JM-92).

    python .claude/skills/defense-update/scripts/build-study-pack.py <prelim|midterm|final|all>

Writes docs/defense/export/<defense>.pdf (--out <folder> for a try-out somewhere else): a cover, the contents, the role guide up to that defense
(each term builds on the one before), then every chapter, the glossary and the AI log. Made from the
Markdown, never edited by hand.

- Mermaid diagrams are rendered to SVG on this machine with @mermaid-js/mermaid-cli (npx); the
  draw.io pictures are used as they are. Nothing is sent to an online service.
- Folded questions become numbered questions. The answers go to the chapter's end, and in the role
  guide to the end of each section. A question's number links to its answer, and the answer back.
- Other folded blocks (the role guide's file lists) are printed open.
- Links to code point at GitHub, at the commit the chapter was checked against; links between
  chapters, and to a heading, jump inside the PDF.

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
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import unquote, urlparse

import markdown

ROOT = Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip())
GUIDE = ROOT / "docs" / "defense"
HERE = Path(__file__).resolve().parent
ASSETS = ROOT / "frontend" / "src" / "assets"

DEFENSES = {
    "prelim": ("Prelim", "The app works locally, end to end: React, our Laravel API and MySQL"),
    "midterm": ("Midterm", "Who gets in, security, accessibility and speed: Audit 2 and the API security exam"),
    "final": ("Final", "The live site, and the one-on-one code defense"),
}

ROLE_GUIDE = "role-guide.md"

# The chapters after the role guide, in study order.
CHAPTERS = [
    "architecture.md",
    "backend.md",
    "database.md",
    "testing.md",
    "features/grade-maths.md",
    "features/term-records.md",
    "features/auth.md",
    "features/subjects.md",
    "features/grade-rules.md",
    "features/sandbox.md",
    "features/history.md",
    "features/settings.md",
    "features/professor.md",
    "features/class-files.md",
    "features/parent.md",
    "features/student-extras.md",
    "features/qa.md",
    "glossary.md",
    "ai-log.md",
]

LINK = re.compile(r"(!?)\[([^\]]*)\]\(([^)\s]+)\)")
QUIZ = re.compile(r"<details>\s*<summary><b>(.*?)</b></summary>\s*(.*?)</details>", re.S)
FOLD = re.compile(r"<details>\s*<summary>(?!<b>)(.*?)</summary>\s*(.*?)</details>", re.S)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def repo_url():
    url = git("remote", "get-url", "origin")
    url = re.sub(r"^git@github\.com:", "https://github.com/", url)
    return re.sub(r"\.git$", "", url)


def slug_of(rel):
    return "chap-" + re.sub(r"[^a-z0-9]+", "-", rel.lower().removesuffix(".md")).strip("-")


def up_to(text, defense):
    """The role guide without the parts that come after this defense."""
    parts = re.split(r"(?m)^(?=# Part \d)", text)
    return "".join(parts[: 2 + list(DEFENSES).index(defense)])


def heading_slug(value, _separator="-"):
    """A heading's anchor as GitHub makes it."""
    return re.sub(r"[^\w\- ]", "", value.strip().lower()).replace(" ", "-")


def heading_slugs(text):
    titles = re.findall(r"(?m)^#{1,6} (.+)$", text)
    return {heading_slug(re.sub(r"[`*]", "", title)) for title in titles}


def run_mermaid(source, work, name):
    """Renders the file's Mermaid blocks to SVG beside a copy of it, and returns that copy's text.
    A chapter already rendered for another defense in this run is used again."""
    if "```mermaid" not in source:
        return source
    src = work / f"{name}.src.md"
    out = work / f"{name}.md"
    if out.exists() and src.read_text(encoding="utf-8") == source:
        return out.read_text(encoding="utf-8")
    src.write_text(source, encoding="utf-8")
    npx = shutil.which("npx") or shutil.which("npx.cmd")
    subprocess.run(
        [npx, "-y", "@mermaid-js/mermaid-cli", "-q", "-i", str(src), "-o", str(out), "-e", "svg",
         "-c", str(HERE / "mermaid-config.json"), "-b", "white"],
        check=True,
    )
    return out.read_text(encoding="utf-8")


def quiz(text, name, by_section=False):
    """Folded questions become numbered questions; their answers go to the chapter's end, or to the
    end of each "## " section. Each number links to the other one. Other folds are printed open."""
    count = 0

    def move_answers(part):
        answers = []

        def replace(match):
            nonlocal count
            count += 1
            question, answer = match.group(1).strip(), match.group(2).strip()
            question = re.sub(r"`([^`]+)`", r"<code>\1</code>", question)
            answers.append(
                f'<p class="q" id="{name}-a{count}"><b><a href="#{name}-q{count}">Q{count}.</a></b> {question}</p>'
                f"\n\n{answer}\n"
            )
            return (
                f'<p class="q" id="{name}-q{count}"><b><a href="#{name}-a{count}">Q{count}.</a></b> {question}</p>\n'
            )

        part = QUIZ.sub(replace, part)
        if not answers:
            return part
        section = re.match(r"## (\d+\.\d+) ", part)
        title = f"### Answers for {section.group(1)}" if section else "## Answers to the questions"
        return (
            f"{part.rstrip()}\n\n{title}\n\n"
            "Cover this page, answer each question out loud, then check. A number goes back to its question."
            "\n\n" + "\n".join(answers) + "\n\n"
        )

    parts = re.split(r"(?m)^(?=## \d|# Part \d)", text) if by_section else [text]
    text = "".join(move_answers(part) for part in parts)
    return FOLD.sub(lambda match: f'<p class="fold">{match.group(1).strip()}</p>\n\n{match.group(2).strip()}\n', text)


def fix_indents(text):
    """GitHub nests a list with two or three spaces; Python-Markdown wants four."""
    lines, fenced = [], False
    for line in text.split("\n"):
        if line.lstrip().startswith("```"):
            fenced = not fenced
        if not fenced:
            line = re.sub(r"^ {2,3}(?=[-*] |\d{1,2}\. )", "    ", line)
            # A status code that starts a line ("422. The browser ...") isn't a list.
            line = re.sub(r"^(\s*\d{3,})\. ", r"\1\\. ", line)
            line = re.sub(r"^(\s*- )\[ \] ", "\\1\N{BALLOT BOX} ", line)
        lines.append(line)
    return "\n".join(lines)


def rewrite_links(text, here, work, sha, in_pack, url):
    md_dir = (GUIDE / here).parent

    def replace(match):
        bang, label, target = match.groups()
        if re.match(r"^(https?:|mailto:)", target):
            return match.group(0)
        if target.startswith("#"):
            target = f"{Path(here).name}{target}"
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
            chapter, slugs = in_pack[rel]
            # A part left out of this PDF (a later term's) has no link.
            if fragment and fragment not in slugs:
                return label
            return f"[{label}](#{chapter}{'-' + fragment if fragment else ''})"
        anchor = f"#{fragment}" if fragment else ""
        kind = "tree" if resolved.is_dir() else "blob"
        # Documents are read as they are now; the code, as it was when it was checked.
        ref = "main" if rel.startswith("docs/") else sha
        return f"[{label}]({url}/{kind}/{ref}/{rel}{anchor})"

    return LINK.sub(replace, text)


def fit_diagrams(body):
    """A rendered diagram is as wide as its text needs, not as wide as the page: its letters are then
    about the size of the page's own."""

    def replace(match):
        svg = Path(unquote(urlparse(match.group(1)).path).lstrip("/" if sys.platform == "win32" else ""))
        box = re.search(r'viewBox="\S+ \S+ (\S+) \S+"', svg.read_text(encoding="utf-8")[:2000])
        if svg.name.endswith(".drawio.svg") or not box:
            return match.group(0)
        return f'{match.group(0)} style="width: {float(box.group(1)) * 0.8:.0f}px"'

    return re.sub(r'src="(file:[^"]+\.svg)"', replace, body)


def chapter_text(rel, defense):
    text = (GUIDE / rel).read_text(encoding="utf-8")
    return up_to(text, defense) if rel == ROLE_GUIDE else text


def chapter_html(rel, defense, work, main_sha, in_pack, url):
    text = chapter_text(rel, defense)
    found = re.search(r"Last checked against: `([0-9a-f]{7,40})`", text)
    sha = found.group(1) if found else main_sha
    name = slug_of(rel)
    text = run_mermaid(text, work, f"{name}-{defense}" if rel == ROLE_GUIDE else name)
    text = quiz(text, name, by_section=rel == ROLE_GUIDE)
    text = rewrite_links(text, rel, work, sha, in_pack, url)
    text = fix_indents(text)
    body = markdown.markdown(
        text,
        extensions=["tables", "fenced_code", "sane_lists", "md_in_html", "toc"],
        extension_configs={"toc": {"slugify": lambda value, sep: f"{name}-{heading_slug(value)}"}},
        output_format="html",
    )
    body = body.replace("<li>\N{BALLOT BOX}", '<li class="todo">\N{BALLOT BOX}')
    return f'<section class="chapter" id="{name}">\n{fit_diagrams(body)}\n</section>'


def title_of(rel):
    first = (GUIDE / rel).read_text(encoding="utf-8").split("\n", 1)[0]
    return re.sub(r"`", "", first.lstrip("# ").strip())


CSS = """
@font-face { font-family: Khand; font-weight: 600; src: url("{khand}") format("woff2"); }
@font-face { font-family: General Sans; font-weight: 400; src: url("{gs400}") format("woff2"); }
@font-face { font-family: General Sans; font-weight: 600; src: url("{gs600}") format("woff2"); }
@font-face { font-family: General Sans; font-weight: 700; src: url("{gs700}") format("woff2"); }
html { font-family: "General Sans", Arial, sans-serif; font-size: 10pt; color: #1f2937; line-height: 1.45; }
body { margin: 0; }
h1, h2, h3 { font-family: Khand, "General Sans", sans-serif; font-weight: 600; color: #111827; line-height: 1.1; }
h1 { padding-top: 3pt; font-size: 26pt; margin: 0 0 6pt; border-bottom: 2pt solid #2563eb; padding-bottom: 4pt; }
h2 { font-size: 16pt; margin: 16pt 0 6pt; color: #1e3a8a; break-after: avoid; }
h3 { font-size: 13pt; margin: 12pt 0 4pt; break-after: avoid; }
h4 { break-after: avoid; }
p, li { orphans: 3; widows: 3; }
p:has(+ pre), p:has(+ table), p:has(+ ul), p:has(+ ol), p:has(+ p > img) { break-after: avoid; }
a { color: #1d4ed8; text-decoration: none; }
code { font-family: Consolas, "Courier New", monospace; font-size: 8.5pt; background: #f3f4f6;
       padding: 0 2pt; border-radius: 2pt; overflow-wrap: anywhere; }
pre { background: #f3f4f6; padding: 6pt 8pt; border-radius: 4pt; white-space: pre-wrap;
      overflow-wrap: anywhere; break-inside: avoid; }
pre code { background: none; padding: 0; }
table { border-collapse: collapse; width: 100%; margin: 6pt 0 10pt; font-size: 8.5pt; }
th, td { border: 0.6pt solid #d1d5db; padding: 3pt 5pt; vertical-align: top; text-align: left;
         overflow-wrap: break-word; }
td code { overflow-wrap: break-word; }
th { background: #eff6ff; }
tr { break-inside: avoid; }
img { max-width: 100%; max-height: 235mm; display: block; margin: 8pt auto; break-inside: avoid; }
.chapter { break-before: page; }
.chapter > h1 + ul { font-size: 8pt; color: #6b7280; padding-left: 12pt; }
p.q { background: #eff6ff; border-left: 3pt solid #2563eb; padding: 4pt 8pt; margin: 6pt 0 2pt;
      break-inside: avoid; break-after: avoid; }
p.q:has(+ p.q) { break-after: auto; }
p.q + ul, p.q + ol { break-inside: avoid; }
p.fold { font-weight: 600; margin: 8pt 0 2pt; break-after: avoid; }
li.todo { list-style: none; margin-left: -12pt; }
.cover { height: 250mm; display: flex; flex-direction: column; justify-content: center; }
.cover .eyebrow { font-family: Khand, sans-serif; font-size: 16pt; color: #2563eb; letter-spacing: 1pt; }
.cover h1 { font-size: 44pt; border: none; }
.cover .what { font-size: 14pt; color: #374151; }
.cover .meta { margin-top: 24pt; font-size: 9pt; color: #6b7280; }
.contents { break-before: page; }
.contents ol { font-size: 11pt; line-height: 1.8; }
.howto { font-size: 10pt; }
"""


def build(defense, work, folder):
    label, what = DEFENSES[defense]
    main_sha = git("rev-parse", "--short=8", "origin/main")
    url = repo_url()
    order = [ROLE_GUIDE, *CHAPTERS]
    in_pack = {
        f"docs/defense/{rel}": (slug_of(rel), heading_slugs(chapter_text(rel, defense))) for rel in order
    }
    # Each chapter's diagrams start their own browser, so a few chapters go at once.
    with ThreadPoolExecutor(4) as pool:
        sections = list(
            pool.map(lambda rel: chapter_html(rel, defense, work, main_sha, in_pack, url), order)
        )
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
  <div class="meta">Made from <code>docs/defense/</code>, checked against commit <code>{main_sha}</code> on <code>main</code>.
  Never edited by hand: the <code>defense-update</code> skill makes it again before each defense.</div>
</section>
<section class="contents">
  <h1>Contents</h1>
  <div class="howto">
  <p><b>How to study with it.</b> Start with the role guide: "Everyone", then your role's section. Then, for
  each chapter you own: look at the diagram, follow the trace, answer the questions out loud, then the
  self-check. The answers are at the end of the section or chapter: a question's number jumps to its
  answer, and back. Links to code open the file on GitHub.</p>
  </div>
  <ol>{contents}</ol>
</section>
{"".join(sections)}
</body></html>"""
    html_path = work / "study-pack.html"
    html_path.write_text(page, encoding="utf-8")
    out = folder / f"{defense}.pdf"
    out.parent.mkdir(exist_ok=True)
    subprocess.run(
        ["node", str(HERE / "print-pdf.mjs"), str(html_path), str(out),
         f"CompUGrade Code Defense Guide · {label} · {main_sha}"],
        check=True,
    )
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("defense", choices=[*DEFENSES, "all"])
    parser.add_argument("--out", type=Path, default=GUIDE / "export", help="another folder, for a try-out")
    parser.add_argument("--keep-work", action="store_true", help="keep the HTML and SVGs, to check them")
    args = parser.parse_args()
    work = Path(tempfile.mkdtemp(prefix="study-pack-"))
    try:
        for defense in DEFENSES if args.defense == "all" else [args.defense]:
            print(build(defense, work, args.out))
    finally:
        if args.keep_work:
            print(f"Work folder kept: {work}")
        else:
            shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
