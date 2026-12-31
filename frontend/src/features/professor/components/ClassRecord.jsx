// A class's Class record tab (spec/roles/professor.md §5, §9, §10, §11,
// T-JM-86, T-JM-87, T-JM-96), laid out like the professor's own grading
// sheets: a sheet per grading period (?term=) and a Summary sheet
// (?term=summary), worked like a spreadsheet. From the top: the toolbar, the
// cell bar (where the chosen cell is, and its value), the sheet, and the
// status bar with the sheet tabs, the messages and the selection's Count, Sum
// and Average. A cell is chosen first and edited second (RecordGrid); the
// selection is kept per sheet by student and column; sorting happens once.
// Tasks and sessions are added with their + columns, and changed, edited and
// deleted in place, all as unsaved changes that one Save stores, all or none,
// with undo and redo through every one of them. Leaving the class's page with
// unsaved changes asks first (T-JM-95), and so does closing the tab. A
// finalized class's record is read-only (§15, T-JM-120): moving, selecting,
// sorting and copying work, and nothing can be typed, added or saved.
import { useEffect, useRef, useState } from "react";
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
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuGroup,
    ContextMenuItem,
    ContextMenuLabel,
    ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecordCellBar } from "@/features/professor/components/RecordCellBar";
import { RecordGrid } from "@/features/professor/components/RecordGrid";
import { RecordStatusBar } from "@/features/professor/components/RecordStatusBar";
import { RecordToolbar } from "@/features/professor/components/RecordToolbar";
import { SummarySheet } from "@/features/professor/components/SummarySheet";
import { TaskForm } from "@/features/professor/components/TaskForm";
import { useStoredChoice } from "@/features/professor/hooks/useStoredChoice";
import { useStoredSet } from "@/features/professor/hooks/useStoredSet";
import { CLOSED_MESSAGE } from "@/features/professor/lib/gradeStatus";
import {
    EMPTY_EDITS,
    addNewTask,
    buildRecordEntry,
    cellKey,
    countChanges,
    countErrorsByTerm,
    deleteTask,
    dropTaskEdits,
    editScore,
    editTask,
    formatSheetNumber,
    getCellText,
    getComputedValues,
    getDataColumns,
    getOpeningTerm,
    getOutcomeFooters,
    getRecordErrors,
    getRecordPayload,
    getRecordTasks,
    getSavedCells,
    getSheetColumns,
    getSummaryRow,
    mapRecordErrors,
    formatCopy,
    parsePaste,
    restoreTask,
} from "@/features/professor/lib/record";
import { getAttainment } from "@/features/professor/lib/outcomes";
import {
    afterSort,
    allSelection,
    blockOf,
    cellKind,
    columnSelection,
    enterFrom,
    fillTargets,
    getGridLayout,
    isEditable,
    keepSelection,
    rowSelection,
    selectionTargets,
} from "@/features/professor/lib/recordGrid";
import {
    applyOrder,
    matchRowsByName,
    nextMeeting,
    pasteMessage,
    placeBlock,
    selectionStats,
    sortOrder,
    sortRows,
} from "@/features/professor/lib/recordShortcuts";
import { nextTaskTitle } from "@/features/professor/lib/taskNames";
import { formatWhen } from "@/lib/format";
import { countQuestions, questionsAbout } from "@/lib/questions";
import { getRuleSettings } from "@/lib/ruleSettings";
import { getCriterionColors, getRuleLeaves, ruleToTree } from "@/lib/rules";
import {
    addNewSession,
    countAttendanceErrorsByTerm,
    deleteSession,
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
    restoreSession,
} from "@/features/professor/lib/recordAttendance";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { getPassSummary } from "@/lib/passSummary";
import { getClassTerms } from "@/lib/terms";
import { cn } from "@/lib/utils";
import {
    fetchAttendance,
    fetchClassScoreChanges,
    fetchRoster,
    saveRecord,
} from "@/services/classes";

const ITEMS_ROW_KEY = "compugrade-record-items-row";
const COLLAPSED_KEY = "compugrade-record-collapsed";
const ZERO_NOTE = "This rule already counts empty tasks as 0.";
const READ_ONLY = "This column is worked out from the scores.";
const NO_OUTCOMES_CLOSED = "No course outcomes.";
const NO_OUTCOMES = "No course outcomes yet. Mark criteria as course outcomes in Class settings.";
// The header rows' height, so a cell scrolled to stays out from under them:
// the group rows and the two task rows, 32px each (44px on touch screens).
const SCROLL_PAD = {
    1: "scroll-pt-24 tap:scroll-pt-33",
    2: "scroll-pt-32 tap:scroll-pt-44",
    3: "scroll-pt-40 tap:scroll-pt-55",
};
const sameCell = (a, b) => Boolean(a && b) && a.row === b.row && a.column === b.column;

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

// The class's tasks (or sessions) with the ones a save answered, and without
// the ones it deleted, until they're read again.
function mergeById(records, answered, deleted = []) {
    const byId = new Map(records.map((record) => [record.id, record]));
    answered.forEach((record) => byId.set(record.id, { ...byId.get(record.id), ...record }));
    deleted.forEach((id) => byId.delete(id));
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

// The class's parts, for full screen's class menu.
const PARTS = [
    ["students", "Students"],
    ["scores", "Class record"],
    ["settings", "Class settings"],
    ["grades", "Final grades"],
];
// What a read-only record's keys and buttons can't do.
const EDIT_ACTIONS = new Set(["add", "clear", "fillDown", "fillRight", "readonly"]);

// Tells the class's page how many changes aren't saved, once they're counted.
function UnsavedReport({ count, onChange }) {
    useEffect(() => {
        onChange(count);
    }, [count, onChange]);
    return null;
}

// schoolClass: the class, with its rule, tasks and course outcomes.
// fullScreen and onFullScreenChange(on): the record in full screen (T-JM-96).
// onOpenPart(tab): opens another part of the class from full screen.
// questions: the students' questions about their scores (§16), once loaded.
// readOnly: the class is finalized. onUnsavedChange(count): how many changes
// aren't saved. onRefused(): a save was refused because the class was
// finalized meanwhile; what was typed stays.
export function ClassRecord({
    schoolClass,
    fullScreen = false,
    onFullScreenChange = () => {},
    onOpenPart = () => {},
    readOnly = false,
    onUnsavedChange = () => {},
    onRefused = () => {},
    questions,
}) {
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
        deletedTasks: [],
        deletedSessions: [],
    });
    const [apiErrors, setApiErrors] = useState(NO_ERRORS);
    const [attempted, setAttempted] = useState(false);
    const [status, setStatus] = useState("");
    const [discarding, setDiscarding] = useState(false);
    const [editingTask, setEditingTask] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [deletingSession, setDeletingSession] = useState(null);
    const [historyFor, setHistoryFor] = useState(null);
    const [itemsRow, setItemsRow] = useStoredChoice(ITEMS_ROW_KEY, ["above", "below"]);
    const [collapsed, toggleCollapsed] = useStoredSet(COLLAPSED_KEY);
    // Undo and redo (T-JM-88): the edits before each change, and those undone.
    const [past, setPast] = useState([]);
    const [future, setFuture] = useState([]);
    // The grid (T-JM-96): each sheet's selection, kept by student and column;
    // the cell being edited ({ cell, text, mode, bar }: bar when typed in the
    // cell bar); each sheet's one-off row order and the sort that gave it.
    const [selections, setSelections] = useState({});
    const [cellEdit, setCellEdit] = useState(null);
    const [orders, setOrders] = useState({});
    const [sorts, setSorts] = useState({});
    const [menuCell, setMenuCell] = useState(null);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const [extendNext, setExtendNext] = useState(false);
    const [announcement, setAnnouncement] = useState("");
    const toolbarRef = useRef(null);
    const cellBarRef = useRef(null);
    const sheetRef = useRef(null);
    const statusRef = useRef(null);
    const cellBarInputRef = useRef(null);
    // Closing or reloading the tab with unsaved changes asks first (the browser's question).
    const dirty =
        Object.keys(edits.tasks).length +
            edits.newTasks.length +
            Object.keys(edits.scores).length +
            edits.newSessions.length +
            Object.keys(edits.marks).length +
            Object.keys(edits.deletedTasks).length +
            Object.keys(edits.deletedSessions).length >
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
            ? mergeById(schoolClass.tasks, answered.tasks, answered.deletedTasks)
            : schoolClass.tasks;
    const savedCells = {
        ...getSavedCells(roster),
        ...(answered.rosterOf === roster ? answered.cells : {}),
    };
    const recordTasks = getRecordTasks(classTasks, edits);
    const enrolmentIds = roster.map((entry) => entry.id);
    const browserErrors = getRecordErrors(recordTasks, enrolmentIds, edits, savedCells);
    // A used name is marked as it's typed; a task's other messages wait for Save.
    const taskErrors = attempted ? browserErrors.tasks : browserErrors.repeated;
    const errors = {
        tasks: Object.fromEntries(
            [...new Set([...Object.keys(taskErrors), ...Object.keys(apiErrors.tasks)])].map(
                (ref) => [ref, { ...taskErrors[ref], ...apiErrors.tasks[ref] }],
            ),
        ),
        cells: { ...browserErrors.cells, ...apiErrors.cells },
    };
    // Attendance (T-JM-87): the sessions and marks, saved and typed.
    const fromAnswer = answered.attendanceOf === sessions;
    const savedSessions = settings
        ? mergeById(
              sessions,
              fromAnswer ? answered.sessions : [],
              fromAnswer ? answered.deletedSessions : [],
          )
        : [];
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
    // from: what an undo goes back to.
    function commit(next, from = edits) {
        if (readOnly) return;
        setPast((current) => [...current, from].slice(-200));
        setFuture([]);
        setEdits(next);
    }

    function forgetHistory() {
        setPast([]);
        setFuture([]);
    }

    function undo() {
        if (readOnly || !past.length) return;
        setFuture((current) => [edits, ...current]);
        setEdits(past.at(-1));
        setPast((current) => current.slice(0, -1));
        setAnnouncement("Undone.");
    }

    function redo() {
        if (readOnly || !future.length) return;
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

    // A new session on a date, with every student present (spec §11): its key.
    function addSessionOn(date) {
        const typed = typedEdits();
        let { edits: next, key } = addNewSession(typed, sheet);
        next = editSessionDate(next, key, date);
        roster.forEach((entry) => {
            next = editMark(next, cellKey(entry.id, key), "P");
        });
        commit(next, typed);
        setStatus("");
        return key;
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
        if (readOnly) {
            setStatus(CLOSED_MESSAGE);
            return;
        }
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
                deletedTasks: result.data.deletedTasks ?? [],
                deletedSessions: result.data.deletedSessions ?? [],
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
        if (result.error.status === 403) {
            setStatus(result.error.message);
            onRefused();
            return;
        }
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
                    // A task deleted here but changed elsewhere is no longer deleted.
                    next = restoreTask(dropTaskEdits(next, task.id, { fieldsOnly: true }), task.id);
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
    const zeroNote = settingsOfRule.emptyTasks === "zero" ? ZERO_NOTE : null;

    // The active term's sheet: its columns, its rows in the order shown (by
    // name, or as the last sort left them), and its grid.
    const isTerm = sheet !== "summary";
    const columns = isTerm
        ? getSheetColumns(rule, recordTasks, sheet, collapsed, { readOnly })
        : null;
    const termSessions = isTerm ? recordSessions.filter((item) => item.term === sheet) : [];
    const sessionColumns = settings
        ? [...termSessions, ...(readOnly ? [] : [{ placeholder: true }])]
        : null;
    const termIndex = columns ? columns.computed.findIndex((column) => column.kind === "term") : -1;
    const rowsData = isTerm
        ? sortRows(
              roster.map((entry, index) => {
                  const values = getComputedValues(entries[index], rule, sheet, columns.computed);
                  const summary = settings
                      ? getStudentAttendance(entry.id, termSessions, edits, savedMarks, settings)
                      : null;
                  return {
                      id: entry.id,
                      entry,
                      values,
                      attendance: summary,
                      name: entry.name,
                      grade: values[termIndex],
                      absences: summary?.absences ?? null,
                  };
              }),
              { by: "name", descending: false },
          )
        : [];
    const rows = applyOrder(rowsData, orders[sheet]);
    const rowById = new Map(rows.map((row) => [row.id, row]));
    const layout = isTerm
        ? getGridLayout({
              columns,
              sessions: sessionColumns,
              rowIds: rows.map((row) => row.id),
              itemsBelow: itemsRow === "below",
              withOutcomes: outcomes.length > 0,
              readOnly,
          })
        : null;
    const selection = isTerm ? keepSelection(layout, selections[sheet] ?? null) : null;
    const focus = selection?.focus ?? null;
    const columnOf = (key) => layout.columns.find((column) => column.key === key);
    const footers = isTerm
        ? {
              pass: getPassSummary(entries, rule, sheet),
              outcomes: getOutcomeFooters(entries, rule, outcomes, sheet, termKeys),
          }
        : null;

    const computedHeading = (column) => {
        if (column.kind === "term")
            return `${terms.find((item) => item.key === sheet).label} grade`;
        if (column.kind === "scale") return "Scale";
        if (column.kind === "descriptor") return "Descriptor";
        return column.label;
    };
    const keyOf = (cell) => cellKey(cell.row, columnOf(cell.column).ref);
    const taskOf = (cell) => columnOf(cell.column).source.recordTask;
    const sessionLabel = (session) =>
        session.heldOn ? formatSessionDate(session.heldOn) : "the new session";

    // A cell's text, as the sheet shows it and as Copy copies it.
    function read(cell) {
        const column = columnOf(cell.column);
        const kind = cellKind(layout, cell);
        if (!column || !kind) return "";
        if (cellEdit?.bar && sameCell(cellEdit.cell, cell)) return cellEdit.text;
        if (kind === "name") return rowById.get(cell.row).entry.name;
        if (kind === "label") return "";
        if (column.kind === "task") {
            const task = taskOf(cell);
            if (cell.row === "title") return task.title;
            if (cell.row === "items") return task.maxText;
            return getCellText(edits, savedCells, keyOf(cell));
        }
        if (column.kind === "session") {
            if (cell.row === "title") {
                return kind === "date" ? column.source.heldOn : sessionLabel(column.source);
            }
            return getMarkText(edits, savedMarks, keyOf(cell), settings);
        }
        if (column.kind === "computed") {
            if (cell.row === "title") return computedHeading(column.source);
            if (cell.row === "items") {
                return column.source.kind === "criterion" ? `${column.source.share / 100}%` : "";
            }
            if (typeof cell.row === "number") {
                return formatSheetNumber(rowById.get(cell.row).values[column.index]);
            }
            return "";
        }
        if (column.kind === "absences") {
            return cell.row === "title"
                ? "Absences"
                : formatSheetNumber(rowById.get(cell.row).attendance.absences);
        }
        if (column.kind === "status") {
            return cell.row === "title" ? "Status" : rowById.get(cell.row).attendance.status;
        }
        return "";
    }

    // A cell's name, for its text box and the screen reader.
    function labelOf(cell) {
        const column = columnOf(cell.column);
        const kind = cellKind(layout, cell);
        const name = typeof cell.row === "number" ? rowById.get(cell.row).entry.name : "";
        if (column.kind === "task") {
            const title = taskOf(cell).title || "the new task";
            if (kind === "title") return `Task name of ${title}`;
            if (kind === "items") return `Number of items of ${title}`;
            return `${title} for ${name}`;
        }
        if (column.kind === "session") {
            if (kind === "date") return "Date of the new session";
            return `${sessionLabel(column.source)} for ${name}`;
        }
        return name || read(cell);
    }

    // What else goes with a deleted task: the questions about it, answered or
    // not, with their evidence and replies (§16).
    function questionsLost(taskId) {
        if (!questions) return " So will any questions from your students.";
        const count = questionsAbout(questions, taskId).length;
        if (!count) return "";
        return ` So will ${countQuestions(count)} from your students.`;
    }

    // Where a cell is, for the cell bar's first line.
    function placeOf(cell) {
        if (!cell) return null;
        const column = columnOf(cell.column);
        const kind = cellKind(layout, cell);
        const name = typeof cell.row === "number" ? rowById.get(cell.row).entry.name : null;
        if (kind === "name") return name;
        if (column.kind === "task") {
            const task = taskOf(cell);
            const title = task.title || "New task";
            if (kind === "title") return `${title} · Task name`;
            if (kind === "items") return `${title} · Number of items`;
            const out = task.maxScore === null ? "" : ` · out of ${task.maxScore}`;
            const deleted = task.deleted ? " · deleted when you save" : "";
            const asked = hasQuestion(cell) ? " · has a question" : "";
            return `${name} · ${title}${out}${deleted}${asked}`;
        }
        if (column.kind === "session") {
            if (kind === "date") return "New session · Date";
            if (kind === "computed-head") return sessionLabel(column.source);
            return `${name} · ${sessionLabel(column.source)} · P, L or A`;
        }
        if (kind === "add") return addLabel(column);
        if (kind === "folded") return `${column.source?.leafName ?? "Computed"} · hidden`;
        const heading = read({ row: "title", column: cell.column });
        return name ? `${name} · ${heading} · worked out from the scores` : heading;
    }

    function errorOf(cell) {
        const kind = cellKind(layout, cell);
        const column = columnOf(cell.column);
        if (kind === "score") return errors.cells[keyOf(cell)] ?? "";
        if (kind === "mark") return errors.marks[keyOf(cell)] ?? "";
        if (kind === "title" && column.kind === "task")
            return errors.tasks[column.ref]?.title ?? "";
        if (kind === "items") return errors.tasks[column.ref]?.maxScore ?? "";
        if (kind === "date") return errors.sessions[column.ref] ?? "";
        return "";
    }

    function isUnsaved(cell) {
        const kind = cellKind(layout, cell);
        const column = columnOf(cell.column);
        if (kind === "score") {
            const key = keyOf(cell);
            return (
                key in edits.scores &&
                getCellText(edits, savedCells, key) !== getCellText(EMPTY_EDITS, savedCells, key)
            );
        }
        if (kind === "mark") {
            const key = keyOf(cell);
            return (
                key in edits.marks &&
                getMarkStatus(edits, savedMarks, key, settings) !== (savedMarks[key] ?? null)
            );
        }
        if (kind === "title" && column.kind === "task") {
            const task = taskOf(cell);
            return !task.task || task.deleted || task.title !== task.task.title;
        }
        if (kind === "items") {
            const task = taskOf(cell);
            return !task.task || String(task.maxText) !== String(task.task.maxScore);
        }
        return kind === "date";
    }

    const historyOf = (cell) =>
        cellKind(layout, cell) === "score" && taskOf(cell).task
            ? changesFor(keyOf(cell)).length
            : 0;
    // Its student asked about this score and waits for an acknowledgement (§16).
    const hasQuestion = (cell) =>
        typeof cell.row === "number" &&
        columnOf(cell.column).kind === "task" &&
        questionsAbout(questions, taskOf(cell).task?.id).some(
            ({ status: where, enrolmentId }) => where === "sent" && enrolmentId === cell.row,
        );
    const present = (cell) =>
        cellKind(layout, cell) === "mark" &&
        getMarkStatus(edits, savedMarks, keyOf(cell), settings) === "present";

    // A value typed into a cell, onto edits.
    function writeCell(next, cell, value) {
        const kind = cellKind(layout, cell);
        const column = columnOf(cell.column);
        if (kind === "score") return editScore(next, keyOf(cell), value);
        if (kind === "mark") return editMark(next, keyOf(cell), value);
        if (kind === "title") return editTask(next, column.ref, "title", value);
        if (kind === "items") return editTask(next, column.ref, "maxScore", value);
        if (kind === "date") return editSessionDate(next, column.ref, value);
        return next;
    }

    // Many cells at once ([{ cell, value }]): one undo step.
    function writeCells(changes, message = "") {
        let next = edits;
        changes.forEach(({ cell, value }) => {
            next = writeCell(next, cell, value);
        });
        if (next !== edits) commit(next);
        setStatus(message);
    }

    function select(next) {
        // "Select to here": the next cell chosen ends the block.
        if (extendNext && selection && sameCell(next.anchor, next.focus)) {
            setSelections((current) => ({
                ...current,
                [sheet]: { anchor: selection.anchor, focus: next.focus },
            }));
            setExtendNext(false);
            return;
        }
        setSelections((current) => ({ ...current, [sheet]: next }));
    }

    function startEdit(cell, text, mode) {
        if (readOnly) return;
        setStatus("");
        setCellEdit({ cell, text, mode, bar: false });
    }

    // The record with what's being typed in it. A press on a + column keeps the
    // typing and adds in the same event, before "edits" has it (T-JM-208).
    function typedEdits() {
        if (!cellEdit || cellEdit.text === typedText(cellEdit.cell)) return edits;
        return writeCell(edits, cellEdit.cell, cellEdit.text);
    }

    // Keeps what was typed (one undo step) and moves the chosen cell.
    function commitEdit(move) {
        const typed = typedEdits();
        if (typed !== edits) {
            commit(typed);
            setStatus("");
        }
        setCellEdit(null);
        if (move && !move.out) select({ anchor: move, focus: move });
    }

    // What an editable cell holds now, without a draft being typed.
    function typedText(cell) {
        const kind = cellKind(layout, cell);
        const column = columnOf(cell.column);
        if (kind === "score") return getCellText(edits, savedCells, keyOf(cell));
        if (kind === "mark") return getMarkText(edits, savedMarks, keyOf(cell), settings);
        if (kind === "title") return taskOf(cell).title;
        if (kind === "items") return taskOf(cell).maxText;
        if (kind === "date") return column.source.heldOn;
        return "";
    }

    // "+": the group's next task, with its last number of items, whose Number
    // of items cell is chosen (spec §11).
    const groupTasks = (column, tasks = recordTasks) =>
        tasks.filter((item) => item.term === sheet && item.criterionKey === column.leafId);
    const nextTitle = (column, tasks = recordTasks) => {
        const termTasks = tasks.filter((item) => item.term === sheet);
        const sameName = new Set(
            getRuleLeaves(rule)
                .filter((leaf) => leaf.name === column.leafName)
                .map((leaf) => leaf.id),
        );
        return nextTaskTitle(
            groupTasks(column, tasks).map((item) => item.title),
            column.leafName,
            {
                alike: termTasks
                    .filter((item) => sameName.has(item.criterionKey))
                    .map((item) => item.title),
                taken: termTasks.map((item) => item.title),
            },
        );
    };
    function addLabel(column) {
        if (column.key === "add-session") {
            return meeting.kind === "today"
                ? `Add today, ${formatSessionDate(meeting.date)}`
                : `Add the next meeting, ${formatSessionDate(meeting.date)}`;
        }
        return `Add ${nextTitle(column.source)}`;
    }

    function addNext(column) {
        if (column.key === "add-session") {
            const key = addSessionOn(meeting.date);
            const cell = { row: "title", column: `session:${key}` };
            select({ anchor: cell, focus: cell });
            return;
        }
        const source = column.source;
        const typed = typedEdits();
        const tasks = getRecordTasks(classTasks, typed);
        const last = groupTasks(source, tasks).at(-1);
        let { edits: next, key } = addNewTask(typed, sheet, source.leafId);
        next = editTask(next, key, "title", nextTitle(source, tasks));
        if (last?.maxText) next = editTask(next, key, "maxScore", String(last.maxText));
        commit(next, typed);
        setStatus("");
        const cell = { row: "items", column: `task:${key}` };
        select({ anchor: cell, focus: cell });
    }

    function fill(direction) {
        if (!selection) return;
        const { folded } = selectionTargets(layout, selection);
        if (folded) {
            setStatus(pasteMessage({ hiddenGroup: folded, leftOver: 0 }, "fill"));
            return;
        }
        writeCells(fillTargets(layout, selection, direction, read));
        setAnnouncement(direction === "down" ? "Filled down." : "Filled right.");
    }

    function clearSelection() {
        if (!selection) return;
        const { cells } = selectionTargets(layout, selection);
        writeCells(cells.map((cell) => ({ cell, value: "" })));
        setAnnouncement(`Cleared ${plural(cells.length, "cell")}.`);
    }

    function sortSheet(sort) {
        setOrders((current) => ({ ...current, [sheet]: sortOrder(rowsData, sort) }));
        setSorts((current) => ({ ...current, [sheet]: sort }));
        setSelections((current) => ({ ...current, [sheet]: afterSort(selection) }));
    }

    function handleAction(action, cell) {
        const column = columnOf(cell.column);
        if (readOnly && EDIT_ACTIONS.has(action)) setStatus(CLOSED_MESSAGE);
        else if (action === "add") addNext(column);
        else if (action === "unfold") toggleCollapsed(column.source?.foldedId ?? "computed");
        else if (action === "clear") clearSelection();
        else if (action === "fillDown") fill("down");
        else if (action === "fillRight") fill("right");
        else if (action === "selectAll") {
            const all = allSelection(layout);
            if (all) select(all);
        } else if (action === "selectRow" && typeof cell.row === "number") {
            const row = rowSelection(layout, cell.row);
            select(
                row
                    ? { anchor: row.anchor, focus: { row: cell.row, column: "name" } }
                    : { anchor: cell, focus: cell },
            );
        } else if (action === "selectColumn") {
            const whole = columnSelection(layout, cell.column);
            select(whole ? { anchor: whole.anchor, focus: cell } : { anchor: cell, focus: cell });
        } else if (action === "readonly") setStatus(READ_ONLY);
        else if (action === "editInBar") cellBarInputRef.current?.focus();
    }

    // A heading's menu (the ▾, right-click, Shift+F10).
    function menuItems(cell) {
        const column = columnOf(cell.column);
        const kind = cellKind(layout, cell);
        const sortItems = (by, [first, second]) => [
            { label: first, onSelect: () => sortSheet({ by, descending: false }) },
            { label: second, onSelect: () => sortSheet({ by, descending: true }) },
        ];
        if (kind === "label" && cell.row === "title") {
            return sortItems("name", ["Sort A to Z", "Sort Z to A"]);
        }
        if (kind === "title" && column.kind === "task") {
            const task = taskOf(cell);
            const hide = {
                label: `Hide the ${column.source.leafName} columns`,
                onSelect: () => toggleCollapsed(column.source.leafId),
            };
            if (readOnly) {
                return [
                    { label: "Select column", onSelect: () => handleAction("selectColumn", cell) },
                    hide,
                ];
            }
            if (!task.task) return [];
            if (task.deleted) {
                return [
                    {
                        label: "Restore task",
                        onSelect: () => commit(restoreTask(edits, task.task.id)),
                    },
                ];
            }
            return [
                { label: "Edit details…", onSelect: () => setEditingTask(task) },
                { label: "Fill empty cells with 0", onSelect: () => fillZero(column) },
                ...(zeroNote ? [{ label: zeroNote, note: true }] : []),
                { label: "Select column", onSelect: () => handleAction("selectColumn", cell) },
                hide,
                {
                    label: "Delete task…",
                    onSelect: () => setDeleting(task.task),
                    destructive: true,
                },
            ];
        }
        if (
            !readOnly &&
            column.kind === "session" &&
            cell.row === "title" &&
            column.source.session
        ) {
            const session = column.source.session;
            return column.deleted
                ? [
                      {
                          label: "Restore session",
                          onSelect: () => commit(restoreSession(edits, session.id)),
                      },
                  ]
                : [
                      {
                          label: "Delete session…",
                          onSelect: () => setDeletingSession(session),
                          destructive: true,
                      },
                  ];
        }
        if (column.kind === "computed" && cell.row === "title") {
            const hide = {
                label: "Hide the computed columns",
                onSelect: () => toggleCollapsed("computed"),
            };
            return column.source.kind === "term"
                ? [...sortItems("grade", ["Sort lowest first", "Sort highest first"]), hide]
                : [hide];
        }
        if (column.kind === "absences" && cell.row === "title") {
            return [
                {
                    label: "Sort most first",
                    onSelect: () => sortSheet({ by: "absences", descending: true }),
                },
                {
                    label: "Sort fewest first",
                    onSelect: () => sortSheet({ by: "absences", descending: false }),
                },
            ];
        }
        if (kind === "folded") {
            const name = column.source?.leafName ?? "computed";
            return [
                { label: `Show the ${name} columns`, onSelect: () => handleAction("unfold", cell) },
            ];
        }
        return [];
    }

    const groupMenu = (group) => [
        {
            label: `${group.collapsed ? "Show" : "Hide"} the ${group.name} columns`,
            onSelect: () => toggleCollapsed(group.id),
        },
    ];

    // A cell's own menu (right-click, long-press, Shift+F10).
    function cellMenuItems(cell) {
        // The menu keeps the cell it was last opened on, whose column may be gone
        // since: deleted, hidden or on another term's sheet (T-JM-207).
        if (!columnOf(cell.column)) return [];
        const kind = cellKind(layout, cell);
        const copyItem = { label: "Copy", onSelect: copyButton };
        if (!["score", "mark", "locked", "computed", "name"].includes(kind)) {
            // A finalized session's heading has nothing else to offer.
            const onlyCopy = readOnly && columnOf(cell.column).kind === "session";
            return onlyCopy ? [copyItem] : menuItems(cell);
        }
        const history = historyOf(cell);
        return [
            copyItem,
            ...(readOnly
                ? []
                : [
                      { label: "Paste", onSelect: pasteButton },
                      { label: "Clear", onSelect: clearSelection },
                      { label: "Fill down", onSelect: () => fill("down") },
                      { label: "Fill right", onSelect: () => fill("right") },
                  ]),
            ...(history
                ? [
                      {
                          label: `Changes (${history})`,
                          onSelect: () => showChanges(cell),
                      },
                  ]
                : []),
            ...(hasQuestion(cell)
                ? [{ label: "See the question", onSelect: () => onOpenPart("grades") }]
                : []),
        ];
    }

    function showChanges(cell) {
        setHistoryFor({
            key: keyOf(cell),
            title: taskOf(cell).title,
            name: rowById.get(cell.row).entry.name,
        });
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

    // A block copied from Excel or Google Sheets, pasted from the chosen cell
    // (spec §11): one value per task, past the + columns; never into hidden
    // columns; what didn't fit is counted.
    function pasteText(text) {
        if (!focus) return;
        if (readOnly) {
            setStatus(CLOSED_MESSAGE);
            return;
        }
        const kind = cellKind(layout, focus);
        const block = parsePaste(text);
        if (kind === "name") {
            pasteByName(block);
            return;
        }
        if (!["score", "mark", "title", "items", "date"].includes(kind)) return;
        if (block.length === 1 && block[0].length === 1) {
            if (isEditable(layout, focus)) writeCells([{ cell: focus, value: block[0][0] }]);
            return;
        }
        if (kind !== "score" && kind !== "mark") return;
        const columnsFrom =
            kind === "score"
                ? getDataColumns(columns.raw)
                : termSessions
                      .filter((item) => !item.deleted)
                      .map((item) => ({ ref: item.ref, hidden: false }));
        const start = columnsFrom.findIndex((item) => item.ref === columnOf(focus.column).ref);
        const rowIds = rows.map((row) => row.id);
        const placed = placeBlock(
            block,
            rowIds.slice(rowIds.indexOf(focus.row)),
            columnsFrom.slice(start),
        );
        const prefix = kind === "score" ? "task" : "session";
        writeCells(
            placed.cells.map(({ rowId, ref, value }) => ({
                cell: { row: rowId, column: `${prefix}:${ref}` },
                value,
            })),
            pasteMessage(placed),
        );
    }

    // A block whose first column holds names, pasted onto a name: each row
    // goes to the student its name matches, from the first task (spec §11).
    function pasteByName(block) {
        const { matched, unmatched } = matchRowsByName(block, roster);
        const data = getDataColumns(columns.raw);
        const placed = matched.map(({ id, values }) => placeBlock([values], [id], data));
        const hidden = placed.find((item) => item.hiddenGroup);
        const messages = [];
        if (hidden) messages.push(pasteMessage(hidden));
        else {
            const leftOver = placed.reduce((total, item) => total + item.leftOver, 0);
            if (leftOver) messages.push(pasteMessage({ hiddenGroup: null, leftOver }));
        }
        if (unmatched.length) {
            messages.push(`Not pasted, no single student matches: ${unmatched.join(", ")}.`);
        }
        writeCells(
            hidden
                ? []
                : placed.flatMap((item) =>
                      item.cells.map(({ rowId, ref, value }) => ({
                          cell: { row: rowId, column: `task:${ref}` },
                          value,
                      })),
                  ),
            messages.join(" "),
        );
    }

    function handlePaste(event) {
        if (cellEdit) {
            const text = event.clipboardData?.getData("text/plain") ?? "";
            if (!/[\t\n]/.test(text.trim())) return; // into the text box
            setCellEdit(null);
        }
        event.preventDefault();
        pasteText(event.clipboardData?.getData("text/plain") ?? "");
    }

    async function pasteButton() {
        try {
            pasteText(await navigator.clipboard.readText());
        } catch {
            setStatus("This browser didn't let CompUGrade paste. Use Ctrl+V instead.");
        }
    }

    const tsv = () =>
        formatCopy(blockOf(layout, selection).map((line) => line.map((cell) => read(cell))));
    const blockSize = selection ? blockOf(layout, selection).flat().length : 0;

    function handleCopy(event) {
        if (cellEdit || !selection) return;
        event.preventDefault();
        const text = tsv();
        event.clipboardData.setData("text/plain", text);
        // WebKit keeps the copy's data only through the Clipboard API (R1).
        navigator.clipboard?.writeText(text).catch(() => {});
        setAnnouncement(`Copied ${plural(blockSize, "cell")}.`);
    }

    async function copyButton() {
        if (!selection) return;
        try {
            await navigator.clipboard.writeText(tsv());
            setAnnouncement(`Copied ${plural(blockSize, "cell")}.`);
        } catch {
            setAnnouncement("This browser didn't let CompUGrade copy. Use Ctrl+C instead.");
        }
    }

    // Keys for the whole record: undo and redo (except in a field outside the
    // sheet, which undoes its own typing), Ctrl+S, Ctrl+/, Esc and F6.
    function handleRecordKeys(event) {
        const ctrl = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();
        if (event.key === "F6") {
            event.preventDefault();
            moveBetweenAreas(event.shiftKey ? -1 : 1);
            return;
        }
        // Esc from a menu or dialog (drawn outside the record) only closes it.
        const inRecord = event.currentTarget.contains(event.target);
        if (event.key === "Escape" && inRecord && selection && blockSize > 1 && !cellEdit) {
            event.preventDefault();
            select({ anchor: selection.focus, focus: selection.focus });
            return;
        }
        if (event.key === "Escape" && inRecord && fullScreen && !cellEdit) {
            event.preventDefault();
            onFullScreenChange(false);
            return;
        }
        if (!ctrl) return;
        if (key === "s") {
            event.preventDefault();
            if (!cellEdit) {
                handleSave();
                return;
            }
            // Keep the cell first, then save once the record has it.
            commitEdit(null);
            requestAnimationFrame(() => toolbarRef.current?.querySelector("[data-save]")?.click());
            return;
        }
        if (key === "/") {
            event.preventDefault();
            setShortcutsOpen((open) => !open);
            return;
        }
        const field = event.target.closest?.("input, textarea, select, [contenteditable]");
        if (field) return;
        if (key === "z" && !event.shiftKey) {
            event.preventDefault();
            undo();
        } else if (key === "y" || (key === "z" && event.shiftKey)) {
            event.preventDefault();
            redo();
        }
    }

    // F6: the toolbar, the cell bar, the sheet and the status bar in turn.
    function moveBetweenAreas(step) {
        const areas = [toolbarRef, cellBarRef, sheetRef, statusRef]
            .map((ref) => ref.current)
            .filter(Boolean);
        const at = areas.findIndex((area) => area.contains(document.activeElement));
        const next = areas[(at + step + areas.length) % areas.length];
        const target =
            next === sheetRef.current
                ? next.querySelector('[role="grid"] [tabindex="0"]')
                : next.querySelector("button:not([disabled]), input, [tabindex='0']");
        target?.focus();
    }

    const cellBarCell = isTerm ? focus : null;
    const cellBarEditable = Boolean(cellBarCell) && isEditable(layout, cellBarCell);
    // On phones the reason shows while the save changes a saved score.
    const reasonShown = payload.scores.some(
        (score) => (savedCells[cellKey(score.enrolmentId, score.taskId)]?.saved ?? null) !== null,
    );
    const stats =
        isTerm && selection && blockSize > 1
            ? selectionStats(
                  blockOf(layout, selection)
                      .flat()
                      .filter((cell) => cellKind(layout, cell) === "score")
                      .map((cell) => read(cell)),
              )
            : null;
    // The record's last message, then the chosen cell's own.
    const message = [status, isTerm && focus ? errorOf(focus) : ""].filter(Boolean).join(" ");

    // The Summary sheet's rows, by name or as its last sort left them: each
    // term's grade, the final grade and the absences to sort by.
    const summaryData =
        sheet === "summary"
            ? sortRows(
                  roster.map((entry, index) => {
                      const summary = getSummaryRow(
                          entries[index],
                          rule,
                          schoolClass.gradingPeriods,
                          outcomes,
                      );
                      const attendance = settings
                          ? getStudentAttendance(
                                entry.id,
                                recordSessions,
                                edits,
                                savedMarks,
                                settings,
                            )
                          : null;
                      return {
                          id: entry.id,
                          entry,
                          summary,
                          attendance,
                          name: entry.name,
                          final: summary.final.grade,
                          absences: attendance?.absences ?? null,
                          ...Object.fromEntries(
                              termKeys.map((term) => [term, summary.terms[term].grade]),
                          ),
                      };
                  }),
                  { by: "name", descending: false },
              )
            : [];
    const summaryRows = applyOrder(summaryData, orders.summary);

    const sheetTabs = (
        <TabsList
            variant="line"
            aria-label="Sheets"
            className="h-auto group-data-horizontal/tabs:h-auto"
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
    );

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-2" onKeyDown={handleRecordKeys}>
            <UnsavedReport count={changeCount} onChange={onUnsavedChange} />
            <div ref={toolbarRef}>
                <RecordToolbar
                    changeCount={changeCount}
                    saving={save.pending}
                    onSave={handleSave}
                    reason={reason}
                    onReasonChange={setReason}
                    reasonId={`reason-${schoolClass.id}`}
                    reasonShown={reasonShown}
                    onDiscard={() => setDiscarding(true)}
                    canUndo={past.length > 0}
                    onUndo={undo}
                    canRedo={future.length > 0}
                    onRedo={redo}
                    cellTools={
                        isTerm
                            ? {
                                  hasSelection: Boolean(selection),
                                  canFill: blockSize > 1,
                                  extendNext,
                                  onSelectToHere: () => setExtendNext((current) => !current),
                                  onCopy: copyButton,
                                  onClear: clearSelection,
                                  onFill: fill,
                              }
                            : null
                    }
                    itemsRow={itemsRow}
                    onItemsRow={setItemsRow}
                    shortcuts={{ open: shortcutsOpen, onOpenChange: setShortcutsOpen }}
                    lead={
                        fullScreen && (
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    render={
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            className="shrink-0 font-semibold"
                                            aria-label={`${schoolClass.subjectCode} ${schoolClass.programSection}: the class's parts`}
                                        />
                                    }
                                >
                                    {schoolClass.subjectCode}
                                    <span className="hidden lg:inline">
                                        {" "}
                                        · {schoolClass.programSection}
                                    </span>
                                    <ChevronDownIcon data-icon="inline-end" aria-hidden="true" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start" className="w-auto">
                                    <DropdownMenuGroup>
                                        <DropdownMenuLabel>
                                            {schoolClass.subjectCode} {schoolClass.programSection}
                                        </DropdownMenuLabel>
                                        {PARTS.map(([part, label]) => (
                                            <DropdownMenuItem
                                                key={part}
                                                onClick={() => {
                                                    if (cellEdit) commitEdit(null);
                                                    onOpenPart(part);
                                                }}
                                            >
                                                {label}
                                                {part === "scores" && (
                                                    <CheckIcon
                                                        data-icon="inline-end"
                                                        aria-label="(this part)"
                                                    />
                                                )}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuGroup>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )
                    }
                    readOnly={readOnly}
                    fullScreen={{ on: fullScreen, onToggle: () => onFullScreenChange(!fullScreen) }}
                />
            </div>
            <ServerStartingNotice show={save.isSlow} className="m-0" />
            {isTerm && (
                <div ref={cellBarRef}>
                    <RecordCellBar
                        inputId={`cell-bar-${schoolClass.id}`}
                        place={placeOf(cellBarCell)}
                        value={
                            cellEdit && sameCell(cellEdit.cell, cellBarCell)
                                ? cellEdit.text
                                : cellBarCell
                                  ? read(cellBarCell)
                                  : ""
                        }
                        editable={cellBarEditable}
                        type={
                            cellBarCell && cellKind(layout, cellBarCell) === "date"
                                ? "date"
                                : "text"
                        }
                        selectedCount={blockSize}
                        stats={stats}
                        changes={cellBarCell ? historyOf(cellBarCell) : 0}
                        onChange={(text) =>
                            setCellEdit({ cell: cellBarCell, text, mode: "edit", bar: true })
                        }
                        onEnter={(shift) => commitEdit(enterFrom(layout, cellBarCell, { shift }))}
                        onEscape={() => setCellEdit(null)}
                        onLeave={() => {
                            // Not a cell's own typing, which takes the focus from the field.
                            if (cellEdit?.bar) commitEdit(null);
                        }}
                        onShowChanges={() => showChanges(cellBarCell)}
                        inputRef={cellBarInputRef}
                        marks={cellBarEditable && cellKind(layout, cellBarCell) === "mark"}
                        onMark={(value) => {
                            writeCells([{ cell: cellBarCell, value }]);
                            const next = enterFrom(layout, cellBarCell);
                            select({ anchor: next, focus: next });
                        }}
                    />
                </div>
            )}
            <Tabs
                value={sheet}
                onValueChange={(value) => {
                    if (cellEdit) commitEdit(null);
                    setSearchParams({ tab: "scores", term: value }, { replace: true });
                }}
                className="min-h-0 flex-1 gap-2"
            >
                <div ref={sheetRef} className="flex min-h-0 flex-1 flex-col">
                    {terms.map((term) => (
                        <TabsContent
                            key={term.key}
                            value={term.key}
                            className="flex min-h-0 flex-1 flex-col"
                        >
                            {term.key === sheet && (
                                <ContextMenu>
                                    <ContextMenuTrigger
                                        className={cn(
                                            "relative block min-h-0 flex-1 touch-manipulation overflow-auto rounded-lg border border-border scroll-pl-36 sm:scroll-pl-52",
                                            SCROLL_PAD[columns.depth] ?? SCROLL_PAD[3],
                                        )}
                                        onContextMenu={(event) => {
                                            const found = event.target.closest?.("[data-cell]");
                                            if (!found) return;
                                            const [row, column] = found.dataset.cell.split("|");
                                            const cell = {
                                                row: /^\d+$/.test(row) ? Number(row) : row,
                                                column,
                                            };
                                            setMenuCell(cell);
                                            const inBlock =
                                                selection &&
                                                blockOf(layout, selection)
                                                    .flat()
                                                    .some((item) => sameCell(item, cell));
                                            if (!inBlock) select({ anchor: cell, focus: cell });
                                        }}
                                    >
                                        <RecordGrid
                                            termLabel={term.label}
                                            columns={columns}
                                            layout={layout}
                                            rows={rows}
                                            footers={footers}
                                            colors={getCriterionColors(ruleToTree(rule))}
                                            outcomesNote={
                                                outcomes.length
                                                    ? null
                                                    : readOnly
                                                      ? NO_OUTCOMES_CLOSED
                                                      : NO_OUTCOMES
                                            }
                                            passingGrade={settingsOfRule.passingGrade}
                                            selection={selection}
                                            editing={cellEdit && !cellEdit.bar ? cellEdit : null}
                                            typingIn={cellEdit?.cell ?? null}
                                            sortBy={sorts[sheet] ?? null}
                                            read={read}
                                            labelOf={labelOf}
                                            errorOf={errorOf}
                                            unsaved={isUnsaved}
                                            historyOf={historyOf}
                                            hasQuestion={hasQuestion}
                                            present={present}
                                            menuItems={menuItems}
                                            addLabel={addLabel}
                                            groupMenu={groupMenu}
                                            onSelect={select}
                                            onStartEdit={startEdit}
                                            onDraft={(text) =>
                                                setCellEdit(
                                                    (current) => current && { ...current, text },
                                                )
                                            }
                                            onCommit={commitEdit}
                                            onCancel={() => setCellEdit(null)}
                                            onAction={handleAction}
                                            onPaste={handlePaste}
                                            onCopy={handleCopy}
                                        />
                                    </ContextMenuTrigger>
                                    {menuCell && (
                                        <ContextMenuContent className="w-auto">
                                            <ContextMenuGroup>
                                                {cellMenuItems(menuCell).map((item) =>
                                                    item.note ? (
                                                        <ContextMenuLabel
                                                            key={item.label}
                                                            className="max-w-56 font-normal"
                                                        >
                                                            {item.label}
                                                        </ContextMenuLabel>
                                                    ) : (
                                                        <ContextMenuItem
                                                            key={item.label}
                                                            variant={
                                                                item.destructive
                                                                    ? "destructive"
                                                                    : "default"
                                                            }
                                                            onClick={item.onSelect}
                                                        >
                                                            {item.label}
                                                        </ContextMenuItem>
                                                    ),
                                                )}
                                            </ContextMenuGroup>
                                        </ContextMenuContent>
                                    )}
                                </ContextMenu>
                            )}
                        </TabsContent>
                    ))}
                    <TabsContent value="summary" className="flex min-h-0 flex-1 flex-col">
                        <SummarySheet
                            withAttendance={Boolean(settings)}
                            rule={rule}
                            terms={terms}
                            outcomes={outcomes}
                            rows={summaryRows}
                            sortBy={sorts.summary ?? null}
                            onSort={(sort) => {
                                setOrders((current) => ({
                                    ...current,
                                    summary: sortOrder(summaryData, sort),
                                }));
                                setSorts((current) => ({ ...current, summary: sort }));
                            }}
                            footers={{
                                pass: Object.fromEntries(
                                    [...termKeys, "final"].map((key) => [
                                        key,
                                        getPassSummary(
                                            entries,
                                            rule,
                                            key,
                                            schoolClass.gradingPeriods,
                                        ),
                                    ]),
                                ),
                                outcomes: getAttainment(
                                    entries,
                                    rule,
                                    outcomes,
                                    "course",
                                    termKeys,
                                ),
                            }}
                        />
                    </TabsContent>
                </div>
                <div ref={statusRef}>
                    <RecordStatusBar tabs={sheetTabs} message={message} stats={stats} />
                </div>
            </Tabs>
            <p aria-live="polite" className="sr-only">
                {blockSize > 1 ? `${plural(blockSize, "cell")} selected. ` : ""}
                {announcement}
            </p>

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
                open={editingTask !== null}
                onOpenChange={(open) => !open && setEditingTask(null)}
            >
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Edit {editingTask?.title}</DialogTitle>
                    </DialogHeader>
                    {editingTask && (
                        <TaskForm
                            key={editingTask.ref}
                            initial={{
                                title: editingTask.title,
                                description: editingTask.description,
                                maxScore: editingTask.maxText,
                            }}
                            submitLabel="Done"
                            onCancel={() => setEditingTask(null)}
                            onSave={(fields) => {
                                // The details wait for Save, as one undoable change.
                                let next = editTask(edits, editingTask.ref, "title", fields.title);
                                next = editTask(
                                    next,
                                    editingTask.ref,
                                    "description",
                                    fields.description ?? "",
                                );
                                next = editTask(
                                    next,
                                    editingTask.ref,
                                    "maxScore",
                                    String(fields.maxScore),
                                );
                                commit(next);
                                clearMessages({ tasks: editingTask.ref });
                                setEditingTask(null);
                            }}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <AlertDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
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
                            {schoolClass.programSection} will be deleted too when you save.
                            {deleting && questionsLost(deleting.id)}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() => {
                                commit(deleteTask(edits, deleting.id));
                                setStatus("");
                                setDeleting(null);
                            }}
                        >
                            Delete task
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog
                open={deletingSession !== null}
                onOpenChange={(open) => !open && setDeletingSession(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Delete the session on{" "}
                            {deletingSession ? formatSessionDate(deletingSession.heldOn) : ""}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Its marks are deleted too when you save.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() => {
                                commit(deleteSession(edits, deletingSession.id));
                                setStatus("");
                                setDeletingSession(null);
                            }}
                        >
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
