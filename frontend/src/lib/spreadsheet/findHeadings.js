// The headings over a class record's columns: each task's own name, and the
// groups above it, such as "CO 1" or "Written Works (40%)"
// (spec/roles/professor.md §12).
import {
    cleanHeading,
    getLetters,
    isAttendanceLabel,
    isDayText,
    isDetailLabel,
    isNotADay,
    readItemsInTitle,
    readPercent,
    readTerm,
} from "./labels.js";

const ONLY_A_NUMBER = /^#?\s*\d{1,2}$/;
const ONLY_SCORE = /^(?:raw\s+)?(?:scores?|points?|marks?)$/i;
// A heading that names no task by itself.
const isBareTitle = (text) => !text || ONLY_A_NUMBER.test(text) || ONLY_SCORE.test(text);
const isWeight = (text) => /^0?\.\d+$/.test(text) || /^\d{1,3}(?:\.\d+)?\s*%$/.test(text);

// The heading rows above the students, top to bottom: [{ row, spans }]. A span
// is { text, row, left, right, isMerged, isDate }. The row of highest scores
// isn't one, nor are lines such as "Teacher: …".
export function readHeadingRows(view, { lastRow, firstColumn, itemsRow }) {
    const rows = [];
    for (let row = 1; row <= lastRow; row += 1) {
        if (row === itemsRow) continue;
        const spans = [];
        for (let column = 1; column <= view.sheet.lastColumn; column += 1) {
            const heading = view.getHeading(row, column);
            if (!heading) continue;
            if (heading.row === row) spans.push(heading);
            column = Math.max(column, heading.right);
        }
        const isAboutTheClass = spans.some(
            (span) => span.right >= firstColumn && isDetailLabel(span.text),
        );
        if (spans.length && !isAboutTheClass) rows.push({ row, spans });
    }
    return rows;
}

// Terms side by side on one sheet: [{ term, left, right }], or [] when the
// headings name fewer than two.
export function readTermSpans(headingRows, lastColumn) {
    for (const { spans } of headingRows) {
        const found = spans.flatMap((span, index) => {
            const term = readTerm(span.text, { isWhole: true });
            if (!term) return [];
            const right = span.isMerged
                ? span.right
                : (spans[index + 1]?.left ?? lastColumn + 1) - 1;
            return right > span.left ? [{ term, left: span.left, right }] : [];
        });
        if (new Set(found.map(({ term }) => term.order)).size >= 2) return found;
    }
    return [];
}

// The day a column is for, as attendance has: { day, text }, or null. day is a
// real date, and text what the heading says when it isn't one.
export function readDay(view, headingRows, column, itemsRow) {
    const heads = headingRows.flatMap(({ spans }) =>
        spans.filter((span) => span.left <= column && span.right >= column),
    );
    const item = itemsRow === null ? null : view.getHeading(itemsRow, column);
    if (item) heads.push(item);
    const date = heads.findLast((span) => span.isDate);
    if (date) return { day: date.text, text: date.text };
    const text = heads.findLast((span) => isDayText(span.text));
    if (text) return { day: null, text: text.text };
    const isUnderAttendance = heads.some(
        (span) => span.right > span.left && isAttendanceLabel(span.text),
    );
    const own = heads.at(-1);
    if (!isUnderAttendance || isNotADay(own.text)) return null;
    return { day: null, text: own.isMerged ? "" : own.text };
}

const isInside = (inner, outer) => [...inner].every((column) => outer.has(column));

// Whether a heading over these columns fits what the formulas add up together:
// every such set is inside it, around it, or apart from it.
function fits(columns, together) {
    return together.every((set) => {
        const shared = [...set].filter((column) => columns.has(column)).length;
        return shared === 0 || shared === set.size || isInside(columns, set);
    });
}

// How far to the right a heading that isn't merged reaches over empty cells. One
// that starts before the tasks, or is alone in its row, is the sheet's title.
function findReach(span, next, columns, together, titles) {
    if (!columns.includes(span.left)) return [];
    const under = columns.filter((column) => column >= span.left && column < next);
    if (under.length < 2) return under;
    const inSheet = new Set(columns);
    const sets = together
        .map((set) => new Set([...set].filter((column) => inSheet.has(column))))
        .filter((set) => set.size < columns.length);
    for (let count = under.length; count > 0; count -= 1) {
        const taken = under.slice(0, count);
        const isSet = sets.some((set) => set.size === count && isInside(taken, set));
        if (isSet) return taken;
    }

    const [first] = under;
    const titleOf = (column) => {
        const text = titles.get(column) ?? "";
        return readItemsInTitle(text)?.title ?? text;
    };
    const lettersOf = (column) => getLetters(titleOf(column)).toLowerCase();
    const isNumbered = (column) => /\d\W*$/.test(titleOf(column));
    // "Quizzes" over Quiz 1, Quiz 2 and Exam ends at the Exam.
    const isNamedAfter =
        lettersOf(first).length >= 2 &&
        span.text.toLowerCase().startsWith(lettersOf(first).slice(0, 4));
    const end = under.findIndex(
        (column) =>
            // The formulas take one of them without the other.
            sets.some((set) => set.has(first) !== set.has(column)) ||
            (isNamedAfter && lettersOf(column) !== lettersOf(first)) ||
            // "Exam" after TLA 1, TLA 2 and AT 1 isn't one of them, nor is
            // "Recitation" after the "Score" under "Exam".
            (isNumbered(first) && !isNumbered(column)) ||
            (isBareTitle(titleOf(first)) && !isBareTitle(titleOf(column))),
    );
    return end === -1 ? under : under.slice(0, end);
}

// Each task column's headings: Map(column -> { title, letters, groups }).
// groups: [{ name, percent }], outermost first. together: the sets of columns
// the formulas add up (readRowFormulas).
export function readTaskHeadings(headingRows, columns, together) {
    const covered = (span) => columns.filter((at) => at >= span.left && at <= span.right);
    const own = new Map();
    for (const column of columns) {
        const heads = headingRows
            .flatMap(({ spans }) => spans)
            .filter((span) => span.left <= column && span.right >= column)
            .filter((span) => !span.isDate && !isWeight(span.text));
        const title = heads.findLast((span) => covered(span).length === 1) ?? heads.at(-1) ?? null;
        own.set(column, title);
    }
    const titles = new Map([...own].map(([column, span]) => [column, span?.text ?? ""]));

    const groups = new Map(columns.map((column) => [column, []]));
    for (const { row, spans } of headingRows) {
        const words = spans.filter((span) => !span.isDate && !isWeight(span.text));
        if (words.length === 1 && !words[0].isMerged) continue;
        words.forEach((span, index) => {
            const next = spans[spans.indexOf(words[index]) + 1]?.left ?? Infinity;
            const under = (
                span.isMerged ? covered(span) : findReach(span, next, columns, together, titles)
            ).filter((column) => own.get(column) !== span && (own.get(column)?.row ?? 0) > row);
            // One over everything says nothing about any of them.
            if (!under.length || (under.length === columns.length && columns.length > 1)) return;
            if (!fits(new Set(under), together)) return;
            for (const column of under) {
                groups.get(column).push({
                    name: cleanHeading(span.text),
                    percent: readPercent(span.text),
                    left: span.left,
                });
            }
        });
    }

    const names = new Map();
    for (const column of columns) {
        const text = titles.get(column);
        const above = groups.get(column);
        const group = above.at(-1);
        const isBare = isBareTitle(text);
        const mates = group
            ? columns.filter((at) => groups.get(at).at(-1)?.left === group.left)
            : columns;
        // A single task under a heading, with no name of its own, has the heading's.
        const isAlone = isBare && Boolean(group) && mates.length === 1;
        let title = cleanHeading(text);
        if (isBare && group) {
            const number = /\d+/.exec(text)?.[0] ?? mates.indexOf(column) + 1;
            title = mates.length > 1 ? `${group.name} ${number}` : group.name;
        } else if (isBare) title = `Task ${/\d+/.exec(text)?.[0] ?? columns.indexOf(column) + 1}`;
        names.set(column, {
            title,
            letters: isAlone ? title : isBare ? "" : getLetters(title) || title,
            hasOwnName: Boolean(text),
            percent: readPercent(text) ?? (isAlone ? group.percent : null),
            groups: above
                .filter(
                    (item) => item.name.toLowerCase() !== title.toLowerCase() || mates.length > 1,
                )
                .map(({ name, percent }) => ({ name, percent })),
        });
    }
    return names;
}
