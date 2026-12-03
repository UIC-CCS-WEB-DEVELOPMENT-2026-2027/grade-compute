// A class's Class record tab (spec/roles/professor.md §5, §9, §10, §11,
// T-JM-86, T-JM-87), laid out like the professor's own grading sheets: a sheet
// per grading period (?term=) and a Summary sheet (?term=summary). Tasks are
// added by typing a title and its number of items into a criterion's empty
// column, changed in place, and edited or deleted from their menu. With
// attendance on, each term's sheet also has its sessions: a date typed into
// the empty date column adds one, and each student's mark is typed under it.
// One Save stores every unsaved change on every sheet, all or none; switching
// sheets keeps them. Working faster (T-JM-88): a selected block is copied,
// cleared or filled, by key or from the toolbar; pasting into a name pastes by
// name; undo and redo step through the unsaved changes; "+ add next" and
// "+ Today" add a column in one press; columns collapse and rows sort; and
// closing the tab with unsaved changes asks first. Leaving the class's page
// inside the app asks too (T-JM-95).
import { useEffect, useState } from "react";
import { useBlocker, useSearchParams } from "react-router-dom";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecordSheet } from "@/features/professor/components/RecordSheet";
import { SummarySheet } from "@/features/professor/components/SummarySheet";
import { TaskForm } from "@/features/professor/components/TaskForm";
import { useStoredChoice } from "@/features/professor/hooks/useStoredChoice";
import { useStoredSet } from "@/features/professor/hooks/useStoredSet";
import {
    EMPTY_EDITS,
    addNewTask,
    buildRecordEntry,
    cellKey,
    countChanges,
    countErrorsByTerm,
    dropTaskEdits,
    editScore,
    editTask,
    getCellText,
    getComputedValues,
    getOpeningTerm,
    getOutcomeFooters,
    getRecordErrors,
    getRecordPayload,
    getRecordTasks,
    getSavedCells,
    getSheetColumns,
    getSummaryRow,
    mapRecordErrors,
    parsePaste,
} from "@/features/professor/lib/record";
import { getAttainment } from "@/features/professor/lib/outcomes";
import {
    blockCells,
    fillBlock,
    matchRowsByName,
    nextMeeting,
    nextTaskTitle,
    sortRows,
    toTsv,
} from "@/features/professor/lib/recordShortcuts";
import { getRuleSettings } from "@/lib/ruleSettings";
import {
    addNewSession,
    countAttendanceErrorsByTerm,
    dropSessionEdits,
    editMark,
    editSessionDate,
    formatSessionDate,
    getAttendanceErrors,
    getAttendancePayload,
    getMarkStatus,
    getMarkText,
    getRecordSessions,
    getSavedMarks,
    getStudentAttendance,
    mapAttendanceErrors,
    sessionPlaceholderRef,
} from "@/features/professor/lib/recordAttendance";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { getPassSummary } from "@/lib/passSummary";
import { getClassTerms } from "@/lib/terms";
import {
    deleteSession,
    deleteTask,
    fetchAttendance,
    fetchClassScoreChanges,
    fetchRoster,
    saveRecord,
    updateTask,
} from "@/services/classes";

const ITEMS_ROW_KEY = "compugrade-record-items-row";
const COLLAPSED_KEY = "compugrade-record-collapsed";
const ZERO_NOTE = "This rule already counts empty tasks as 0.";

// Today in Manila, as "2026-12-02".
function manilaToday() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}
const FIX = "Fix the marked cells, then save again. Nothing was saved.";
const CHANGED_ELSEWHERE =
    "Some scores were changed elsewhere. Nothing was saved; check them and save again.";
const CHANGED_CELL = "This was changed since you opened it";
const NO_ERRORS = { tasks: {}, cells: {}, sessions: {}, marks: {} };
const NO_ATTENDANCE_ERRORS = { sessions: {}, marks: {} };

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function formatWhen(iso) {
    return new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(iso));
}

// The class's tasks (or sessions) with the ones a save answered, until they're read again.
function mergeById(records, answered) {
    const byId = new Map(records.map((record) => [record.id, record]));
    answered.forEach((record) => byId.set(record.id, { ...byId.get(record.id), ...record }));
    return [...byId.values()];
}

const marksFrom = (marks) =>
    Object.fromEntries(
        marks.map((mark) => [cellKey(mark.enrolmentId, mark.sessionId), mark.status]),
    );

const cellsFrom = (scores) =>
    Object.fromEntries(
        scores.map((cell) => [
            cellKey(cell.enrolmentId, cell.taskId),
            { saved: cell.officialScore, updatedAt: cell.updatedAt },
        ]),
    );

// schoolClass: the class, with its rule, tasks and course outcomes.
export function ClassRecord({ schoolClass }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const terms = getClassTerms(schoolClass.gradingPeriods);
    const termKeys = terms.map((term) => term.key);
    const termParam = searchParams.get("term");
    const sheet =
        termParam === "summary"
            ? "summary"
            : termKeys.includes(termParam)
              ? termParam
              : getOpeningTerm(terms, schoolClass.tasks);
    const rosterRead = useApiData(["roster", schoolClass.id], (signal) =>
        fetchRoster(schoolClass.id, { signal }),
    );
    const changesRead = useApiData(["score-changes", schoolClass.id], (signal) =>
        fetchClassScoreChanges(schoolClass.id, { signal }),
    );
    const settings = schoolClass.attendance;
    const attendanceRead = useApiData(settings ? ["attendance", schoolClass.id] : null, (signal) =>
        fetchAttendance(schoolClass.id, { signal }),
    );
    const [edits, setEdits] = useState(EMPTY_EDITS);
    const [reason, setReason] = useState("");
    // What the last save (or 409) answered, kept until the class and roster are read again.
    const [answered, setAnswered] = useState({
        tasksOf: null,
        rosterOf: null,
        attendanceOf: null,
        tasks: [],
        cells: {},
        sessions: [],
        marks: {},
    });
    const [apiErrors, setApiErrors] = useState(NO_ERRORS);
    const [attempted, setAttempted] = useState(false);
    const [status, setStatus] = useState("");
    const [discarding, setDiscarding] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [deletingSession, setDeletingSession] = useState(null);
    const [historyFor, setHistoryFor] = useState(null);
    const [itemsRow, setItemsRow] = useStoredChoice(ITEMS_ROW_KEY, ["above", "below"]);
    const [collapsed, toggleCollapsed] = useStoredSet(COLLAPSED_KEY);
    // Undo and redo (T-JM-88): the edits before each change, and those undone.
    const [past, setPast] = useState([]);
    const [future, setFuture] = useState([]);
    const [selection, setSelection] = useState(null);
    const [extendNext, setExtendNext] = useState(false);
    const [sort, setSort] = useState({ by: "name", descending: false });
    const [announcement, setAnnouncement] = useState("");
    // Closing or reloading the tab with unsaved changes asks first (the browser's question).
    const dirty =
        Object.keys(edits.tasks).length +
            edits.newTasks.length +
            Object.keys(edits.scores).length +
            edits.newSessions.length +
            Object.keys(edits.marks).length >
        0;
    useEffect(() => {
        if (!dirty) return undefined;
        const warn = (event) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);
    // Leaving the class's page inside the app with unsaved changes asks first
    // (T-JM-95); a new ?tab= or ?term= on the same page doesn't. The count is
    // the Save button's, set below once the record has loaded.
    const unsaved = { count: 0 };
    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) =>
            unsaved.count > 0 && currentLocation.pathname !== nextLocation.pathname,
    );
    const save = useApiAction((payload) => saveRecord(schoolClass.id, payload));
    const update = useApiAction((fields) => updateTask(editing.id, fields, editing.updatedAt));
    const remove = useApiAction((task) => deleteTask(task.id));
    const removeSession = useApiAction((session) => deleteSession(session.id));

    const roster = rosterRead.data;
    const sessions = attendanceRead.data;
    if ((rosterRead.error && !roster) || (settings && attendanceRead.error && !sessions)) {
        return (
            <LoadError
                what="The class record"
                error={rosterRead.error ?? attendanceRead.error}
                onRetry={() => {
                    rosterRead.reload();
                    if (settings) attendanceRead.reload();
                }}
            />
        );
    }
    if (!roster || (settings && !sessions)) {
        return (
            <div className="flex flex-col gap-4" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the class record…
                </span>
                <ServerStartingNotice show={rosterRead.isSlow || attendanceRead.isSlow} />
                <Skeleton className="h-64 w-full" />
            </div>
        );
    }

    const rule = schoolClass.rule;
    const outcomes = schoolClass.courseOutcomes ?? [];
    const classTasks =
        answered.tasksOf === schoolClass.tasks
            ? mergeById(schoolClass.tasks, answered.tasks)
            : schoolClass.tasks;
    const savedCells = {
        ...getSavedCells(roster),
        ...(answered.rosterOf === roster ? answered.cells : {}),
    };
    const recordTasks = getRecordTasks(classTasks, edits);
    const enrolmentIds = roster.map((entry) => entry.id);
    const browserErrors = getRecordErrors(recordTasks, enrolmentIds, edits, savedCells);
    const errors = {
        tasks: Object.fromEntries(
            [
                ...new Set([
                    ...Object.keys(attempted ? browserErrors.tasks : {}),
                    ...Object.keys(apiErrors.tasks),
                ]),
            ].map((ref) => [
                ref,
                { ...(attempted ? browserErrors.tasks[ref] : {}), ...apiErrors.tasks[ref] },
            ]),
        ),
        cells: { ...browserErrors.cells, ...apiErrors.cells },
    };
    // Attendance (T-JM-87): the sessions and marks, saved and typed.
    const fromAnswer = answered.attendanceOf === sessions;
    const savedSessions = settings ? mergeById(sessions, fromAnswer ? answered.sessions : []) : [];
    const savedMarks = { ...getSavedMarks(savedSessions), ...(fromAnswer ? answered.marks : {}) };
    const recordSessions = settings ? getRecordSessions(savedSessions, edits) : [];
    const browserAttendance = settings
        ? getAttendanceErrors(recordSessions, edits, settings)
        : NO_ATTENDANCE_ERRORS;
    errors.sessions = {
        ...(attempted ? browserAttendance.sessions : {}),
        ...apiErrors.sessions,
    };
    errors.marks = { ...browserAttendance.marks, ...apiErrors.marks };
    const errorCounts = countErrorsByTerm(errors, recordTasks);
    Object.entries(countAttendanceErrorsByTerm(errors, recordSessions)).forEach(([term, n]) => {
        errorCounts[term] = (errorCounts[term] ?? 0) + n;
    });
    const payload = {
        ...getRecordPayload(recordTasks, edits, savedCells, reason),
        ...(settings ? getAttendancePayload(recordSessions, edits, savedMarks, settings) : {}),
    };
    const changeCount = countChanges(payload);
    unsaved.count = changeCount;
    const entries = roster.map((entry) => buildRecordEntry(entry, recordTasks, edits, savedCells));
    const changesFor = (key) =>
        (changesRead.data ?? []).filter(
            (change) => cellKey(change.enrolmentId, change.taskId) === key,
        );

    // Clears the save's message and an edited cell's API error: { tasks: ref,
    // cells: key, sessions: ref, marks: key }.
    function commit(next) {
        setPast((current) => [...current, edits].slice(-200));
        setFuture([]);
        setEdits(next);
    }

    function forgetHistory() {
        setPast([]);
        setFuture([]);
    }

    function undo() {
        if (!past.length) return;
        setFuture((current) => [edits, ...current]);
        setEdits(past.at(-1));
        setPast((current) => current.slice(0, -1));
        setAnnouncement("Undone.");
    }

    function redo() {
        if (!future.length) return;
        setPast((current) => [...current, edits]);
        setEdits(future[0]);
        setFuture((current) => current.slice(1));
        setAnnouncement("Redone.");
    }

    function clearMessages(which) {
        setStatus("");
        setApiErrors((current) => {
            const next = { ...current };
            Object.entries(which).forEach(([group, id]) => {
                next[group] = { ...current[group] };
                delete next[group][id];
            });
            return next;
        });
    }

    // A title or number of items; in a criterion's empty column it makes a new task.
    function changeTask(column, field, value) {
        let next = edits;
        let ref = column.ref;
        if (column.placeholder) {
            if (!value.trim()) return;
            ({ edits: next, key: ref } = addNewTask(edits, sheet, column.leafId));
        }
        commit(editTask(next, ref, field, value));
        clearMessages({ tasks: ref });
    }

    function changeScore(enrolmentId, column, value) {
        let next = edits;
        let ref = column.ref;
        if (column.placeholder) {
            if (!value.trim()) return;
            ({ edits: next, key: ref } = addNewTask(edits, sheet, column.leafId));
        }
        const key = cellKey(enrolmentId, ref);
        commit(editScore(next, key, value));
        clearMessages({ cells: key });
    }

    // A date; in a term's empty date column it makes a new session there.
    function changeSessionDate(column, value) {
        if (column.placeholder) {
            if (value) addSessionOn(value);
            return;
        }
        commit(editSessionDate(edits, column.ref, value));
        clearMessages({ sessions: column.ref });
    }

    function changeMark(enrolmentId, column, value) {
        let next = edits;
        let ref = column.ref;
        if (column.placeholder) {
            if (!value.trim()) return;
            ({ edits: next, key: ref } = addNewSession(edits, sheet));
        }
        const key = cellKey(enrolmentId, ref);
        commit(editMark(next, key, value));
        clearMessages({ marks: key });
    }

    // A new session on a date, with every student present (spec §11).
    function addSessionOn(date) {
        let { edits: next, key } = addNewSession(edits, sheet);
        next = editSessionDate(next, key, date);
        roster.forEach((entry) => {
            next = editMark(next, cellKey(entry.id, key), "P");
        });
        commit(next);
        setStatus("");
    }

    function discard() {
        setEdits(EMPTY_EDITS);
        forgetHistory();
        setApiErrors(NO_ERRORS);
        setAttempted(false);
        setReason("");
        setStatus("");
        setDiscarding(false);
    }

    async function handleSave() {
        setStatus("");
        setAttempted(true);
        if (
            [
                browserErrors.tasks,
                browserErrors.cells,
                browserAttendance.sessions,
                browserAttendance.marks,
            ].some((found) => Object.keys(found).length)
        ) {
            setStatus(FIX);
            return;
        }
        const result = await save.run(payload);
        if (result.ok) {
            setAnswered({
                tasksOf: schoolClass.tasks,
                rosterOf: roster,
                attendanceOf: sessions,
                tasks: result.data.tasks,
                cells: cellsFrom(result.data.scores),
                sessions: result.data.sessions ?? [],
                marks: marksFrom(result.data.marks ?? []),
            });
            setEdits(EMPTY_EDITS);
            forgetHistory();
            setApiErrors(NO_ERRORS);
            setAttempted(false);
            setReason("");
            setStatus("Saved.");
            return;
        }
        if (!result.error) return;
        if (result.error.status === 409 && result.error.current) {
            const newerTasks = result.error.current.tasks ?? [];
            const newerCells = cellsFrom(result.error.current.scores ?? []);
            const same = answered.tasksOf === schoolClass.tasks && answered.rosterOf === roster;
            setAnswered({
                ...answered,
                tasksOf: schoolClass.tasks,
                rosterOf: roster,
                tasks: [...(same ? answered.tasks : []), ...newerTasks],
                cells: { ...(same ? answered.cells : {}), ...newerCells },
            });
            setEdits((current) => {
                let next = current;
                newerTasks.forEach((task) => {
                    next = dropTaskEdits(next, task.id, { fieldsOnly: true });
                });
                const scores = { ...next.scores };
                Object.keys(newerCells).forEach((key) => delete scores[key]);
                return { ...next, scores };
            });
            setApiErrors({
                ...NO_ERRORS,
                tasks: Object.fromEntries(
                    newerTasks.map((task) => [task.id, { title: CHANGED_CELL }]),
                ),
                cells: Object.fromEntries(
                    Object.keys(newerCells).map((key) => [key, CHANGED_CELL]),
                ),
            });
            setStatus(CHANGED_ELSEWHERE);
            return;
        }
        const mapped = mapRecordErrors(payload, result.error.fieldErrors);
        const mappedAttendance = mapAttendanceErrors(payload, result.error.fieldErrors);
        const found = { tasks: mapped.tasks, cells: mapped.cells, ...mappedAttendance };
        setApiErrors(found);
        setStatus(
            Object.values(found).some((group) => Object.keys(group).length)
                ? FIX
                : (mapped.other[0] ?? result.error.message),
        );
    }

    const settingsOfRule = getRuleSettings(rule);
    const meeting = settings
        ? nextMeeting(recordSessions.map((item) => item.heldOn).filter(Boolean), manilaToday())
        : null;

    // A term's sheet: its columns, its rows in the order shown, and each
    // student cell's kind (a score or a mark) by data-row and data-column.
    const buildSheet = (term) => {
        const columns = getSheetColumns(rule, recordTasks, term, collapsed);
        const termSessions = recordSessions.filter((item) => item.term === term);
        const sessionColumns = settings
            ? [
                  ...termSessions,
                  {
                      ref: sessionPlaceholderRef(term),
                      heldOn: "",
                      session: null,
                      placeholder: true,
                  },
              ]
            : [];
        const termIndex = columns.computed.findIndex((column) => column.kind === "term");
        const rows = sortRows(
            roster.map((entry, index) => {
                const values = getComputedValues(entries[index], rule, term, columns.computed);
                const summary = settings
                    ? getStudentAttendance(entry.id, termSessions, edits, savedMarks, settings)
                    : null;
                return {
                    entry,
                    values,
                    attendance: summary,
                    name: entry.name,
                    grade: values[termIndex],
                    absences: summary?.absences ?? null,
                };
            }),
            sort,
        );
        const cellAt = (row, column) => {
            const shown = rows[row - 2];
            if (!shown) return null;
            if (column < columns.raw.length) {
                const raw = columns.raw[column];
                if (!raw || raw.placeholder || raw.folded) return null;
                return { kind: "score", key: cellKey(shown.entry.id, raw.ref) };
            }
            const session = sessionColumns[column - columns.raw.length];
            if (!session || session.placeholder) return null;
            return { kind: "mark", key: cellKey(shown.entry.id, session.ref) };
        };
        const read = (row, column) => {
            const cell = cellAt(row, column);
            if (!cell) return "";
            return cell.kind === "score"
                ? getCellText(edits, savedCells, cell.key)
                : getMarkText(edits, savedMarks, cell.key, settings);
        };
        return { columns, termSessions, sessionColumns, rows, cellAt, read };
    };
    const active = sheet === "summary" ? null : buildSheet(sheet);

    // Typed into many cells at once: [{ row, column, value }]; cells that
    // aren't a student's score or mark are left out.
    function writeCells(changes) {
        if (!active) return;
        let next = edits;
        for (const { row, column, value } of changes) {
            const cell = active.cellAt(row, column);
            if (!cell) continue;
            next =
                cell.kind === "score"
                    ? editScore(next, cell.key, value)
                    : editMark(next, cell.key, value);
        }
        commit(next);
        setStatus("");
    }

    function handlePaste(event, row, column) {
        const text = event.clipboardData?.getData("text/plain") ?? "";
        if (!/[\t\n]/.test(text.trim())) return;
        event.preventDefault();
        writeCells(
            parsePaste(text).flatMap((values, down) =>
                values.map((value, across) => ({
                    row: row + down,
                    column: column + across,
                    value,
                })),
            ),
        );
    }

    // A block whose first column holds names, pasted into the name column,
    // goes to the student each name matches (spec §11).
    function pasteByName(event) {
        if (!active) return;
        event.preventDefault();
        const text = event.clipboardData?.getData("text/plain") ?? "";
        const { matched, unmatched } = matchRowsByName(parsePaste(text), roster);
        writeCells(
            matched.flatMap(({ id, values }) => {
                const row = active.rows.findIndex((item) => item.entry.id === id) + 2;
                return values.map((value, column) => ({ row, column, value }));
            }),
        );
        if (unmatched.length) {
            setStatus(`Not pasted, no single student matches: ${unmatched.join(", ")}.`);
        }
    }

    const cellCount = selection ? blockCells(selection).flat().length : 0;

    function selectCell(next) {
        // "Select to here" on the toolbar: the next cell chosen ends the block.
        if (
            extendNext &&
            selection &&
            next.anchor.row === next.focus.row &&
            next.anchor.column === next.focus.column
        ) {
            setSelection({ anchor: selection.anchor, focus: next.focus });
            setExtendNext(false);
            return;
        }
        setSelection(next);
    }

    function handleCopy(event) {
        if (!active || !selection) return;
        const target = event.target;
        if (cellCount === 1 && target.selectionStart !== target.selectionEnd) return;
        event.preventDefault();
        event.clipboardData.setData("text/plain", toTsv(selection, active.read));
        setAnnouncement(`Copied ${plural(cellCount, "cell")}.`);
    }

    async function copyButton() {
        if (!active || !selection) return;
        try {
            await navigator.clipboard.writeText(toTsv(selection, active.read));
            setAnnouncement(`Copied ${plural(cellCount, "cell")}.`);
        } catch {
            setAnnouncement("This browser didn't let CompUGrade copy. Use Ctrl+C instead.");
        }
    }

    function clearSelection() {
        if (!selection) return;
        writeCells(
            blockCells(selection)
                .flat()
                .map(([row, column]) => ({ row, column, value: "" })),
        );
        setAnnouncement(`Cleared ${plural(cellCount, "cell")}.`);
    }

    function fill(direction) {
        if (!active || !selection) return;
        writeCells(fillBlock(selection, direction, active.read));
        setAnnouncement(direction === "down" ? "Filled down." : "Filled right.");
    }

    // "Fill empty cells with 0", from a task's menu: as unsaved changes.
    function fillZero(column) {
        let next = edits;
        roster.forEach((entry) => {
            const key = cellKey(entry.id, column.ref);
            if (!getCellText(edits, savedCells, key).trim()) next = editScore(next, key, "0");
        });
        commit(next);
        setStatus("");
    }

    // "+ add next": the group's next task, with its last number of items.
    const groupTasks = (column) =>
        recordTasks.filter((item) => item.term === sheet && item.criterionKey === column.leafId);
    const addNextLabel = (column) =>
        nextTaskTitle(
            groupTasks(column).map((item) => item.title),
            column.leafName,
        );

    function addNext(column) {
        const last = groupTasks(column).at(-1);
        let { edits: next, key } = addNewTask(edits, sheet, column.leafId);
        next = editTask(next, key, "title", addNextLabel(column));
        if (last?.maxText) next = editTask(next, key, "maxScore", String(last.maxText));
        commit(next);
        setStatus("");
    }

    function changeSort(by) {
        setSort((current) =>
            current.by === by ? { by, descending: !current.descending } : { by, descending: false },
        );
    }

    // Ctrl+Z and Ctrl+Y step through the record's changes, except in a field
    // outside the sheet (the reason, the task form), which undoes its own typing.
    function handleShortcutKeys(event) {
        if (!(event.ctrlKey || event.metaKey)) return;
        const field = event.target.closest?.("input, textarea, select, [contenteditable]");
        if (field && !field.dataset.row) return;
        const key = event.key.toLowerCase();
        if (key === "z" && !event.shiftKey) {
            event.preventDefault();
            undo();
        } else if (key === "y" || (key === "z" && event.shiftKey)) {
            event.preventDefault();
            redo();
        }
    }

    const termSheet = (term) => {
        const built = term === sheet && active ? active : buildSheet(term);
        const { columns, sessionColumns, rows } = built;
        return (
            <RecordSheet
                termLabel={terms.find((item) => item.key === term).label}
                columns={columns}
                rows={rows}
                cellText={(enrolmentId, column) =>
                    column.placeholder
                        ? ""
                        : getCellText(edits, savedCells, cellKey(enrolmentId, column.ref))
                }
                cellErrors={errors.cells}
                taskErrors={errors.tasks}
                footers={{
                    pass: getPassSummary(entries, rule, term),
                    outcomes: getOutcomeFooters(entries, rule, outcomes, term, termKeys),
                }}
                itemsBelow={itemsRow === "below"}
                passingGrade={settingsOfRule.passingGrade}
                changesFor={changesFor}
                selection={selection}
                sort={sort}
                zeroNote={settingsOfRule.emptyTasks === "zero" ? ZERO_NOTE : null}
                addNextLabel={addNextLabel}
                onSelect={selectCell}
                onSort={changeSort}
                onToggleCollapse={toggleCollapsed}
                onTaskChange={changeTask}
                onScoreChange={changeScore}
                onPaste={handlePaste}
                onPasteByName={pasteByName}
                onCopy={handleCopy}
                onClear={clearSelection}
                onFill={fill}
                onAddNext={addNext}
                onFillZero={fillZero}
                onEditTask={setEditing}
                onDeleteTask={setDeleting}
                onShowChanges={(key, column, entry) =>
                    setHistoryFor({ key, title: column.recordTask.title, name: entry.name })
                }
                attendance={
                    settings && {
                        columns: sessionColumns,
                        markText: (enrolmentId, column) =>
                            column.placeholder
                                ? ""
                                : getMarkText(
                                      edits,
                                      savedMarks,
                                      cellKey(enrolmentId, column.ref),
                                      settings,
                                  ),
                        isPresent: (enrolmentId, column) =>
                            !column.placeholder &&
                            getMarkStatus(
                                edits,
                                savedMarks,
                                cellKey(enrolmentId, column.ref),
                                settings,
                            ) === "present",
                        markErrors: errors.marks,
                        sessionErrors: errors.sessions,
                        meetingLabel: `+ ${meeting.kind === "today" ? "Today" : "Next meeting"} (${formatSessionDate(meeting.date)})`,
                        onDateChange: changeSessionDate,
                        onMarkChange: changeMark,
                        onDeleteSession: setDeletingSession,
                        onAddMeeting: () => addSessionOn(meeting.date),
                    }
                }
            />
        );
    };

    return (
        <div className="flex flex-col gap-5" onKeyDown={handleShortcutKeys}>
            <div className="flex flex-wrap items-center gap-3">
                <Button
                    type="button"
                    onClick={handleSave}
                    disabled={changeCount === 0 || save.pending}
                >
                    {save.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {save.pending ? "Saving…" : `Save ${plural(changeCount, "change")}`}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDiscarding(true)}
                    disabled={changeCount === 0 || save.pending}
                >
                    Discard changes
                </Button>
                <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                    {status}
                </p>
            </div>
            <ServerStartingNotice show={save.isSlow} className="m-0" />
            <Field className="max-w-xl">
                <FieldLabel htmlFor={`reason-${schoolClass.id}`}>
                    Reason for changing saved scores (optional)
                </FieldLabel>
                <Input
                    id={`reason-${schoolClass.id}`}
                    maxLength={200}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                />
                <FieldDescription>
                    Your students see it with each change to a score they already had.
                </FieldDescription>
            </Field>

            {sheet !== "summary" && (
                <div className="flex flex-col gap-2">
                    <div
                        role="toolbar"
                        aria-label="Working with cells"
                        className="flex flex-wrap items-center gap-2"
                    >
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={undo}
                            disabled={!past.length}
                        >
                            Undo
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={redo}
                            disabled={!future.length}
                        >
                            Redo
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-pressed={extendNext}
                            disabled={!selection}
                            onClick={() => setExtendNext((current) => !current)}
                        >
                            Select to here
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={copyButton}
                            disabled={!selection}
                        >
                            Copy
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={clearSelection}
                            disabled={!selection}
                        >
                            Clear
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => fill("down")}
                            disabled={cellCount < 2}
                        >
                            Fill down
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => fill("right")}
                            disabled={cellCount < 2}
                        >
                            Fill right
                        </Button>
                    </div>
                    <p className="m-0 type-small text-muted-foreground">
                        Shift with the arrow keys, or dragging, selects a block (or choose a cell,
                        then Select to here and the last cell). Ctrl+C copies it, Delete clears it,
                        Ctrl+D fills it down and Ctrl+R right; Ctrl+Z undoes and Ctrl+Y redoes.
                        Paste a block whose first column holds names into a student's name to paste
                        by name.
                    </p>
                    <p aria-live="polite" className="sr-only">
                        {cellCount > 1 ? `${plural(cellCount, "cell")} selected. ` : ""}
                        {announcement}
                    </p>
                </div>
            )}

            <Tabs
                value={sheet}
                onValueChange={(value) =>
                    setSearchParams({ tab: "scores", term: value }, { replace: true })
                }
                className="gap-4"
            >
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <TabsList
                        variant="line"
                        aria-label="Sheets"
                        className="h-auto flex-wrap group-data-horizontal/tabs:h-auto"
                    >
                        {[...terms, { key: "summary", label: "Summary" }].map((item) => (
                            <TabsTrigger key={item.key} value={item.key} className="tap:min-h-11">
                                {item.label}
                                {errorCounts[item.key] > 0 && (
                                    <Badge variant="destructive">
                                        {errorCounts[item.key]}
                                        <span className="sr-only"> cells to fix</span>
                                    </Badge>
                                )}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                    {sheet !== "summary" && (
                        <Field className="w-auto">
                            <FieldLabel htmlFor={`items-row-${schoolClass.id}`}>
                                Number of items
                            </FieldLabel>
                            <NativeSelect
                                id={`items-row-${schoolClass.id}`}
                                value={itemsRow}
                                onChange={(event) => setItemsRow(event.target.value)}
                            >
                                <NativeSelectOption value="above">
                                    Above the task names
                                </NativeSelectOption>
                                <NativeSelectOption value="below">
                                    Below the task names
                                </NativeSelectOption>
                            </NativeSelect>
                        </Field>
                    )}
                </div>
                {terms.map((term) => (
                    <TabsContent key={term.key} value={term.key}>
                        {termSheet(term.key)}
                    </TabsContent>
                ))}
                <TabsContent value="summary">
                    <SummarySheet
                        withAttendance={Boolean(settings)}
                        rule={rule}
                        terms={terms}
                        outcomes={outcomes}
                        rows={roster.map((entry, index) => ({
                            entry,
                            summary: getSummaryRow(entries[index], rule, termKeys, outcomes),
                            attendance: settings
                                ? getStudentAttendance(
                                      entry.id,
                                      recordSessions,
                                      edits,
                                      savedMarks,
                                      settings,
                                  )
                                : null,
                        }))}
                        footers={{
                            pass: Object.fromEntries(
                                [...termKeys, "final"].map((key) => [
                                    key,
                                    getPassSummary(entries, rule, key),
                                ]),
                            ),
                            outcomes: getAttainment(entries, rule, outcomes, "course", termKeys),
                        }}
                    />
                </TabsContent>
            </Tabs>
            {outcomes.length === 0 && (
                <p className="m-0 type-small text-muted-foreground">
                    No course outcomes yet. Mark criteria as course outcomes in Class settings.
                </p>
            )}

            <AlertDialog
                open={blocker.state === "blocked"}
                onOpenChange={(open) => !open && blocker.reset?.()}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Your {plural(changeCount, "unsaved change")} in this class record will
                            be lost.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Stay</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() => blocker.proceed?.()}
                        >
                            Leave
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={discarding} onOpenChange={(open) => !open && setDiscarding(false)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Discard {plural(changeCount, "unsaved change")}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Every cell goes back to what was saved.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep them</AlertDialogCancel>
                        <AlertDialogAction variant="destructive" onClick={discard}>
                            Discard changes
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <Dialog
                open={editing !== null}
                onOpenChange={(open) => !open && !update.pending && setEditing(null)}
            >
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Edit {editing?.title}</DialogTitle>
                    </DialogHeader>
                    {editing && (
                        <TaskForm
                            key={editing.id}
                            initial={editing}
                            pending={update.pending}
                            isSlow={update.isSlow}
                            submitLabel="Save task"
                            busyLabel="Saving…"
                            onCancel={() => setEditing(null)}
                            onSave={async (fields) => {
                                const result = await update.run(fields);
                                if (result.ok) {
                                    setEdits((current) =>
                                        dropTaskEdits(current, editing.id, { fieldsOnly: true }),
                                    );
                                    forgetHistory();
                                    setEditing(null);
                                }
                                return result;
                            }}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <AlertDialog
                open={deleting !== null}
                onOpenChange={(open) => {
                    if (open || remove.pending) return;
                    setDeleting(null);
                    remove.clearError();
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete {deleting?.title}?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Its{" "}
                            {deleting
                                ? Object.entries(savedCells).filter(
                                      ([key, cell]) =>
                                          key.endsWith(`:${deleting.id}`) && cell.saved !== null,
                                  ).length
                                : 0}{" "}
                            official scores in {schoolClass.subjectCode}{" "}
                            {schoolClass.programSection} will be deleted too.
                        </AlertDialogDescription>
                        {remove.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {remove.error.message}
                            </p>
                        )}
                        <ServerStartingNotice show={remove.isSlow} className="m-0" />
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={remove.pending}>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={remove.pending}
                            onClick={async () => {
                                const result = await remove.run(deleting);
                                if (!result.ok) return;
                                setEdits((current) => dropTaskEdits(current, deleting.id));
                                forgetHistory();
                                setDeleting(null);
                            }}
                        >
                            {remove.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {remove.pending ? "Deleting…" : "Delete task"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog
                open={deletingSession !== null}
                onOpenChange={(open) => {
                    if (open || removeSession.pending) return;
                    setDeletingSession(null);
                    removeSession.clearError();
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Delete the session on{" "}
                            {deletingSession ? formatSessionDate(deletingSession.heldOn) : ""}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>Its marks are deleted too.</AlertDialogDescription>
                        {removeSession.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {removeSession.error.message}
                            </p>
                        )}
                        <ServerStartingNotice show={removeSession.isSlow} className="m-0" />
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={removeSession.pending}>
                            Keep it
                        </AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={removeSession.pending}
                            onClick={async () => {
                                const result = await removeSession.run(deletingSession);
                                if (!result.ok) return;
                                setEdits((current) =>
                                    dropSessionEdits(current, deletingSession.id),
                                );
                                forgetHistory();
                                setDeletingSession(null);
                            }}
                        >
                            {removeSession.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            Delete session
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <Dialog
                open={historyFor !== null}
                onOpenChange={(open) => !open && setHistoryFor(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            Changes to {historyFor?.title} for {historyFor?.name}
                        </DialogTitle>
                        <DialogDescription>Newest first.</DialogDescription>
                    </DialogHeader>
                    <ul className="m-0 flex flex-col gap-3 pl-5 type-body">
                        {historyFor &&
                            changesFor(historyFor.key).map((change) => (
                                <li key={change.id}>
                                    {change.oldScore} → {change.newScore ?? "no score"}, by{" "}
                                    {change.changedBy ?? "a former account"} on{" "}
                                    {formatWhen(change.changedAt)}
                                    {change.reason ? `: ${change.reason}` : ""}
                                </li>
                            ))}
                    </ul>
                </DialogContent>
            </Dialog>
        </div>
    );
}
