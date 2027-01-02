// The class record (spec/roles/professor.md §5, §9, §11, T-JM-86): one sheet
// per grading period, laid out like the professor's own grading sheets, and a
// Summary sheet. Pure functions: the sheet's columns and header rows, the
// unsaved edits, the values the computed columns show (worked out by
// lib/grades.js), the browser's checks, what one save sends, and the footer
// rows.
//
// A task is referred to by its id once saved, or by the key the browser gave
// it while it's new ("new-3"). edits = { tasks: { ref: { title, description,
// maxScore } }, newTasks: [{ key, term, criterionKey }], scores: { cellKey: text },
// deletedTasks: { taskId: true }, nextKey }. Every change waits for Save, so
// undo and redo, which step through edits, cover them all (T-JM-96).
import { isFormulaText } from "@/lib/cellText";
import {
    calculateOfficialCriterionGrade,
    calculateOfficialFinalGrade,
    calculateOfficialGrade,
    calculateOfficialTaskPercentage,
} from "@/lib/grades";
import { getGradeScaleValue, getGradeStatus, getRuleSettings } from "@/lib/ruleSettings";
import { ruleToTree } from "@/lib/rules";
import { validateScore } from "@/lib/scores";
import { TERM_KEYS, getClassTermKeys } from "@/lib/terms";
import { getAttainment, getOutcomeGrade } from "@/features/professor/lib/outcomes";
import { getRepeatedTitles } from "@/features/professor/lib/taskNames";

// newSessions and marks: the attendance block's (recordAttendance.js, T-JM-87).
export const EMPTY_EDITS = {
    tasks: {},
    newTasks: [],
    scores: {},
    newSessions: [],
    marks: {},
    deletedTasks: {},
    deletedSessions: {},
    nextKey: 1,
};

export const MAX_MESSAGE = "Please enter a whole-number maximum score greater than zero.";

// "1 change", "3 changes".
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// The key of one cell: a student's enrolment and a task (its id or new key).
export function cellKey(enrolmentId, ref) {
    return `${enrolmentId}:${ref}`;
}

// The empty column at the end of a leaf criterion's group, where a new task is typed.
export function placeholderRef(term, leafId) {
    return `+${term}:${leafId}`;
}

const isWhole = (text) => /^\d+$/.test(String(text ?? "").trim());

// ---------------------------------------------------------------------------
// The saved data
// ---------------------------------------------------------------------------

// Each saved cell of the roster (GET /api/classes/{id}/students): its official
// score and the updatedAt the save sends back.
export function getSavedCells(roster) {
    const cells = {};
    for (const entry of roster) {
        for (const criteria of Object.values(entry.grades ?? {})) {
            for (const tasks of Object.values(criteria ?? {})) {
                for (const task of Array.isArray(tasks) ? tasks : []) {
                    cells[cellKey(entry.id, task.id)] = {
                        saved: task.officialScore ?? null,
                        updatedAt: task.scoreUpdatedAt ?? null,
                    };
                }
            }
        }
    }
    return cells;
}

const savedText = (savedCells, key) => {
    const saved = savedCells[key]?.saved;
    return saved === null || saved === undefined ? "" : String(saved);
};

// The term whose sheet opens when the link names none: the latest of the
// class's terms with a saved task, so a finished Prelim doesn't come first
// (owner decision, 2026-12-03); the first term when none has one.
export function getOpeningTerm(terms, tasks) {
    const used = new Set(tasks.map((task) => task.term));
    return terms.findLast((term) => used.has(term.key))?.key ?? terms[0].key;
}

// ---------------------------------------------------------------------------
// Tasks, saved and new, with what was typed over them
// ---------------------------------------------------------------------------

// Every task of the record, saved and new: { ref, term, criterionKey, task
// (the saved one, or null), title, description, maxText, maxScore (the maximum
// in effect: the typed one when it's a whole number above 0, else the saved
// one), deleted (deleted when the record is saved, T-JM-96) }.
export function getRecordTasks(tasks, edits) {
    const toRecordTask = (ref, term, criterionKey, task) => {
        const typed = edits.tasks[ref] ?? {};
        const title = typed.title ?? task?.title ?? "";
        const description = typed.description ?? task?.description ?? "";
        const maxText = typed.maxScore ?? (task ? String(task.maxScore) : "");
        const typedMax = isWhole(maxText) && Number(maxText) > 0 ? Number(maxText) : null;
        return {
            ref,
            term,
            criterionKey,
            task,
            title,
            description,
            maxText,
            maxScore: typedMax ?? task?.maxScore ?? null,
            deleted: Boolean(task && edits.deletedTasks?.[ref]),
        };
    };
    return [
        ...[...tasks]
            .sort((a, b) => a.sequenceNumber - b.sequenceNumber || a.id - b.id)
            .map((task) => toRecordTask(task.id, task.term, task.criterionKey, task)),
        ...edits.newTasks.map((item) => toRecordTask(item.key, item.term, item.criterionKey, null)),
    ];
}

// A cell's text: what was typed, or the saved score.
export function getCellText(edits, savedCells, key) {
    return key in edits.scores ? edits.scores[key] : savedText(savedCells, key);
}

// ---------------------------------------------------------------------------
// Editing
// ---------------------------------------------------------------------------

// A saved or new task's title, description or number of items ("title",
// "description" or "maxScore").
export function editTask(edits, ref, field, value) {
    return pruneNewTasks({
        ...edits,
        tasks: { ...edits.tasks, [ref]: { ...edits.tasks[ref], [field]: value } },
    });
}

export function editScore(edits, key, value) {
    return pruneNewTasks({ ...edits, scores: { ...edits.scores, [key]: value } });
}

// Typing into a leaf's empty column makes a new task there: returns the
// edits with it, and its key.
export function addNewTask(edits, term, criterionKey) {
    const key = `new-${edits.nextKey}`;
    return {
        edits: {
            ...edits,
            newTasks: [...edits.newTasks, { key, term, criterionKey }],
            nextKey: edits.nextKey + 1,
        },
        key,
    };
}

// A new task whose title, number of items and cells are all empty again is
// dropped, so it doesn't count as a change.
function pruneNewTasks(edits) {
    const isEmpty = ({ key }) =>
        !String(edits.tasks[key]?.title ?? "").trim() &&
        !String(edits.tasks[key]?.description ?? "").trim() &&
        !String(edits.tasks[key]?.maxScore ?? "").trim() &&
        !Object.entries(edits.scores).some(
            ([cell, text]) => cell.endsWith(`:${key}`) && String(text).trim(),
        );
    const empty = edits.newTasks.filter(isEmpty).map((item) => item.key);
    if (!empty.length) return edits;
    return {
        ...edits,
        newTasks: edits.newTasks.filter((item) => !empty.includes(item.key)),
        tasks: Object.fromEntries(
            Object.entries(edits.tasks).filter(([ref]) => !empty.includes(ref)),
        ),
        scores: Object.fromEntries(
            Object.entries(edits.scores).filter(
                ([cell]) => !empty.some((key) => cell.endsWith(`:${key}`)),
            ),
        ),
    };
}

// The edits without a task's (after it's deleted, or its details were saved
// from its menu: "fields" keeps its cells).
export function dropTaskEdits(edits, ref, { fieldsOnly = false } = {}) {
    const tasks = { ...edits.tasks };
    delete tasks[ref];
    if (fieldsOnly) return { ...edits, tasks };
    return {
        ...edits,
        tasks,
        newTasks: edits.newTasks.filter((item) => item.key !== ref),
        scores: Object.fromEntries(
            Object.entries(edits.scores).filter(([cell]) => !cell.endsWith(`:${ref}`)),
        ),
    };
}

// Deleting a task from its menu (T-JM-96): a saved task is marked, and goes
// when the record is saved; a new one is removed at once, with its cells.
export function deleteTask(edits, ref) {
    if (edits.newTasks.some((item) => item.key === ref)) return dropTaskEdits(edits, ref);
    return { ...edits, deletedTasks: { ...edits.deletedTasks, [ref]: true } };
}

// Restore task: a saved task marked deleted stays.
export function restoreTask(edits, ref) {
    const deletedTasks = { ...edits.deletedTasks };
    delete deletedTasks[ref];
    return { ...edits, deletedTasks };
}

// What a spreadsheet would read as more than text: a formula, or a quoted cell
// that can hide one.
const isNotText = (text) => text.startsWith('"') || isFormulaText(text);

// The selected block for the clipboard, as Excel and Google Sheets read it: rows
// by line, cells by tab. Each cell stays one cell of text: a name someone typed
// as a formula gets an apostrophe in front, so it's never worked out.
export function formatCopy(rows) {
    const cellText = (value) => {
        const text = String(value)
            .replace(/\s*[\t\r\n]\s*/g, " ")
            .trim();
        return isNotText(text) ? `'${text}` : text;
    };
    return rows.map((row) => row.map(cellText).join("\t")).join("\n");
}

// A block copied from Excel or Google Sheets, or from this record (without the
// apostrophe formatCopy adds): rows by line, cells by tab.
export function parsePaste(text) {
    const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
    if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
    const cellText = (cell) =>
        cell.startsWith("'") && isNotText(cell.slice(1)) ? cell.slice(1) : cell;
    return lines.map((line) => line.split("\t").map((cell) => cellText(cell.trim())));
}

// ---------------------------------------------------------------------------
// A term's sheet: columns and header rows
// ---------------------------------------------------------------------------

// The rule's criteria as a tree of { id, name, share (of its parent, in
// hundredths of a percent), children, depth }.
function criteriaTree(rule) {
    const withDepth = (nodes, depth) =>
        (nodes ?? []).map((node) => ({
            id: node.id,
            name: node.name,
            share: node.share,
            depth,
            children: withDepth(node.children, depth + 1),
        }));
    return withDepth(ruleToTree(rule).children, 1);
}

const leavesOf = (node) => (node.children.length ? node.children.flatMap(leavesOf) : [node]);

// A term's sheet. Returns { depth, groupRows, leaves, raw, computed }:
// - groupRows: one header row per level of the rule, each cell { id, name,
//   start (its first raw column's place), colSpan, rowSpan, leaf } over its
//   leaves' raw columns (a leaf above the deepest level reaches down to it)
// - raw: the raw columns, leaf by leaf: { ref, leafId, leafName, recordTask }
//   for each task, then { ref, leafId, leafName, placeholder: true } (the +
//   column, T-JM-96); a collapsed criterion (collapsed: a Set of criterion
//   ids, T-JM-88) is one { ref, foldedId, leafName, folded: true, hidden (its
//   tasks' refs) } column instead
// - computedCollapsed: "computed" is in collapsed
// - computed: { kind: "task", ref, label } for each task's percentage, then
//   { kind: "criterion", id, label, share } for each criterion (a parent after
//   its children), then { kind: "term" }, and "scale" and "descriptor" when
//   the rule has a grade scale or descriptors
export function getSheetColumns(
    rule,
    recordTasks,
    term,
    collapsed = new Set(),
    { readOnly = false } = {},
) {
    const tree = criteriaTree(rule);
    const depth = Math.max(1, ...tree.flatMap(leavesOf).map((leaf) => leaf.depth));
    // Each leaf with the outermost collapsed criterion it's under (T-JM-88), if any.
    const leaves = [];
    const walk = (node, folded) => {
        const into = folded ?? (collapsed.has(node.id) ? node : null);
        if (node.children.length) node.children.forEach((child) => walk(child, into));
        else leaves.push({ leaf: node, folded: into });
    };
    tree.forEach((node) => walk(node, null));
    const raw = [];
    const tasks = [];
    const width = {};
    for (const { leaf, folded } of leaves) {
        const own = recordTasks.filter(
            (item) => item.term === term && item.criterionKey === leaf.id,
        );
        own.forEach((recordTask) => tasks.push({ ref: recordTask.ref, recordTask }));
        if (folded) {
            // A collapsed criterion shows as one narrow column, holding its
            // tasks out of sight (hidden: their refs, for pasting).
            let column = raw.find((item) => item.foldedId === folded.id);
            if (!column) {
                column = {
                    ref: `~${folded.id}`,
                    foldedId: folded.id,
                    leafName: folded.name,
                    folded: true,
                    hidden: [],
                };
                raw.push(column);
            }
            column.hidden.push(...own.map((recordTask) => recordTask.ref));
            continue;
        }
        own.forEach((recordTask) =>
            raw.push({ ref: recordTask.ref, leafId: leaf.id, leafName: leaf.name, recordTask }),
        );
        // Read-only, the + column only holds the place of a criterion without tasks.
        const withPlaceholder = !readOnly || own.length === 0;
        if (withPlaceholder) {
            raw.push({
                ref: placeholderRef(term, leaf.id),
                leafId: leaf.id,
                leafName: leaf.name,
                placeholder: true,
            });
        }
        width[leaf.id] = own.length + (withPlaceholder ? 1 : 0);
    }
    const span = (node) =>
        collapsed.has(node.id)
            ? 1
            : node.children.length
              ? node.children.reduce((sum, child) => sum + span(child), 0)
              : width[node.id];

    const groupRows = Array.from({ length: depth }, () => []);
    const visit = (node, start) => {
        const leaf = node.children.length === 0;
        const folded = collapsed.has(node.id);
        groupRows[node.depth - 1].push({
            id: node.id,
            name: node.name,
            start,
            colSpan: span(node),
            rowSpan: leaf || folded ? depth - node.depth + 1 : 1,
            leaf,
            collapsed: folded,
        });
        if (!folded) visitAll(node.children, start);
    };
    const visitAll = (nodes, start) =>
        nodes.reduce((at, node) => {
            visit(node, at);
            return at + span(node);
        }, start);
    visitAll(tree, 0);

    const settings = getRuleSettings(rule);
    const criteria = [];
    const postOrder = (node, path) => {
        const names = [...path, node.name];
        node.children.forEach((child) => postOrder(child, names));
        // A parent by its name ("CO1"); a leaf with its parent's ("CO1 TLA").
        criteria.push({
            kind: "criterion",
            id: node.id,
            label: node.children.length ? node.name : names.slice(-2).join(" "),
            share: node.share,
        });
    };
    tree.forEach((node) => postOrder(node, []));
    const computed = [
        ...tasks.map((column) => ({
            kind: "task",
            ref: column.ref,
            label: `${column.recordTask.title || "New task"} %`,
        })),
        ...criteria,
        { kind: "term" },
        ...(settings.gradeScale.length ? [{ kind: "scale" }] : []),
        ...(settings.descriptors.length ? [{ kind: "descriptor" }] : []),
    ];
    return { depth, groupRows, raw, computed, computedCollapsed: collapsed.has("computed") };
}

// The columns a pasted or filled block counts across (spec §11, T-JM-96):
// one per task, in the sheet's order, as a spreadsheet's block has them. The
// + columns aren't counted; a collapsed group's tasks are, marked hidden with
// the group's name, so a block that reaches them can be refused. raw:
// getSheetColumns' raw. Returns [{ ref, index (in raw, or the folded
// column's), hidden, group }].
export function getDataColumns(raw) {
    return raw.flatMap((column, index) => {
        if (column.placeholder) return [];
        if (column.folded) {
            return column.hidden.map((ref) => ({
                ref,
                index,
                hidden: true,
                group: column.leafName,
            }));
        }
        return [{ ref: column.ref, index, hidden: false, group: null }];
    });
}

// ---------------------------------------------------------------------------
// The computed columns
// ---------------------------------------------------------------------------

// A student's record as lib/grades.js reads it, with what was typed counted
// at once: each task with the maximum in effect and the score typed (a score
// that isn't valid counts as none). A task deleted in the record doesn't
// count, so the computed columns show what the save will give.
export function buildRecordEntry(entry, recordTasks, edits, savedCells) {
    const grades = Object.fromEntries(TERM_KEYS.map((term) => [term, {}]));
    for (const item of recordTasks) {
        if (item.maxScore === null || item.deleted) continue;
        const text = getCellText(edits, savedCells, cellKey(entry.id, item.ref)).trim();
        const score = text !== "" && validateScore(text, item.maxScore).ok ? Number(text) : null;
        const term = (grades[item.term] ??= {});
        (term[item.criterionKey] ??= []).push({
            id: item.ref,
            maxScore: item.maxScore,
            officialScore: score,
            isCustomTask: false,
        });
    }
    return { id: entry.id, name: entry.name, grades };
}

// The values of one student's computed columns in a term, in `computed`'s order.
export function getComputedValues(recordEntry, rule, term, computed) {
    const settings = getRuleSettings(rule);
    const termGrade = calculateOfficialGrade(recordEntry, term, rule);
    const tasks = Object.values(recordEntry.grades[term] ?? {}).flat();
    return computed.map((column) => {
        if (column.kind === "task") {
            const task = tasks.find((item) => item.id === column.ref);
            return task ? calculateOfficialTaskPercentage(task, rule) : null;
        }
        if (column.kind === "criterion") {
            return calculateOfficialCriterionGrade(recordEntry, term, rule, column.id);
        }
        if (column.kind === "term") return termGrade;
        if (column.kind === "scale") return getGradeScaleValue(settings, termGrade);
        return termGrade === null ? null : getGradeStatus(settings, termGrade).label;
    });
}

// A number as the sheet shows it: 1 decimal, without a trailing zero, or "—".
export function formatSheetNumber(value) {
    if (value === null || value === undefined) return "—";
    return typeof value === "number" ? String(Number(value.toFixed(1))) : String(value);
}

// ---------------------------------------------------------------------------
// The footer rows and the Summary sheet
// ---------------------------------------------------------------------------

// Each course outcome's attainment in a term or for the course ("course"),
// by the criterion it's on: { criterionKey: { label, passed, below, rate,
// attained } }.
export function getOutcomeFooters(entries, rule, outcomes, term, termKeys) {
    const rows = getAttainment(entries, rule, outcomes, term, termKeys);
    return Object.fromEntries(
        (outcomes ?? []).map((outcome, index) => [outcome.criterionKey, rows[index]]),
    );
}

// One student's row of the Summary sheet: each term's grade, the final grade
// (each with its grade-scale value and descriptor) and each outcome's grade
// for the course. gradingPeriods: the class's.
export function getSummaryRow(recordEntry, rule, gradingPeriods, outcomes) {
    const termKeys = getClassTermKeys(gradingPeriods);
    const settings = getRuleSettings(rule);
    const withWords = (grade) => ({
        grade,
        scale: getGradeScaleValue(settings, grade),
        descriptor: grade === null ? null : getGradeStatus(settings, grade).label,
    });
    return {
        terms: Object.fromEntries(
            termKeys.map((term) => [
                term,
                withWords(calculateOfficialGrade(recordEntry, term, rule)),
            ]),
        ),
        final: withWords(calculateOfficialFinalGrade(recordEntry, rule, gradingPeriods)),
        outcomes: (outcomes ?? []).map((outcome) =>
            getOutcomeGrade(recordEntry, rule, outcome.criterionKey, "course", termKeys),
        ),
    };
}

// ---------------------------------------------------------------------------
// Checking and saving
// ---------------------------------------------------------------------------

// A score cell's message, or "" when its text is a valid score or empty
// (spec/grading-rules.md §4, score-entry validation).
export function getCellError(text, maxScore) {
    if (maxScore === null) return "";
    return validateScore(String(text ?? "").trim(), maxScore).ok
        ? ""
        : `Enter a score between 0 and ${maxScore}.`;
}

// A new or changed task's messages, with the API's words: { title, maxScore }.
export function getTaskErrors(recordTask) {
    const errors = {};
    const title = recordTask.title.trim();
    if (!title) errors.title = "Please enter a task name.";
    else if (title.length > 100) errors.title = "Use 100 characters or fewer.";
    if (String(recordTask.description ?? "").trim().length > 255) {
        errors.description = "Use 255 characters or fewer.";
    }
    const max = String(recordTask.maxText ?? "").trim();
    if (!isWhole(max) || Number(max) < 1 || Number(max) > 100000) errors.maxScore = MAX_MESSAGE;
    return errors;
}

const isChangedTask = (item, edits) =>
    !item.deleted &&
    (item.task === null ||
        (item.ref in edits.tasks &&
            (item.title.trim() !== item.task.title ||
                item.description.trim() !== (item.task.description ?? "") ||
                String(item.maxText).trim() !== String(item.task.maxScore))));

// The saved scores that don't fit their task: { key: message }. A Number of
// items typed lower than them can do that.
export function getSavedCellErrors(recordTasks, enrolmentIds, savedCells) {
    const cells = {};
    for (const item of recordTasks) {
        if (item.deleted) continue;
        for (const enrolmentId of enrolmentIds) {
            const key = cellKey(enrolmentId, item.ref);
            const message = getCellError(savedText(savedCells, key), item.maxScore);
            if (message) cells[key] = message;
        }
    }
    return cells;
}

// What the browser refuses before saving: { tasks: { ref: { title, maxScore } },
// repeated: the ones of those that say a name is used (T-JM-199), which show
// as the name is typed, cells: { key: message } }, every sheet's. savedErrors:
// getSavedCellErrors', given while a score is typed so that only the typed
// scores are checked again.
export function getRecordErrors(
    recordTasks,
    enrolmentIds,
    edits,
    savedCells,
    savedErrors = getSavedCellErrors(recordTasks, enrolmentIds, savedCells),
) {
    const repeated = Object.fromEntries(
        Object.entries(getRepeatedTitles(recordTasks)).map(([ref, title]) => [ref, { title }]),
    );
    const tasks = {};
    for (const item of recordTasks) {
        if (!isChangedTask(item, edits)) continue;
        const found = { ...repeated[item.ref], ...getTaskErrors(item) };
        if (Object.keys(found).length) tasks[item.ref] = found;
    }
    const cells = { ...savedErrors };
    const taskOf = new Map(recordTasks.map((item) => [String(item.ref), item]));
    const enrolled = new Set(enrolmentIds.map(String));
    for (const [key, typed] of Object.entries(edits.scores)) {
        const split = key.indexOf(":");
        const item = taskOf.get(key.slice(split + 1));
        if (!item || item.deleted || !enrolled.has(key.slice(0, split))) continue;
        const message = getCellError(typed, item.maxScore);
        if (message) cells[key] = message;
        else delete cells[key];
    }
    return { tasks, repeated, cells };
}

// How many refused cells each term's sheet has: { term: n }.
export function countErrorsByTerm(errors, recordTasks) {
    const termOf = Object.fromEntries(recordTasks.map((item) => [String(item.ref), item.term]));
    const counts = {};
    const add = (ref, n) => {
        const term = termOf[String(ref)];
        if (term) counts[term] = (counts[term] ?? 0) + n;
    };
    Object.entries(errors.tasks).forEach(([ref, found]) => add(ref, Object.keys(found).length));
    Object.keys(errors.cells).forEach((key) => add(key.slice(key.indexOf(":") + 1), 1));
    return counts;
}

// What PUT /api/classes/{id}/record takes: { tasks, deletedTasks, scores,
// reason }, the new and changed tasks (with their details), the deleted ones,
// and the cells whose text differs from the saved score (none of a deleted
// task's).
export function getRecordPayload(recordTasks, edits, savedCells, reason = "") {
    const tasks = recordTasks
        .filter((item) => isChangedTask(item, edits))
        .map((item) => ({
            id: item.task ? item.task.id : null,
            key: item.task ? null : item.ref,
            term: item.term,
            criterionKey: item.criterionKey,
            title: item.title.trim(),
            description: item.description.trim() || null,
            maxScore: Number(String(item.maxText).trim()),
            updatedAt: item.task ? item.task.updatedAt : null,
        }));
    const deleted = recordTasks.filter((item) => item.deleted);
    const deletedRefs = new Set(deleted.map((item) => String(item.ref)));
    const scores = Object.entries(edits.scores).flatMap(([key, typed]) => {
        const text = String(typed).trim();
        if (text === savedText(savedCells, key)) return [];
        const split = key.indexOf(":");
        const ref = key.slice(split + 1);
        if (deletedRefs.has(ref)) return [];
        return [
            {
                taskId: /^\d+$/.test(ref) ? Number(ref) : ref,
                enrolmentId: Number(key.slice(0, split)),
                officialScore: text === "" ? null : text,
                updatedAt: savedCells[key]?.updatedAt ?? null,
            },
        ];
    });
    const why = reason.trim();
    return {
        tasks,
        deletedTasks: deleted.map((item) => ({ id: item.task.id, updatedAt: item.task.updatedAt })),
        scores,
        ...(why ? { reason: why } : {}),
    };
}

// How many unsaved changes the record has: each new, changed or deleted
// task, each changed score, and with attendance each new or deleted session
// and changed mark.
export function countChanges(payload) {
    return (
        payload.tasks.length +
        (payload.deletedTasks?.length ?? 0) +
        payload.scores.length +
        (payload.deletedSessions?.length ?? 0) +
        (payload.sessions?.length ?? 0) +
        (payload.marks?.length ?? 0)
    );
}

// countChanges for each term (T-JM-211), so a grade move's dialog can count its
// own term's: { prelim: 2, midterm: 1 }, a term with none left out. A cell
// belongs to its task's term, a mark to its session's, and a new or deleted task
// or session to its own. A change whose task or session is gone counts under
// "unknown", so the terms still add up to countChanges. recordTasks and
// recordSessions: getRecordTasks' and getRecordSessions' answers.
export function countChangesByTerm(payload, recordTasks, recordSessions) {
    const termOf = (records) => {
        const terms = new Map(records.map((item) => [String(item.ref), item.term]));
        return (ref) => terms.get(String(ref)) ?? "unknown";
    };
    const ofTask = termOf(recordTasks);
    const ofSession = termOf(recordSessions);
    const changed = [
        ...payload.tasks.map((task) => task.term),
        ...(payload.deletedTasks ?? []).map((task) => ofTask(task.id)),
        ...payload.scores.map((score) => ofTask(score.taskId)),
        ...(payload.sessions ?? []).map((session) => session.term),
        ...(payload.deletedSessions ?? []).map((session) => ofSession(session.id)),
        ...(payload.marks ?? []).map((mark) => ofSession(mark.sessionId)),
    ];
    // In one order, so equal counts read the same however they were typed.
    return Object.fromEntries(
        [...TERM_KEYS, "unknown"]
            .map((term) => [term, changed.filter((each) => each === term).length])
            .filter(([, count]) => count > 0),
    );
}

// ---------------------------------------------------------------------------
// Discarding one term's changes (T-JM-211), for a term finalized meanwhile
// ---------------------------------------------------------------------------

// Says whether a task or session, by its ref, is the term's. own: a step's new
// ones; records: getRecordTasks' or getRecordSessions' answer. A step's own
// come first, because the record may no longer have them (added, then undone).
function isOfTerm(term, own, records) {
    const terms = new Map(records.map((item) => [String(item.ref), item.term]));
    (own ?? []).forEach((item) => terms.set(String(item.key), item.term));
    return (ref) => terms.get(String(ref)) === term;
}

const without = (map, isGone) =>
    Object.fromEntries(Object.entries(map ?? {}).filter(([key]) => !isGone(key)));
// The task or session of a cell's key, "enrolmentId:ref".
const refOf = (key) => key.slice(key.indexOf(":") + 1);

// The edits without the term's tasks, scores, sessions and marks. nextKey stays.
export function dropTermEdits(edits, term, recordTasks, recordSessions) {
    const isTask = isOfTerm(term, edits.newTasks, recordTasks);
    const isSession = isOfTerm(term, edits.newSessions, recordSessions);
    return {
        ...edits,
        tasks: without(edits.tasks, isTask),
        newTasks: edits.newTasks.filter((item) => item.term !== term),
        scores: without(edits.scores, (key) => isTask(refOf(key))),
        newSessions: edits.newSessions.filter((item) => item.term !== term),
        marks: without(edits.marks, (key) => isSession(refOf(key))),
        deletedTasks: without(edits.deletedTasks, isTask),
        deletedSessions: without(edits.deletedSessions, isSession),
    };
}

// The record's refused cells without the term's.
export function dropTermErrors(errors, term, recordTasks, recordSessions) {
    const isTask = isOfTerm(term, [], recordTasks);
    const isSession = isOfTerm(term, [], recordSessions);
    return {
        tasks: without(errors.tasks, isTask),
        cells: without(errors.cells, (key) => isTask(refOf(key))),
        sessions: without(errors.sessions, isSession),
        marks: without(errors.marks, (key) => isSession(refOf(key))),
    };
}

function isSame(a, b) {
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => isSame(a[key], b[key]));
}

// Two steps that hold the same changes; the next key alone changes nothing.
const isSameStep = (a, b) => isSame({ ...a, nextKey: 0 }, { ...b, nextKey: 0 });

// The record's history, { past, edits, future }, without the term's changes:
// Undo and Redo never bring them back. A step left equal to its neighbour is
// dropped, so one press always changes something.
export function dropTermHistory(history, term, recordTasks, recordSessions) {
    const drop = (step) => dropTermEdits(step, term, recordTasks, recordSessions);
    const edits = drop(history.edits);
    // Each side is walked away from the edits as they are now.
    const changing = (steps) => {
        let last = edits;
        return steps.filter((step) => {
            if (isSameStep(step, last)) return false;
            last = step;
            return true;
        });
    };
    return {
        past: changing(history.past.map(drop).reverse()).reverse(),
        edits,
        future: changing(history.future.map(drop)),
    };
}

// The API's 422 errors by path, on the record's tasks and cells: { tasks,
// cells, other } (other: messages that belong to no cell).
export function mapRecordErrors(payload, fieldErrors) {
    const tasks = {};
    const cells = {};
    const other = [];
    for (const [path, message] of Object.entries(fieldErrors ?? {})) {
        const task = path.match(/^tasks\.(\d+)\.(\w+)$/);
        const score = path.match(/^scores\.(\d+)\.\w+$/);
        if (task?.[2] === "term") {
            // A new task in a term the class no longer shows: it has no cell.
            other.push(message);
        } else if (task && payload.tasks[Number(task[1])]) {
            const sent = payload.tasks[Number(task[1])];
            const field = ["title", "description"].includes(task[2]) ? task[2] : "maxScore";
            const ref = sent.id ?? sent.key;
            tasks[ref] = { ...tasks[ref], [field]: message };
        } else if (score && payload.scores[Number(score[1])]) {
            const sent = payload.scores[Number(score[1])];
            cells[cellKey(sent.enrolmentId, sent.taskId)] = message;
        } else if (!/^(sessions|marks)\.\d+\./.test(path)) {
            other.push(message);
        }
    }
    return { tasks, cells, other };
}
