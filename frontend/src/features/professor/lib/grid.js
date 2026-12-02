// The official-scores grid (spec/roles/professor.md §5, §11, T-JM-67): one term
// and one criterion, a row per student and a column per task. Pure functions:
// the grid from the roster, a block pasted from a spreadsheet, each cell's
// check, the cells a save sends, and who passed.
import { calculateOfficialFinalGrade, calculateOfficialGrade, toTaskList } from "@/lib/grades";
import { getGradeStatus, getRuleSettings } from "@/lib/ruleSettings";
import { validateScore } from "@/lib/scores";

// The key of one cell: a student's enrolment and a task.
export function cellKey(enrolmentId, taskId) {
    return `${enrolmentId}:${taskId}`;
}

// tasks: the class's tasks (GET /api/classes/{id}). roster: GET
// /api/classes/{id}/students. Returns { tasks, rows }, each row { enrolmentId,
// name, cells: { key: { saved, updatedAt } } }.
export function buildGrid(roster, tasks, term, criterionId) {
    const columns = tasks
        .filter((task) => task.term === term && task.criterionKey === criterionId)
        .sort((a, b) => a.sequenceNumber - b.sequenceNumber || a.id - b.id);
    const rows = roster.map((entry) => {
        const saved = new Map(
            toTaskList(entry.grades?.[term]?.[criterionId]).map((task) => [task.id, task]),
        );
        return {
            enrolmentId: entry.id,
            name: entry.name,
            cells: Object.fromEntries(
                columns.map((task) => {
                    const cell = saved.get(task.id);
                    return [
                        cellKey(entry.id, task.id),
                        {
                            saved: cell?.officialScore ?? null,
                            updatedAt: cell?.scoreUpdatedAt ?? null,
                        },
                    ];
                }),
            ),
        };
    });
    return { tasks: columns, rows };
}

// A block copied from Excel or Google Sheets: rows by line, cells by tab.
export function parsePaste(text) {
    const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
    if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
    return lines.map((line) => line.split("\t").map((cell) => cell.trim()));
}

// The edits after pasting `block` with its top-left cell at (rowIndex,
// columnIndex). What falls outside the grid is left out.
export function applyPaste(edits, grid, rowIndex, columnIndex, block) {
    const next = { ...edits };
    block.forEach((values, rowOffset) => {
        const row = grid.rows[rowIndex + rowOffset];
        if (!row) return;
        values.forEach((value, columnOffset) => {
            const task = grid.tasks[columnIndex + columnOffset];
            if (task) next[cellKey(row.enrolmentId, task.id)] = value;
        });
    });
    return next;
}

// A cell's message, or "" when its text is a valid score or empty
// (spec/grading-rules.md §4, score-entry validation).
export function getCellError(text, maxScore) {
    return validateScore(String(text ?? "").trim(), maxScore).ok
        ? ""
        : `Enter a score between 0 and ${maxScore}.`;
}

// The entries PUT /api/classes/{id}/official-scores takes: the cells whose
// text differs from the saved score, with the updatedAt they were loaded with
// and the professor's reason, if any.
export function getChangedEntries(grid, edits, reason = "") {
    const why = reason.trim();
    return grid.rows.flatMap((row) =>
        grid.tasks.flatMap((task) => {
            const key = cellKey(row.enrolmentId, task.id);
            if (!(key in edits)) return [];
            const text = String(edits[key]).trim();
            const cell = row.cells[key];
            if (text === (cell.saved === null ? "" : String(cell.saved))) return [];
            return [
                {
                    taskId: task.id,
                    enrolmentId: row.enrolmentId,
                    officialScore: text === "" ? null : text,
                    updatedAt: cell.updatedAt,
                    ...(why ? { reason: why } : {}),
                },
            ];
        }),
    );
}

// Who passed a term ("prelim", …) or the final grade ("final"), at the rule's
// passing grade: { passed, failed, rate }, the rate in percent (1 decimal) of
// the students who have a grade, or null when none has.
export function getPassSummary(roster, rule, term) {
    const settings = getRuleSettings(rule);
    let passed = 0;
    let failed = 0;
    for (const entry of roster) {
        const grade =
            term === "final"
                ? calculateOfficialFinalGrade(entry, rule)
                : calculateOfficialGrade(entry, term, rule);
        const status = getGradeStatus(settings, grade).key;
        if (status === "passing") passed += 1;
        else if (status === "below") failed += 1;
    }
    const graded = passed + failed;
    return { passed, failed, rate: graded ? Math.round((passed / graded) * 1000) / 10 : null };
}
