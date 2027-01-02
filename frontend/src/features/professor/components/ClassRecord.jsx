// A class's Class record tab (spec/roles/professor.md §5, §9, §10, §11,
// T-JM-86, T-JM-87, T-JM-96), laid out like the professor's own grading
// sheets: a sheet per grading period (?term=) and a Summary sheet
// (?term=summary), worked like a spreadsheet. From the top: the bar (Save and
// the other buttons, where the chosen cell is and its value), which can be
// hidden (T-JM-201), the sheet, and the status bar with the sheet tabs, the
// messages, the selection's Count, Sum and Average, and the reason for changing
// a saved score. A cell is chosen first and edited second (RecordGrid); the
// selection is kept per sheet by student and column; sorting happens once.
// Tasks and sessions are added with their + columns, and changed, edited and
// deleted in place, all as unsaved changes that one Save stores, all or none,
// with undo and redo through every one of them. Leaving the class's page with
// unsaved changes asks first (T-JM-95), and so does closing the tab. A
// finalized class's record is read-only (§15, T-JM-120): moving, selecting,
// sorting and copying work, and nothing can be typed, added or saved. A
// finalized term closes its own sheet the same way (T-JM-211); its unsaved
// changes block Save until that term's are discarded or it is reopened.
import {
    memo,
    startTransition,
    useDeferredValue,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useBlocker, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { LockIcon } from "lucide-react";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClassPartsMenu } from "@/features/professor/components/ClassPartsMenu";
import { useRulesPath } from "@/features/grade-rules/hooks/useRulesPath";
import { RecordBar } from "@/features/professor/components/RecordBar";
import { RecordCorner } from "@/features/professor/components/RecordCorner";
import { RecordDialogs } from "@/features/professor/components/RecordDialogs";
import { RecordFind } from "@/features/professor/components/RecordFind";
import { RecordGrid } from "@/features/professor/components/RecordGrid";
import { RecordImportQuestion } from "@/features/professor/components/RecordImportQuestion";
import { RecordStatusBar } from "@/features/professor/components/RecordStatusBar";
import { RecordSummary } from "@/features/professor/components/RecordSummary";
import { DownloadDialog } from "@/features/professor/export/components/DownloadDialog";
import { useColumnWidths } from "@/features/professor/hooks/useColumnWidths";
import { useFindStudent } from "@/features/professor/hooks/useFindStudent";
import { useRecordImport } from "@/features/professor/hooks/useRecordImport";
import { useRecordRows } from "@/features/professor/hooks/useRecordRows";
import { useStableHandlers } from "@/features/professor/hooks/useStableHandlers";
import { useStoredChoice } from "@/features/professor/hooks/useStoredChoice";
import { useStoredSet } from "@/features/professor/hooks/useStoredSet";
import { getHeldImport, holdImport } from "@/features/professor/import/lib/pendingImport";
import { getFittingWidth } from "@/features/professor/lib/fittingWidth";
import {
    CLOSED_MESSAGE,
    getReviewTerms,
    sayCantChange,
    sayClosed,
    sayNothingSaved,
} from "@/features/professor/lib/gradeStatus";
import {
    EMPTY_EDITS,
    addNewTask,
    cellKey,
    countChanges,
    countChangesByTerm,
    countErrorsByTerm,
    deleteTask,
    dropTaskEdits,
    dropTermErrors,
    dropTermHistory,
    editScore,
    editTask,
    getCellText,
    getDataColumns,
    getOpeningTerm,
    getOutcomeFooters,
    getRecordErrors,
    getRecordPayload,
    getRecordTasks,
    getSavedCellErrors,
    getSavedCells,
    getSheetColumns,
    mapRecordErrors,
    formatCopy,
    parsePaste,
    plural,
    restoreTask,
} from "@/features/professor/lib/record";
import { getAddLabel, getHeadingCells, getNextTitle } from "@/features/professor/lib/recordCells";
import {
    afterSort,
    allSelection,
    blockOf,
    boundsOf,
    cellId,
    cellKind,
    columnSelection,
    enterFrom,
    fillTargets,
    fillTo,
    firstCell,
    getGridLayout,
    isEditable,
    isEntry,
    keepSelection,
    parseCellId,
    rowSelection,
    sameCell,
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
import { countQuestions, questionsAbout } from "@/lib/questions";
import { getRuleSettings } from "@/lib/ruleSettings";
import { getCriterionColors, ruleToTree } from "@/lib/rules";
import {
    addNewSession,
    countAttendanceErrorsByTerm,
    deleteSession,
    editMark,
    editSessionDate,
    formatSessionDate,
    getAttendanceErrors,
    getAttendancePayload,
    getRecordSessions,
    getSavedMarks,
    mapAttendanceErrors,
    restoreSession,
} from "@/features/professor/lib/recordAttendance";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { formatList } from "@/lib/format";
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
const BAR_KEY = "compugrade-record-bar";
// Names narrower than this, in pixels, have no room for "Student" beside Save
// while the bar is hidden. It's how wide they start.
const ROOM_FOR_SAVE = 208;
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

// Today in Manila, as "2026-12-02".
function manilaToday() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}
const FIX = "Fix the marked cells, then save again. Nothing was saved.";
const CHANGED_ELSEWHERE =
    "Some scores were changed elsewhere. Nothing was saved; check them and save again.";
const MARKS_CHANGED_ELSEWHERE =
    "Some scores or attendance were changed elsewhere. Nothing was saved; check them and save again.";
const CHANGED_CELL = "This was changed since you opened it";
const NO_ERRORS = { tasks: {}, cells: {}, sessions: {}, marks: {} };
const NO_ATTENDANCE_ERRORS = { sessions: {}, marks: {} };
const NONE = [];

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

// What a read-only record's keys and buttons can't do.
const EDIT_ACTIONS = new Set(["add", "clear", "fillDown", "fillRight", "readonly"]);

// The sheet tabs, with how many cells each sheet has to fix, a lock on a
// finalized term, and on a blocked one how many changes can't be saved.
const SheetTabs = memo(function SheetTabs({ terms, errorCounts, closedTerms, blocked }) {
    return (
        <TabsList
            variant="line"
            aria-label="Sheets"
            className="h-auto group-data-horizontal/tabs:h-auto"
        >
            {[...terms, { key: "summary", label: "Summary" }].map((item) => {
                const unsaveable = blocked.find((term) => term.key === item.key)?.count;
                // A one-period class keeps today's tab: its bar says "Finalized".
                const isLocked =
                    terms.length > 1 && (closedTerms.includes(item.key) || unsaveable > 0);
                return (
                    <TabsTrigger key={item.key} value={item.key} className="tap:min-h-11">
                        {isLocked && <LockIcon aria-hidden="true" />}
                        {item.label}
                        {isLocked && <span className="sr-only">, finalized</span>}
                        {errorCounts[item.key] > 0 && (
                            <Badge variant="destructive">
                                {errorCounts[item.key]}
                                <span className="sr-only"> cells to fix</span>
                            </Badge>
                        )}
                        {unsaveable > 0 && (
                            <>
                                <Badge variant="destructive" aria-hidden="true">
                                    {unsaveable}
                                </Badge>
                                <span className="sr-only">
                                    , {plural(unsaveable, "change")} can&apos;t be saved
                                </span>
                            </>
                        )}
                    </TabsTrigger>
                );
            })}
        </TabsList>
    );
});

// What a cell's own menu holds, worked out only while it's open. cell: the one
// it was opened on. itemsOf(cell): [{ label, onSelect, destructive, note }].
function CellMenu({ cell, itemsOf }) {
    return (
        <ContextMenuGroup>
            {itemsOf(cell).map((item) =>
                item.note ? (
                    <ContextMenuLabel key={item.label} className="max-w-56 font-normal">
                        {item.label}
                    </ContextMenuLabel>
                ) : (
                    <ContextMenuItem
                        key={item.label}
                        variant={item.destructive ? "destructive" : "default"}
                        onClick={item.onSelect}
                    >
                        {item.label}
                    </ContextMenuItem>
                ),
            )}
        </ContextMenuGroup>
    );
}

// Tells the class's page how many changes each term hasn't saved, once they're
// counted. The page is drawn again after the sheet shows what was typed
// (T-JM-200). The counts are compared as text, so the page isn't told of equal
// ones again, which would draw it on every change.
function UnsavedReport({ counts, onChange }) {
    const text = JSON.stringify(counts);
    useEffect(() => {
        startTransition(() => onChange(JSON.parse(text)));
    }, [text, onChange]);
    return null;
}

// Puts the focus on the first thing in an area that takes it, passing what the
// screen's width hides. Says whether anything did.
function focusFirst(area) {
    const found = area?.querySelectorAll("button:not([disabled]), input, [tabindex='0']") ?? [];
    return [...found].some((item) => {
        item.focus();
        return document.activeElement === item;
    });
}

// Where the focus goes back to: the sheet's chosen cell. The Summary sheet has
// none, so there it's the button that hides the bar.
function sheetTarget(sheetArea, barArea) {
    return (
        sheetArea?.querySelector('[role="grid"] [tabindex="0"]') ??
        barArea?.querySelector("[data-bar-toggle]")
    );
}

// Puts the focus there, without scrolling to it.
function focusSheet(sheetArea, barArea) {
    sheetTarget(sheetArea, barArea)?.focus({ preventScroll: true });
}

// schoolClass: the class, with its rule, tasks and course outcomes.
// fullScreen and onFullScreenChange(on): the record in full screen (T-JM-96).
// onOpenPart(tab): opens another part of the class from full screen.
// questions: the students' questions about their scores (§16), once loaded.
// readOnly: the class is finalized. closedTerms: the keys of the finalized
// terms. onUnsavedChange(counts): how many changes
// aren't saved in each term (countChangesByTerm). onRefused(): a save was
// refused because the class was finalized meanwhile; what was typed stays.
// onClassChange(class): the class has another rule (an import, §12).
export function ClassRecord(props) {
    const { schoolClass } = props;
    const [searchParams, setSearchParams] = useSearchParams();
    const terms = getClassTerms(schoolClass.gradingPeriods);
    const termParam = searchParams.get("term");
    const isSheet = termParam === "summary" || terms.some((term) => term.key === termParam);
    const settings = schoolClass.attendance;
    const rosterRead = useApiData(["roster", schoolClass.id], (signal) =>
        fetchRoster(schoolClass.id, { signal }),
    );
    const changesRead = useApiData(["score-changes", schoolClass.id], (signal) =>
        fetchClassScoreChanges(schoolClass.id, { signal }),
    );
    const attendanceRead = useApiData(settings ? ["attendance", schoolClass.id] : null, (signal) =>
        fetchAttendance(schoolClass.id, { signal }),
    );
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
    return (
        <LoadedRecord
            {...props}
            terms={terms}
            sheet={isSheet ? termParam : getOpeningTerm(terms, schoolClass.tasks)}
            onSheetChange={(value) =>
                setSearchParams({ tab: "scores", term: value }, { replace: true })
            }
            roster={roster}
            sessions={sessions ?? NONE}
            changes={changesRead.data ?? NONE}
        />
    );
}

// The record once it has loaded. terms: the class's. sheet: the open one, a
// term's key or "summary". roster, sessions (the class's, with their marks) and
// changes (to its scores) as the API gives them.
function LoadedRecord({
    schoolClass,
    terms,
    sheet,
    onSheetChange,
    roster,
    sessions,
    changes,
    fullScreen = false,
    onFullScreenChange = () => {},
    onOpenPart = () => {},
    readOnly = false,
    closedTerms = NONE,
    onUnsavedChange = () => {},
    onRefused = () => {},
    onClassChange = () => {},
    questions,
}) {
    const settings = schoolClass.attendance;
    // "CS301 BSCS-3A"
    const className = `${schoolClass.subjectCode} ${schoolClass.programSection}`;
    // Nothing on the shown sheet can be changed.
    const isSheetClosed = readOnly || closedTerms.includes(sheet);
    // What it says when something is tried on it.
    const closedMessage =
        isSheetClosed &&
        (readOnly ? CLOSED_MESSAGE : sayClosed(terms.filter((term) => term.key === sheet)));
    const [edits, setEdits] = useState(EMPTY_EDITS);
    // The terms the last save was refused for, until the next one or until
    // closedTerms changes: { terms, of: closedTerms }.
    const [refusal, setRefusal] = useState(null);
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
    // The dialog that's open (RecordDialogs), or null.
    const [dialog, setDialog] = useState(null);
    const [itemsRow, setItemsRow] = useStoredChoice(ITEMS_ROW_KEY, ["above", "below"]);
    const [collapsed, toggleCollapsed] = useStoredSet(COLLAPSED_KEY);
    const [widths, setWidth] = useColumnWidths(schoolClass.id);
    const [bar, setBar] = useStoredChoice(BAR_KEY, ["shown", "hidden"]);
    const isBarHidden = bar === "hidden";
    // Undo and redo (T-JM-88): the edits before each change, and those undone.
    const [past, setPast] = useState([]);
    const [future, setFuture] = useState([]);
    // The grid (T-JM-96): each sheet's selection, kept by student and column;
    // the cell being edited ({ cell, text, mode, bar }: bar when typed in the
    // bar's field); each sheet's one-off row order and the sort that gave it.
    const [selections, setSelections] = useState({});
    const [cellEdit, setCellEdit] = useState(null);
    const [orders, setOrders] = useState({});
    const [sorts, setSorts] = useState({});
    const [menuCell, setMenuCell] = useState(null);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const [extendNext, setExtendNext] = useState(false);
    const [announcement, setAnnouncement] = useState("");
    // The bar, or the sheet's corner while it's hidden; the bar's cell part.
    const barRef = useRef(null);
    const barCellRef = useRef(null);
    const barInputRef = useRef(null);
    const hasDiscardedTerm = useRef(false);
    const sheetRef = useRef(null);
    const statusRef = useRef(null);
    // How the bar was last hidden or shown, until the focus is put right.
    const barToggled = useRef(null);
    const hadChanges = useRef(false);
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
    // the Save button's, set below once the record has loaded. An import that has
    // read its file asks by itself (§12).
    const unsaved = { count: 0 };
    // Import from a file (§12), while any term can be changed. It waits in memory
    // while the professor makes a rule from its file (T-JM-226), and goes on once the
    // address says which one.
    const location = useLocation();
    const navigate = useNavigate();
    const rulesPath = useRulesPath();
    const [resumed] = useState(() => {
        const held = getHeldImport(location.state?.importId);
        return held ? { ...held, savedRule: location.state.rule ?? null } : null;
    });
    const importing = useRecordImport(
        setStatus,
        () => focusSheet(sheetRef.current, barRef.current),
        resumed,
    );
    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) =>
            (unsaved.count > 0 || importing.hasFile) &&
            currentLocation.pathname !== nextLocation.pathname &&
            !nextLocation.state?.importId,
    );
    const isLeavingPage = blocker.state === "blocked";
    const save = useApiAction((payload) => saveRecord(schoolClass.id, payload));
    // Download as Excel (§12) is open.
    const [isDownloading, setIsDownloading] = useState(false);
    const canImport = !readOnly && terms.some(({ key }) => !closedTerms.includes(key));
    const reviewTerms = useMemo(() => getReviewTerms(schoolClass), [schoolClass]);

    // What the sheets are made from, each part kept until what it's made from
    // changes, so typing a score works out only what that score changes.
    const rule = schoolClass.rule;
    const outcomes = schoolClass.courseOutcomes ?? NONE;
    const { tasks: taskEdits, newTasks, deletedTasks, newSessions, deletedSessions } = edits;
    const classTasks = useMemo(
        () =>
            answered.tasksOf === schoolClass.tasks
                ? mergeById(schoolClass.tasks, answered.tasks, answered.deletedTasks)
                : schoolClass.tasks,
        [schoolClass.tasks, answered],
    );
    const savedCells = useMemo(
        () => ({
            ...getSavedCells(roster),
            ...(answered.rosterOf === roster ? answered.cells : {}),
        }),
        [roster, answered],
    );
    const recordTasks = useMemo(
        () => getRecordTasks(classTasks, { tasks: taskEdits, newTasks, deletedTasks }),
        [classTasks, taskEdits, newTasks, deletedTasks],
    );
    const rosterIds = useMemo(() => roster.map((entry) => entry.id), [roster]);
    const savedErrors = useMemo(
        () => getSavedCellErrors(recordTasks, rosterIds, savedCells),
        [recordTasks, rosterIds, savedCells],
    );
    const browserErrors = useMemo(
        () => getRecordErrors(recordTasks, rosterIds, edits, savedCells, savedErrors),
        [recordTasks, rosterIds, edits, savedCells, savedErrors],
    );
    // Attendance (T-JM-87): the sessions and marks, saved and typed.
    const savedSessions = useMemo(() => {
        const fromAnswer = answered.attendanceOf === sessions;
        return mergeById(
            sessions,
            fromAnswer ? answered.sessions : [],
            fromAnswer ? answered.deletedSessions : [],
        );
    }, [sessions, answered]);
    const savedMarks = useMemo(
        () => ({
            ...getSavedMarks(savedSessions),
            ...(answered.attendanceOf === sessions ? answered.marks : {}),
        }),
        [savedSessions, sessions, answered],
    );
    const recordSessions = useMemo(
        () => getRecordSessions(savedSessions, { newSessions, deletedSessions }),
        [savedSessions, newSessions, deletedSessions],
    );
    const browserAttendance = useMemo(
        () =>
            settings ? getAttendanceErrors(recordSessions, edits, settings) : NO_ATTENDANCE_ERRORS,
        [recordSessions, edits, settings],
    );
    const errors = useMemo(() => {
        // A used name is marked as it's typed; a task's other messages wait for Save.
        const taskErrors = attempted ? browserErrors.tasks : browserErrors.repeated;
        const refs = new Set([...Object.keys(taskErrors), ...Object.keys(apiErrors.tasks)]);
        return {
            tasks: Object.fromEntries(
                [...refs].map((ref) => [ref, { ...taskErrors[ref], ...apiErrors.tasks[ref] }]),
            ),
            cells: { ...browserErrors.cells, ...apiErrors.cells },
            sessions: {
                ...(attempted ? browserAttendance.sessions : {}),
                ...apiErrors.sessions,
            },
            marks: { ...browserAttendance.marks, ...apiErrors.marks },
        };
    }, [attempted, browserErrors, browserAttendance, apiErrors]);
    const errorCounts = useMemo(() => {
        const counts = countErrorsByTerm(errors, recordTasks);
        const attendance = countAttendanceErrorsByTerm(errors, recordSessions);
        Object.entries(attendance).forEach(([term, n]) => {
            counts[term] = (counts[term] ?? 0) + n;
        });
        return counts;
    }, [errors, recordTasks, recordSessions]);
    const payload = useMemo(
        () => ({
            ...getRecordPayload(recordTasks, edits, savedCells, reason),
            ...(settings ? getAttendancePayload(recordSessions, edits, savedMarks, settings) : {}),
        }),
        [recordTasks, edits, savedCells, reason, settings, recordSessions, savedMarks],
    );
    const changeCount = countChanges(payload);
    unsaved.count = changeCount;
    const termCounts = useMemo(
        () => countChangesByTerm(payload, recordTasks, recordSessions),
        [payload, recordTasks, recordSessions],
    );

    // The terms whose unsaved changes can't be saved, as { key, label, count }. A
    // class finalized as a whole keeps today's Discard changes instead. What the
    // payload leaves out, a mark that can't be read or a new session without a
    // date, counts too: its cell can't be fixed on a closed sheet.
    const refused = refusal?.of === closedTerms ? refusal.terms : NONE;
    const blocked = useMemo(() => {
        if (readOnly || (!closedTerms.length && !refused.length)) return NONE;
        const undated = recordSessions.filter((item) => !item.session && !item.heldOn);
        const unsent = countAttendanceErrorsByTerm(
            {
                sessions: Object.fromEntries(undated.map((item) => [item.ref, true])),
                marks: browserAttendance.marks,
            },
            recordSessions,
        );
        const found = terms
            .filter(({ key }) => closedTerms.includes(key) || refused.includes(key))
            .map(({ key, label }) => ({
                key,
                label,
                count: (termCounts[key] ?? 0) + (unsent[key] ?? 0),
            }))
            .filter(({ count }) => count > 0);
        // One empty list, so the sheet tabs aren't drawn again for it.
        return found.length ? found : NONE;
    }, [readOnly, terms, closedTerms, refused, termCounts, recordSessions, browserAttendance]);

    // Hiding or showing the bar takes its button away with it. After a click
    // the typing goes on in the chosen cell; after a key the focus stays on the
    // button. What still shows keeps the focus, such as a cell being typed into.
    useEffect(() => {
        const how = barToggled.current;
        barToggled.current = null;
        if (!how) return;
        const active = document.activeElement;
        // The bar's field is still on the page where a computer's screen hides it.
        const isFieldGone =
            barCellRef.current?.contains(active) && active.getClientRects().length === 0;
        if (active && active !== document.body && !isFieldGone) return;
        const button = how.byKey && barRef.current?.querySelector("[data-bar-toggle]");
        if (button) button.focus();
        else focusSheet(sheetRef.current, barRef.current);
    }, [isBarHidden]);

    // Once everything is saved, the corner's Save and the reason go, and the
    // focus with them.
    useEffect(() => {
        if (hadChanges.current && !changeCount && document.activeElement === document.body) {
            focusSheet(sheetRef.current, barRef.current);
        }
        hadChanges.current = changeCount > 0;
    }, [changeCount]);

    // How many changes each score has, and which have a question that waits (§16).
    const changeCounts = useMemo(() => {
        const counts = new Map();
        changes.forEach((change) => {
            const key = cellKey(change.enrolmentId, change.taskId);
            counts.set(key, (counts.get(key) ?? 0) + 1);
        });
        return counts;
    }, [changes]);
    const asked = useMemo(
        () =>
            new Set(
                (questions ?? [])
                    .filter((question) => question.status === "sent")
                    .map((question) => cellKey(question.enrolmentId, question.taskId)),
            ),
        [questions],
    );
    // from: what an undo goes back to.
    function keep(next, from = edits) {
        setPast((current) => [...current, from].slice(-200));
        setFuture([]);
        setEdits(next);
    }

    // A change on the shown sheet, which a closed one refuses, saying why. Only
    // a value typed before it closed goes around this. Says whether it was made.
    function commit(next, from = edits) {
        if (isSheetClosed) {
            setStatus(closedMessage);
            return false;
        }
        keep(next, from);
        return true;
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

    // Clears the save's message and an edited cell's API error: { tasks: ref,
    // cells: key, sessions: ref, marks: key }.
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
        if (commit(next, typed)) setStatus("");
        return key;
    }

    function discard() {
        setEdits(EMPTY_EDITS);
        forgetHistory();
        setApiErrors(NO_ERRORS);
        setAttempted(false);
        setReason("");
        setStatus("");
        setDialog(null);
    }

    // Removes one term's changes, also from Undo and Redo.
    function discardTerm(term) {
        const left = dropTermHistory({ past, edits, future }, term, recordTasks, recordSessions);
        setPast(left.past);
        setEdits(left.edits);
        setFuture(left.future);
        setApiErrors((current) => dropTermErrors(current, term, recordTasks, recordSessions));
        if (term === sheet) setCellEdit(null);
        hasDiscardedTerm.current = true;
        setStatus(`${terms.find((item) => item.key === term).label} changes discarded.`);
        setDialog(null);
    }

    // Once a term's changes are discarded its button is gone, so the focus goes
    // back to the sheet.
    function discardFocus() {
        if (!hasDiscardedTerm.current) return true;
        hasDiscardedTerm.current = false;
        return sheetTarget(sheetRef.current, barRef.current) ?? true;
    }

    // Import from a file: unsaved changes are saved or discarded first. One that was
    // still being typed is among them, because leaving its cell keeps it.
    const startImport = () => importing.start(changeCount > 0);

    // What an import gives becomes unsaved changes, in one step for Undo. They can
    // be for other terms than the sheet on the screen, so a closed one is no
    // reason to refuse them.
    function handleImport({ edits: imported, counts, terms: changed }) {
        keep(imported);
        importing.close();
        if (!changed.includes(sheet)) onSheetChange(changed[0]);
        const added = [
            counts.scores && plural(counts.scores, "score"),
            counts.newTasks && plural(counts.newTasks, "new task"),
            counts.changedTasks && plural(counts.changedTasks, "changed task"),
            counts.newSessions && plural(counts.newSessions, "date"),
            counts.marks && plural(counts.marks, "attendance mark"),
        ].filter(Boolean);
        setStatus(`Imported ${formatList(added)}. Check them, then save.`);
    }

    // Opens the rule editor with a rule from the import's file. The address of this
    // page keeps which import it was, so the browser's Back button finds it too.
    async function makeRule({ start, pending }) {
        const path = `${location.pathname}${location.search}`;
        const importId = holdImport({ ...pending, path, className });
        await navigate(path, { replace: true, state: { importId } });
        navigate(`${rulesPath}/new`, { state: { start, importId } });
    }

    // Says whether everything is saved.
    async function handleSave() {
        if (readOnly) {
            setStatus(CLOSED_MESSAGE);
            return false;
        }
        setStatus("");
        setRefusal(null);
        // Changes to a term already known to be finalized aren't sent.
        const closedChanges = blocked.filter(({ key }) => closedTerms.includes(key));
        if (closedChanges.length) {
            setStatus(sayNothingSaved(closedChanges));
            return false;
        }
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
            return false;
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
            return true;
        }
        if (!result.error) return false;
        if (result.error.status === 403) {
            const { terms: names, message } = result.error;
            if (names) setRefusal({ terms: names, of: closedTerms });
            setStatus(
                names ? sayNothingSaved(terms.filter(({ key }) => names.includes(key))) : message,
            );
            onRefused();
            return false;
        }
        if (result.error.status === 409 && result.error.current) {
            const newerTasks = result.error.current.tasks ?? [];
            const newerCells = cellsFrom(result.error.current.scores ?? []);
            const newerMarks = marksFrom(result.error.current.marks ?? []);
            const same = answered.tasksOf === schoolClass.tasks && answered.rosterOf === roster;
            const sameSessions = answered.attendanceOf === sessions;
            setAnswered({
                ...answered,
                tasksOf: schoolClass.tasks,
                rosterOf: roster,
                attendanceOf: sessions,
                tasks: [...(same ? answered.tasks : []), ...newerTasks],
                cells: { ...(same ? answered.cells : {}), ...newerCells },
                sessions: sameSessions ? answered.sessions : [],
                deletedSessions: sameSessions ? answered.deletedSessions : [],
                marks: { ...(sameSessions ? answered.marks : {}), ...newerMarks },
            });
            setEdits((current) => {
                let next = current;
                newerTasks.forEach((task) => {
                    // A task deleted here but changed elsewhere is no longer deleted.
                    next = restoreTask(dropTaskEdits(next, task.id, { fieldsOnly: true }), task.id);
                });
                const scores = { ...next.scores };
                Object.keys(newerCells).forEach((key) => delete scores[key]);
                const marks = { ...next.marks };
                Object.keys(newerMarks).forEach((key) => delete marks[key]);
                return { ...next, scores, marks };
            });
            setApiErrors({
                ...NO_ERRORS,
                tasks: Object.fromEntries(
                    newerTasks.map((task) => [task.id, { title: CHANGED_CELL }]),
                ),
                cells: Object.fromEntries(
                    Object.keys(newerCells).map((key) => [key, CHANGED_CELL]),
                ),
                marks: Object.fromEntries(
                    Object.keys(newerMarks).map((key) => [key, CHANGED_CELL]),
                ),
            });
            setStatus(Object.keys(newerMarks).length ? MARKS_CHANGED_ELSEWHERE : CHANGED_ELSEWHERE);
            return false;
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
        return false;
    }

    const settingsOfRule = getRuleSettings(rule);
    const meeting = useMemo(
        () =>
            settings
                ? nextMeeting(
                      recordSessions.map((item) => item.heldOn).filter(Boolean),
                      manilaToday(),
                  )
                : null,
        [settings, recordSessions],
    );
    const zeroNote = settingsOfRule.emptyTasks === "zero" ? ZERO_NOTE : null;
    const colors = useMemo(() => getCriterionColors(ruleToTree(rule)), [rule]);

    // The active term's sheet: its columns, its rows in the order shown (by
    // name, or as the last sort left them), and its grid.
    const isTerm = sheet !== "summary";
    const termLabel = terms.find((item) => item.key === sheet)?.label ?? "";
    const columns = useMemo(
        () => (isTerm ? getSheetColumns(rule, recordTasks, sheet, collapsed, { readOnly }) : null),
        [isTerm, rule, recordTasks, sheet, collapsed, readOnly],
    );
    const termSessions = useMemo(
        () => recordSessions.filter((item) => item.term === sheet),
        [recordSessions, sheet],
    );
    const order = orders[sheet];
    const rowIds = useMemo(
        () =>
            applyOrder(sortRows(roster, { by: "name", descending: false }), order).map(
                (entry) => entry.id,
            ),
        [roster, order],
    );
    const withOutcomes = outcomes.length > 0;
    const layout = useMemo(
        () =>
            columns &&
            getGridLayout({
                columns,
                sessions: settings
                    ? [...termSessions, ...(readOnly ? [] : [{ placeholder: true }])]
                    : null,
                rowIds,
                itemsBelow: itemsRow === "below",
                withOutcomes,
                readOnly: isSheetClosed,
                // A closed sheet of an open class keeps its + columns, which say why.
                showsAdd: !readOnly,
            }),
        [columns, settings, termSessions, readOnly, isSheetClosed, rowIds, itemsRow, withOutcomes],
    );
    const { entries, rows } = useRecordRows({
        roster,
        rowIds,
        layout,
        sheetColumns: columns,
        term: sheet,
        rule,
        recordTasks,
        edits,
        errors,
        savedCells,
        savedMarks,
        sessions: termSessions,
        settings,
        changeCounts,
        asked,
    });
    const rowById = useMemo(() => new Map(rows.map((row) => [row.id, row])), [rows]);
    const headings = useMemo(
        () =>
            layout &&
            getHeadingCells({
                columns: layout.columns,
                errors,
                readOnly: isSheetClosed,
                termLabel,
                addLabel: (column) =>
                    getAddLabel(column, { recordTasks, rule, term: sheet, meeting }),
            }),
        [layout, errors, isSheetClosed, termLabel, recordTasks, rule, sheet, meeting],
    );
    const chosen = selections[sheet] ?? null;
    const selection = useMemo(
        () => (layout ? keepSelection(layout, chosen) : null),
        [layout, chosen],
    );
    const focus = selection?.focus ?? null;
    const canFind = isTerm && rows.length > 0;
    const find = useFindStudent(rows, {
        onGoTo: goToStudent,
        onClose: () => focusSheet(sheetRef.current, barRef.current),
    });
    const columnOf = (key) => layout.columns[layout.columnAt.get(key)];
    // Every student counts in the footer, so it follows right after the score
    // that was typed instead of holding it up (T-JM-200).
    const countedEntries = useDeferredValue(entries);
    const footers = useMemo(
        () =>
            isTerm
                ? {
                      pass: getPassSummary(countedEntries, rule, sheet),
                      outcomes: getOutcomeFooters(
                          countedEntries,
                          rule,
                          outcomes,
                          sheet,
                          terms.map((term) => term.key),
                      ),
                  }
                : null,
        [isTerm, countedEntries, rule, sheet, outcomes, terms],
    );

    const keyOf = (cell) => cellKey(cell.row, columnOf(cell.column).ref);
    const taskOf = (cell) => columnOf(cell.column).source.recordTask;
    const sessionLabel = (session) =>
        session.heldOn ? formatSessionDate(session.heldOn) : "the new session";

    // What a cell shows (lib/recordCells.js), or undefined.
    const cellAt = ({ row, column }) =>
        typeof row === "number" ? rowById.get(row)?.cells[column] : headings?.[row]?.[column];
    // A cell's text, as the sheet shows it and as Copy copies it.
    function read(cell) {
        if (cellEdit?.bar && sameCell(cellEdit.cell, cell)) return cellEdit.text;
        return cellAt(cell)?.text ?? "";
    }

    // A cell's name, for its text box and the screen reader.
    function labelOf(cell) {
        const column = columnOf(cell.column);
        const kind = cellKind(layout, cell);
        const name = typeof cell.row === "number" ? rowById.get(cell.row).name : "";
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

    // Where a cell is, for the bar.
    function placeOf(cell) {
        if (!cell) return null;
        const column = columnOf(cell.column);
        const kind = cellKind(layout, cell);
        const name = typeof cell.row === "number" ? rowById.get(cell.row).name : null;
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
        if (kind === "add") return cellAt(cell).label;
        if (kind === "folded") return `${column.source?.leafName ?? "Computed"} · hidden`;
        const heading = read({ row: "title", column: cell.column });
        return name ? `${name} · ${heading} · worked out from the scores` : heading;
    }

    const errorOf = (cell) => cellAt(cell)?.error ?? "";
    const historyOf = (cell) => cellAt(cell)?.changes ?? 0;
    const hasQuestion = (cell) => Boolean(cellAt(cell)?.question);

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
        if (next !== edits && !commit(next)) return false;
        setStatus(message);
        return true;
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
        if (isSheetClosed) return;
        setStatus("");
        find.close();
        setCellEdit({ cell, text, mode, bar: false });
    }

    // The record with what's being typed in it. A press on a + column keeps the
    // typing and adds in the same event, before "edits" has it (T-JM-208).
    function typedEdits() {
        if (!cellEdit || cellEdit.text === typedText(cellEdit.cell)) return edits;
        return writeCell(edits, cellEdit.cell, cellEdit.text);
    }

    // Keeps what was typed (one undo step) and moves the chosen cell. It's kept
    // on a sheet that closed while it was typed too, never dropped silently.
    function commitEdit(move) {
        const typed = typedEdits();
        if (typed !== edits) {
            keep(typed);
            setStatus(isSheetClosed ? closedMessage : "");
        }
        setCellEdit(null);
        if (move && !move.out) select({ anchor: move, focus: move });
    }

    // What an editable cell holds now, without a draft being typed.
    const typedText = (cell) => cellAt(cell)?.text ?? "";

    // "+": the group's next task, with its last number of items, whose Number
    // of items cell is chosen (spec §11).
    const groupTasks = (column, tasks) =>
        tasks.filter((item) => item.term === sheet && item.criterionKey === column.leafId);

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
        next = editTask(
            next,
            key,
            "title",
            getNextTitle(source, { recordTasks: tasks, rule, term: sheet }),
        );
        if (last?.maxText) next = editTask(next, key, "maxScore", String(last.maxText));
        if (!commit(next, typed)) return;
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
        if (!writeCells(fillTargets(layout, selection, direction, read))) return;
        setAnnouncement(direction === "down" ? "Filled down." : "Filled right.");
    }

    // The selection's square was dragged to a cell (T-JM-202). What's typed in
    // the bar's field and not entered yet is kept with it, as one undo step.
    function fillToCell(to) {
        // Closed while it was dragged: what's typed in the bar stays in its field.
        if (isSheetClosed) {
            setStatus(closedMessage);
            return;
        }
        const { selection: filled, changes, folded } = fillTo(layout, selection, to, read);
        if (folded) setStatus(pasteMessage({ hiddenGroup: folded, leftOver: 0 }, "fill"));
        if (!changes.length) return;
        const typed = cellEdit ? [{ cell: cellEdit.cell, value: cellEdit.text }] : [];
        setCellEdit(null);
        writeCells([...typed, ...changes]);
        select(filled);
        setAnnouncement(`Filled ${plural(changes.length, "cell")}.`);
    }

    function clearCells(cells) {
        return writeCells(cells.map((cell) => ({ cell, value: "" })));
    }

    function clearSelection() {
        if (!selection) return;
        const { cells } = selectionTargets(layout, selection);
        if (!clearCells(cells)) return;
        setAnnouncement(`Cleared ${plural(cells.length, "cell")}.`);
    }

    // Find a student came to one (T-JM-202): their cell in the chosen cell's
    // column, or their first score when no student has a cell there.
    function goToStudent(id) {
        const here = { row: id, column: focus?.column };
        const cell = cellKind(layout, here) ? here : { row: id, column: firstCell(layout).column };
        setSelections((current) => ({ ...current, [sheet]: { anchor: cell, focus: cell } }));
    }

    function openFind() {
        if (cellEdit) commitEdit(null);
        find.open();
    }

    function sortSheet(sort) {
        // From name order, so students with the same grade stay in it.
        const byName = sortRows(rows, { by: "name", descending: false });
        setOrders((current) => ({ ...current, [sheet]: sortOrder(byName, sort) }));
        setSorts((current) => ({ ...current, [sheet]: sort }));
        setSelections((current) => ({ ...current, [sheet]: afterSort(selection) }));
    }

    function handleAction(action, cell) {
        const column = columnOf(cell.column);
        if (isSheetClosed && EDIT_ACTIONS.has(action)) setStatus(closedMessage);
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
        else if (action === "editInBar") {
            if (!isSheetClosed) barInputRef.current?.focus();
            else sayIfSheetClosed();
        } else if (action === "edit") sayIfSheetClosed();
    }

    // Starting to type where a finalized term's sheet takes nothing. A class
    // finalized as a whole stays silent, as before.
    function sayIfSheetClosed() {
        if (isSheetClosed && !readOnly) setStatus(closedMessage);
    }

    // Fit to name (T-JM-203): the column is as wide as its name needs, or as its
    // widest score or student's name does.
    function fitColumn(key) {
        const heading = sheetRef.current.querySelector(
            `[data-cell="${cellId({ row: "title", column: key })}"]`,
        );
        const texts = [
            headings.title[key].text,
            headings.items[key].text,
            ...rows.map((row) => row.cells[key].text),
        ];
        setWidth(key, getFittingWidth(heading, texts));
    }

    // A heading's menu (the ▾, right-click, Shift+F10).
    function menuItems(cell) {
        const column = columnOf(cell.column);
        // Its column is gone: a menu left open, or closing, as a task is deleted.
        if (!column) return [];
        const kind = cellKind(layout, cell);
        const sortItems = (by, [first, second]) => [
            { label: first, onSelect: () => sortSheet({ by, descending: false }) },
            { label: second, onSelect: () => sortSheet({ by, descending: true }) },
        ];
        const widthItems = [
            { label: "Fit to name", onSelect: () => fitColumn(cell.column) },
            ...(widths[cell.column]
                ? [{ label: "Reset width", onSelect: () => setWidth(cell.column, null) }]
                : []),
        ];
        if (kind === "label" && cell.row === "title") {
            return [...sortItems("name", ["Sort A to Z", "Sort Z to A"]), ...widthItems];
        }
        if (kind === "title" && column.kind === "task") {
            const task = taskOf(cell);
            const hide = {
                label: `Hide the ${column.source.leafName} columns`,
                onSelect: () => toggleCollapsed(column.source.leafId),
            };
            if (isSheetClosed) {
                return [
                    { label: "Select column", onSelect: () => handleAction("selectColumn", cell) },
                    ...widthItems,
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
                { label: "Edit details…", onSelect: () => setDialog({ kind: "editTask", task }) },
                { label: "Fill empty cells with 0", onSelect: () => fillZero(column) },
                ...(zeroNote ? [{ label: zeroNote, note: true }] : []),
                { label: "Select column", onSelect: () => handleAction("selectColumn", cell) },
                ...widthItems,
                hide,
                {
                    label: "Delete task…",
                    onSelect: () => askToDelete(task.task),
                    destructive: true,
                },
            ];
        }
        if (
            !isSheetClosed &&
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
                          onSelect: () => setDialog({ kind: "deleteSession", session }),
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
            const onlyCopy = isSheetClosed && columnOf(cell.column).kind === "session";
            return onlyCopy ? [copyItem] : menuItems(cell);
        }
        const history = historyOf(cell);
        return [
            ...(isSheetClosed ? [] : [{ label: "Cut", onSelect: cutButton }]),
            copyItem,
            ...(isSheetClosed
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
        const key = keyOf(cell);
        setDialog({
            kind: "history",
            title: taskOf(cell).title,
            name: rowById.get(cell.row).name,
            changes: changes.filter((change) => cellKey(change.enrolmentId, change.taskId) === key),
        });
    }

    // Deleting a task asks first, saying what goes with it.
    function askToDelete(task) {
        const scores = Object.entries(savedCells).filter(
            ([key, cell]) => key.endsWith(`:${task.id}`) && cell.saved !== null,
        ).length;
        setDialog({ kind: "deleteTask", task, scores, questions: questionsLost(task.id) });
    }

    // A task's details wait for Save, as one undoable change.
    function saveDetails(ref, fields) {
        let next = editTask(edits, ref, "title", fields.title);
        next = editTask(next, ref, "description", fields.description ?? "");
        next = editTask(next, ref, "maxScore", String(fields.maxScore));
        setDialog(null);
        if (commit(next)) clearMessages({ tasks: ref });
    }

    function commitDelete(next) {
        if (commit(next)) setStatus("");
        setDialog(null);
    }

    // "Fill empty cells with 0", from a task's menu: as unsaved changes.
    function fillZero(column) {
        let next = edits;
        roster.forEach((entry) => {
            const key = cellKey(entry.id, column.ref);
            if (!getCellText(edits, savedCells, key).trim()) next = editScore(next, key, "0");
        });
        if (commit(next)) setStatus("");
    }

    // A block copied from Excel or Google Sheets, pasted from the chosen cell
    // (spec §11): one value per task, past the + columns; never into hidden
    // columns; what didn't fit is counted.
    function pasteText(text) {
        if (!focus) return;
        if (isSheetClosed) {
            setStatus(closedMessage);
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
            // On a sheet that closed meanwhile the block is refused, and what's
            // in the box is kept.
            if (isSheetClosed) {
                event.preventDefault();
                commitEdit(null);
                return;
            }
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
    const bounds = selection && boundsOf(layout, selection);
    const blockSize = bounds
        ? (bounds.bottom - bounds.top + 1) * (bounds.right - bounds.left + 1)
        : 0;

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

    // Clears onto the changes as they are when it's called, not when it was asked.
    const later = useStableHandlers({ clearCells });

    // Cut copies and clears at once, as one undo step (spec §11, T-JM-202).
    function handleCut(event) {
        if (cellEdit || !selection) return;
        if (isSheetClosed) {
            event.preventDefault();
            setStatus(closedMessage);
            return;
        }
        handleCopy(event);
        clearSelection();
        setAnnouncement(`Cut ${plural(blockSize, "cell")}.`);
    }

    async function cutButton() {
        if (!selection) return;
        if (cellEdit) commitEdit(null);
        const { cells } = selectionTargets(layout, selection);
        try {
            await navigator.clipboard.writeText(tsv());
        } catch {
            // Nothing is cleared that wasn't copied.
            setStatus("This browser didn't let CompUGrade cut. Use Ctrl+X instead.");
            return;
        }
        if (!later.clearCells(cells)) return;
        setAnnouncement(`Cut ${plural(blockSize, "cell")}.`);
    }

    // Keys for the whole record: undo and redo (except in a field outside the
    // sheet, which undoes its own typing), Ctrl+S, Ctrl+/, Ctrl+F,
    // Ctrl+Shift+F, Esc and F6.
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
        if (event.key === "Escape" && inRecord && find.field && !cellEdit) {
            event.preventDefault();
            find.field.onClose();
            return;
        }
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
            requestAnimationFrame(() => barRef.current?.querySelector("[data-save]")?.click());
            return;
        }
        if (key === "/") {
            event.preventDefault();
            setShortcutsOpen((open) => !open);
            return;
        }
        if (key === "f" && event.shiftKey) {
            event.preventDefault();
            toggleBar();
            return;
        }
        // The Summary sheet draws every row, so there the browser's Find works.
        if (key === "f" && !event.altKey && inRecord && canFind) {
            event.preventDefault();
            openFind();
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

    function toggleBar({ byKey = false } = {}) {
        // What was typed in the bar's field is kept as the field goes.
        if (cellEdit?.bar) commitEdit(null);
        barToggled.current = { byKey };
        setBar(isBarHidden ? "shown" : "hidden");
    }

    // F6: the bar's buttons, its cell, the sheet and the status bar in turn,
    // passing what's hidden.
    function moveBetweenAreas(step) {
        const areas = [barRef, barCellRef, sheetRef, statusRef]
            .map((ref) => ref.current)
            .filter(Boolean);
        // The last one, because the bar holds its cell part.
        const at = areas.findLastIndex((area) => area.contains(document.activeElement));
        const from = at === -1 && step === -1 ? 0 : at;
        for (let moves = 1; moves <= areas.length; moves += 1) {
            const next = areas[(from + step * moves + areas.length * 2) % areas.length];
            const cell =
                next === sheetRef.current && next.querySelector('[role="grid"] [tabindex="0"]');
            if (cell) {
                cell.focus();
                return;
            }
            if (focusFirst(next)) return;
        }
    }

    const barCell = isTerm ? focus : null;
    const barCellKind = barCell && cellKind(layout, barCell);
    const isBarCellEditable = Boolean(barCell) && isEditable(layout, barCell);
    // The reason shows while the save changes a saved score (§5).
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

    // What the parts around the sheet can do. The same functions every time, so
    // choosing a cell or typing doesn't draw those parts again.
    const act = useStableHandlers({
        save: handleSave,
        toggleBar,
        askToDiscard: () => setDialog({ kind: "discard" }),
        askToDiscardTerm: ({ key, label, count }) =>
            setDialog({ kind: "discardTerm", term: key, label, count }),
        discard,
        discardTerm,
        discardFocus,
        undo,
        redo,
        findStudent: openFind,
        copy: copyButton,
        cut: cutButton,
        clear: clearSelection,
        fillDown: () => fill("down"),
        fillRight: () => fill("right"),
        selectToHere: () => setExtendNext((current) => !current),
        placeItemsRow: setItemsRow,
        setWidth,
        fitColumn,
        toggleFullScreen: () => onFullScreenChange(!fullScreen),
        startImport,
        startDownload: () => setIsDownloading(true),
        openPart: (part) => {
            if (cellEdit) commitEdit(null);
            onOpenPart(part);
        },
        stay: () => blocker.reset?.(),
        leave: () => blocker.proceed?.(),
        closeDialog: () => setDialog(null),
        saveDetails,
        deleteTask: (id) => commitDelete(deleteTask(edits, id)),
        deleteSession: (id) => commitDelete(deleteSession(edits, id)),
    });
    const hasSelection = Boolean(selection);
    const canFill = blockSize > 1;
    const { inputRef: findRef } = find;
    const cellTools = useMemo(
        () =>
            isTerm
                ? {
                      isClosed: isSheetClosed,
                      hasSelection,
                      canFill,
                      canFind,
                      findRef,
                      extendNext,
                      onFind: act.findStudent,
                      onSelectToHere: act.selectToHere,
                      onCopy: act.copy,
                      onCut: act.cut,
                      onClear: act.clear,
                      onFillDown: act.fillDown,
                      onFillRight: act.fillRight,
                  }
                : null,
        [isTerm, isSheetClosed, hasSelection, canFill, canFind, findRef, extendNext, act],
    );
    const shortcuts = useMemo(
        () => ({ open: shortcutsOpen, onOpenChange: setShortcutsOpen }),
        [shortcutsOpen],
    );
    const canSave = !readOnly && (changeCount > 0 || save.pending);
    const fullScreenToggle = useMemo(
        () => ({ on: fullScreen, onToggle: act.toggleFullScreen }),
        [fullScreen, act],
    );
    const { subjectCode, programSection } = schoolClass;
    const classMenu = useMemo(
        () =>
            fullScreen && (
                <ClassPartsMenu
                    subjectCode={subjectCode}
                    section={programSection}
                    onOpenPart={act.openPart}
                />
            ),
        [fullScreen, subjectCode, programSection, act],
    );

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-2" onKeyDown={handleRecordKeys}>
            <UnsavedReport counts={termCounts} onChange={onUnsavedChange} />
            <Tabs
                value={sheet}
                onValueChange={(value) => {
                    if (cellEdit) commitEdit(null);
                    find.close();
                    onSheetChange(value);
                }}
                className="min-h-0 flex-1 gap-1"
            >
                {/* The bar and the sheet share one frame, so the button that hides the
                    bar and the one that shows it stand at the same spot. */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card">
                    <RecordBar
                        isHidden={isBarHidden}
                        barRef={barRef}
                        cellRef={barCellRef}
                        cell={
                            isTerm
                                ? {
                                      inputId: `bar-cell-${schoolClass.id}`,
                                      inputRef: barInputRef,
                                      place: placeOf(barCell),
                                      value: !barCell
                                          ? ""
                                          : cellEdit && sameCell(cellEdit.cell, barCell)
                                            ? cellEdit.text
                                            : read(barCell),
                                      isEditable: isBarCellEditable,
                                      isMark: isBarCellEditable && barCellKind === "mark",
                                      type: barCellKind === "date" ? "date" : "text",
                                      selectedCount: blockSize,
                                      stats,
                                      changes: barCell ? historyOf(barCell) : 0,
                                      onChange: (text) => {
                                          find.close();
                                          setCellEdit({
                                              cell: barCell,
                                              text,
                                              mode: "edit",
                                              bar: true,
                                          });
                                      },
                                      onEnter: (shift) =>
                                          commitEdit(enterFrom(layout, barCell, { shift })),
                                      onEscape: () => setCellEdit(null),
                                      onLeave: () => {
                                          // Not a cell's own typing, which takes the
                                          // focus from the field.
                                          if (cellEdit?.bar) commitEdit(null);
                                      },
                                      onShowChanges: () => showChanges(barCell),
                                      onTry:
                                          barCell && isEntry(layout, barCell)
                                              ? sayIfSheetClosed
                                              : undefined,
                                      onMark: (value) => {
                                          writeCells([{ cell: barCell, value }]);
                                          const next = enterFrom(layout, barCell);
                                          select({ anchor: next, focus: next });
                                      },
                                  }
                                : null
                        }
                        changeCount={changeCount}
                        saving={save.pending}
                        readOnly={readOnly}
                        canUndo={past.length > 0}
                        canRedo={future.length > 0}
                        lead={classMenu}
                        cellTools={cellTools}
                        itemsRow={itemsRow}
                        shortcuts={shortcuts}
                        fullScreen={fullScreenToggle}
                        onToggle={act.toggleBar}
                        onSave={act.save}
                        onDiscard={act.askToDiscard}
                        onUndo={act.undo}
                        onRedo={act.redo}
                        onItemsRow={act.placeItemsRow}
                        onImport={canImport ? act.startImport : null}
                        onDownload={act.startDownload}
                    />
                    {canImport && !recordTasks.length && (
                        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-3 py-2">
                            <p className="m-0 type-small text-foreground">
                                Do you have a class record in Excel or Google Sheets?
                            </p>
                            <Button variant="outline" size="sm" onClick={act.startImport}>
                                Import from a file
                            </Button>
                        </div>
                    )}
                    <div
                        className="record-names relative flex min-h-0 flex-1 flex-col"
                        style={
                            isTerm && widths.name
                                ? { "--record-names-chosen": `${widths.name}px` }
                                : undefined
                        }
                    >
                        {isBarHidden && (
                            <RecordCorner
                                cornerRef={barRef}
                                isShort={isTerm && columns.depth === 1}
                                canSave={canSave}
                                changeCount={changeCount}
                                saving={save.pending}
                                shortcuts={shortcuts}
                                onSave={act.save}
                                onToggle={act.toggleBar}
                            />
                        )}
                        {isTerm && find.field && <RecordFind {...find.field} />}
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
                                                    "relative isolate block min-h-0 flex-1 touch-manipulation overflow-auto scroll-pl-(--record-names)",
                                                    SCROLL_PAD[columns.depth] ?? SCROLL_PAD[3],
                                                )}
                                                onContextMenu={(event) => {
                                                    const found =
                                                        event.target.closest?.("[data-cell]");
                                                    if (!found) return;
                                                    const cell = parseCellId(found.dataset.cell);
                                                    setMenuCell(cell);
                                                    const inBlock =
                                                        selection &&
                                                        blockOf(layout, selection)
                                                            .flat()
                                                            .some((item) => sameCell(item, cell));
                                                    if (!inBlock)
                                                        select({ anchor: cell, focus: cell });
                                                }}
                                            >
                                                <RecordGrid
                                                    termLabel={termLabel}
                                                    columns={columns}
                                                    layout={layout}
                                                    rows={rows}
                                                    headings={headings}
                                                    footers={footers}
                                                    colors={colors}
                                                    outcomesNote={
                                                        outcomes.length
                                                            ? null
                                                            : readOnly
                                                              ? NO_OUTCOMES_CLOSED
                                                              : NO_OUTCOMES
                                                    }
                                                    passingGrade={settingsOfRule.passingGrade}
                                                    selection={selection}
                                                    editing={
                                                        cellEdit && !cellEdit.bar
                                                            ? {
                                                                  ...cellEdit,
                                                                  label: labelOf(cellEdit.cell),
                                                              }
                                                            : null
                                                    }
                                                    draft={
                                                        cellEdit?.bar &&
                                                        sameCell(cellEdit.cell, focus)
                                                            ? cellEdit.text
                                                            : null
                                                    }
                                                    typingIn={cellEdit?.cell ?? null}
                                                    corner={
                                                        !isBarHidden
                                                            ? null
                                                            : !canSave
                                                              ? "toggle"
                                                              : widths.name < ROOM_FOR_SAVE
                                                                ? "tightSave"
                                                                : "save"
                                                    }
                                                    follow={find.field !== null}
                                                    sortBy={sorts[sheet] ?? null}
                                                    widths={widths}
                                                    read={read}
                                                    menuItems={menuItems}
                                                    groupMenu={groupMenu}
                                                    onSelect={select}
                                                    onStartEdit={startEdit}
                                                    onDraft={(text) =>
                                                        setCellEdit(
                                                            (current) =>
                                                                current && { ...current, text },
                                                        )
                                                    }
                                                    onCommit={commitEdit}
                                                    onCancel={() => setCellEdit(null)}
                                                    onAction={handleAction}
                                                    onPaste={handlePaste}
                                                    onCopy={handleCopy}
                                                    onCut={handleCut}
                                                    onFill={fillToCell}
                                                    onWidth={act.setWidth}
                                                    onFit={act.fitColumn}
                                                />
                                            </ContextMenuTrigger>
                                            {menuCell && (
                                                <ContextMenuContent className="w-auto">
                                                    <CellMenu
                                                        cell={menuCell}
                                                        itemsOf={cellMenuItems}
                                                    />
                                                </ContextMenuContent>
                                            )}
                                        </ContextMenu>
                                    )}
                                </TabsContent>
                            ))}
                            <TabsContent value="summary" className="flex min-h-0 flex-1 flex-col">
                                <RecordSummary
                                    schoolClass={schoolClass}
                                    terms={terms}
                                    outcomes={outcomes}
                                    entries={entries}
                                    sessions={recordSessions}
                                    edits={edits}
                                    savedMarks={savedMarks}
                                    order={orders.summary}
                                    sortBy={sorts.summary ?? null}
                                    onSort={(sort, order) => {
                                        setOrders((current) => ({ ...current, summary: order }));
                                        setSorts((current) => ({ ...current, summary: sort }));
                                    }}
                                    withCorner={isBarHidden}
                                />
                            </TabsContent>
                        </div>
                    </div>
                </div>
                <ServerStartingNotice show={save.isSlow} className="m-0" />
                <div ref={statusRef}>
                    <RecordStatusBar
                        tabs={
                            <SheetTabs
                                terms={terms}
                                errorCounts={errorCounts}
                                closedTerms={closedTerms}
                                blocked={blocked}
                            />
                        }
                        blocked={blocked}
                        onDiscardTerm={act.askToDiscardTerm}
                        message={message}
                        stats={stats}
                        reason={
                            reasonShown
                                ? {
                                      id: `reason-${schoolClass.id}`,
                                      value: reason,
                                      onChange: setReason,
                                  }
                                : null
                        }
                    />
                </div>
            </Tabs>
            <p aria-live="polite" className="sr-only">
                {blockSize > 1 ? `${plural(blockSize, "cell")} selected. ` : ""}
                {announcement}
            </p>

            <RecordDialogs
                classLabel={className}
                changeCount={isLeavingPage || dialog?.kind === "discard" ? changeCount : 0}
                leaving={isLeavingPage && !importing.hasFile}
                dialog={dialog}
                onStay={act.stay}
                onLeave={act.leave}
                onClose={act.closeDialog}
                onDiscard={act.discard}
                onDiscardTerm={act.discardTerm}
                discardFocus={act.discardFocus}
                onEditTask={act.saveDetails}
                onDeleteTask={act.deleteTask}
                onDeleteSession={act.deleteSession}
            />
            {isDownloading && (
                <DownloadDialog
                    saved={{
                        schoolClass,
                        tasks: classTasks,
                        roster,
                        savedCells,
                        sessions: savedSessions,
                        savedMarks,
                    }}
                    term={isTerm && terms.length > 1 ? { key: sheet, label: termLabel } : null}
                    itemsBelow={itemsRow === "below"}
                    changeCount={changeCount}
                    canSave={!readOnly}
                    onSave={act.save}
                    onDone={(name) => setStatus(`Downloaded ${name}.`)}
                    onClose={() => setIsDownloading(false)}
                    finalFocus={() => sheetTarget(sheetRef.current, barRef.current) ?? true}
                />
            )}
            {importing.isAsking && (
                <RecordImportQuestion
                    changeCount={changeCount}
                    onSave={act.save}
                    onDiscard={act.discard}
                    onContinue={importing.open}
                    onClose={importing.stopAsking}
                    finalFocus={() => sheetTarget(sheetRef.current, barRef.current) ?? true}
                />
            )}
            {importing.ImportDialog && (
                <importing.ImportDialog
                    schoolClass={{
                        id: schoolClass.id,
                        name: className,
                        updatedAt: schoolClass.updatedAt,
                        rule,
                        ruleLock: sayCantChange(
                            terms.filter(({ key }) => closedTerms.includes(key)),
                            "this class's rule can't be changed",
                        ),
                        tasks: classTasks,
                        roster,
                        savedCells,
                        terms,
                        closedTerms,
                        reviewTerms,
                        attendance: settings,
                        sessions: savedSessions,
                        savedMarks,
                        academicYear: schoolClass.academicYear,
                    }}
                    changes={changes}
                    onImport={handleImport}
                    onClose={importing.close}
                    onFileChange={importing.setHasFile}
                    isLeavingPage={isLeavingPage}
                    onStay={act.stay}
                    onLeavePage={act.leave}
                    held={importing.held}
                    onMakeRule={makeRule}
                    onClassChange={onClassChange}
                    finalFocus={() => sheetTarget(sheetRef.current, barRef.current) ?? true}
                />
            )}
        </div>
    );
}
