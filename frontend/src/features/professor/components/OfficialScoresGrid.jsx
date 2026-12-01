// The official-scores grid for one term and one criterion
// (spec/roles/professor.md §5, §11, T-JM-67): a row per student and a column
// per task, with the maximum score as a row at the top, edited in place. Arrow
// keys, Tab and Enter move between cells; a block copied from Excel or Google
// Sheets can be pasted from any cell. Save sends the changed cells together,
// all or none: a refused cell shows its message, and a cell saved elsewhere
// since the grid loaded shows the newer score. A cell with changes has a
// "Changed" mark that lists them.
import { useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Spinner } from "@/components/ui/spinner";
import {
    applyPaste,
    buildGrid,
    cellKey,
    getCellError,
    getChangedEntries,
    parsePaste,
} from "@/features/professor/lib/grid";
import { useApiAction } from "@/hooks/useApiAction";
import { saveOfficialScores, updateTask } from "@/services/classes";

const CELL = "h-control w-20 px-2 text-center tabular-nums";
const MAX_MESSAGE = "Please enter a whole-number maximum score greater than zero.";

function formatWhen(iso) {
    return new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(iso));
}

// Moves focus to the cell at (row, column) of this grid, if there is one.
// Row -1 is the maximum-score row.
function focusCell(table, row, column) {
    table?.querySelector(`[data-row="${row}"][data-column="${column}"]`)?.focus();
}

// schoolClass: the class, with its rule and tasks. term, criterion ({ id,
// name }). roster: GET /api/classes/{id}/students. changes: the class's score
// changes, newest first.
export function OfficialScoresGrid({ schoolClass, term, criterion, roster, changes }) {
    const base = buildGrid(roster, schoolClass.tasks, term, criterion.id);
    const [edits, setEdits] = useState({});
    const [maxEdits, setMaxEdits] = useState({});
    const [reason, setReason] = useState("");
    // Saved scores the API answered, kept until the roster is read again.
    const [overrides, setOverrides] = useState({ roster: null, cells: {} });
    const [apiErrors, setApiErrors] = useState({});
    const [conflicts, setConflicts] = useState({});
    const [maxErrors, setMaxErrors] = useState({});
    const [status, setStatus] = useState("");
    const [historyFor, setHistoryFor] = useState(null);
    const save = useApiAction((action) => action());

    const saved = overrides.roster === roster ? overrides.cells : {};
    const grid = {
        ...base,
        rows: base.rows.map((row) => ({
            ...row,
            cells: Object.fromEntries(
                Object.entries(row.cells).map(([key, cell]) => [key, saved[key] ?? cell]),
            ),
        })),
    };
    const maxOf = (task) => (task.id in maxEdits ? maxEdits[task.id] : String(task.maxScore));
    const effectiveMax = (task) =>
        /^\d+$/.test(maxOf(task).trim()) ? Number(maxOf(task).trim()) : task.maxScore;
    const textOf = (row, key) =>
        key in edits
            ? edits[key]
            : row.cells[key].saved === null
              ? ""
              : String(row.cells[key].saved);
    const changesFor = (key) =>
        (changes ?? []).filter((change) => cellKey(change.enrolmentId, change.taskId) === key);

    function edit(key, value) {
        setEdits((current) => ({ ...current, [key]: value }));
        setApiErrors((current) => ({ ...current, [key]: undefined }));
        setConflicts((current) => ({ ...current, [key]: undefined }));
        setStatus("");
    }

    function handleKeyDown(event) {
        const target = event.target;
        if (!target.dataset?.row) return;
        const row = Number(target.dataset.row);
        const column = Number(target.dataset.column);
        const atStart = target.selectionStart === 0 && target.selectionEnd === 0;
        const atEnd = target.selectionStart === target.value.length;
        const moves = {
            ArrowUp: [row - 1, column],
            ArrowDown: [row + 1, column],
            Enter: [event.shiftKey ? row - 1 : row + 1, column],
            ArrowLeft: atStart ? [row, column - 1] : null,
            ArrowRight: atEnd ? [row, column + 1] : null,
        };
        const move = moves[event.key];
        if (!move) return;
        event.preventDefault();
        focusCell(event.currentTarget, ...move);
    }

    function handlePaste(event, rowIndex, columnIndex) {
        const text = event.clipboardData?.getData("text/plain") ?? "";
        if (!/[\t\n]/.test(text.trim())) return;
        event.preventDefault();
        setEdits((current) => applyPaste(current, grid, rowIndex, columnIndex, parsePaste(text)));
        setStatus("");
    }

    async function handleSave() {
        setStatus("");
        const badMax = Object.fromEntries(
            grid.tasks
                .filter((task) => !/^\d+$/.test(maxOf(task).trim()) || Number(maxOf(task)) < 1)
                .map((task) => [task.id, MAX_MESSAGE]),
        );
        const badCells = grid.rows.some((row) =>
            grid.tasks.some((task) =>
                getCellError(textOf(row, cellKey(row.enrolmentId, task.id)), effectiveMax(task)),
            ),
        );
        setMaxErrors(badMax);
        if (Object.keys(badMax).length || badCells) {
            setStatus("Fix the marked cells, then save again. Nothing was saved.");
            return;
        }
        const maxChanges = grid.tasks.filter(
            (task) => Number(maxOf(task).trim()) !== task.maxScore,
        );
        const entries = getChangedEntries(grid, edits, reason);
        if (!maxChanges.length && !entries.length) {
            setStatus("Nothing to save.");
            return;
        }
        for (const task of maxChanges) {
            const result = await save.run(() =>
                updateTask(task.id, { maxScore: Number(maxOf(task).trim()) }, task.updatedAt),
            );
            if (!result.ok) {
                if (result.error) {
                    setMaxErrors({
                        [task.id]: result.error.fieldErrors?.maxScore ?? result.error.message,
                    });
                    setStatus("Fix the marked cells, then save again.");
                }
                return;
            }
        }
        setMaxEdits({});
        if (!entries.length) {
            setStatus("Scores saved.");
            return;
        }
        const result = await save.run(() => saveOfficialScores(schoolClass.id, entries));
        if (result.ok) {
            setOverrides({
                roster,
                cells: Object.fromEntries(
                    result.data.map((cell) => [
                        cellKey(cell.enrolmentId, cell.taskId),
                        { saved: cell.officialScore, updatedAt: cell.updatedAt },
                    ]),
                ),
            });
            setEdits({});
            setReason("");
            setApiErrors({});
            setStatus("Scores saved.");
            return;
        }
        if (!result.error) return;
        if (result.error.status === 409 && Array.isArray(result.error.current)) {
            const newer = Object.fromEntries(
                result.error.current.map((cell) => [
                    cellKey(cell.enrolmentId, cell.taskId),
                    { saved: cell.officialScore, updatedAt: cell.updatedAt },
                ]),
            );
            setOverrides({ roster, cells: { ...saved, ...newer } });
            setEdits((current) =>
                Object.fromEntries(Object.entries(current).filter(([key]) => !(key in newer))),
            );
            setConflicts(
                Object.fromEntries(
                    Object.keys(newer).map((key) => [key, "This was changed since you opened it"]),
                ),
            );
            setStatus(
                "Some scores were changed elsewhere. Nothing was saved; check them and save again.",
            );
            return;
        }
        const errors = {};
        Object.entries(result.error.fieldErrors ?? {}).forEach(([field, message]) => {
            const index = Number(field.match(/^entries\.(\d+)\./)?.[1]);
            const entry = entries[index];
            if (entry) errors[cellKey(entry.enrolmentId, entry.taskId)] = message;
        });
        setApiErrors(errors);
        setStatus(
            Object.keys(errors).length
                ? "Fix the marked cells, then save again. Nothing was saved."
                : result.error.message,
        );
    }

    const historyRow =
        historyFor && grid.rows.find((row) => historyFor.startsWith(`${row.enrolmentId}:`));
    const historyTask = historyFor && grid.tasks.find((task) => historyFor.endsWith(`:${task.id}`));

    return (
        <div className="flex flex-col gap-4">
            <div
                role="region"
                aria-label={`${criterion.name} scores`}
                tabIndex={-1}
                className="overflow-x-auto rounded-lg border border-border"
            >
                <table className="w-full border-collapse type-small" onKeyDown={handleKeyDown}>
                    <thead className="bg-muted">
                        <tr>
                            <th scope="col" className="px-3 py-2 text-left font-semibold">
                                Student
                            </th>
                            {grid.tasks.map((task) => (
                                <th
                                    key={task.id}
                                    scope="col"
                                    className="px-2 py-2 text-center font-semibold"
                                >
                                    {task.title}
                                </th>
                            ))}
                        </tr>
                        <tr>
                            <th
                                scope="row"
                                className="px-3 py-2 text-left font-normal text-muted-foreground"
                            >
                                Maximum
                            </th>
                            {grid.tasks.map((task, column) => (
                                <td key={task.id} className="px-2 py-2 align-top">
                                    <Input
                                        className={CELL}
                                        inputMode="numeric"
                                        aria-label={`Maximum score of ${task.title}`}
                                        data-row={-1}
                                        data-column={column}
                                        value={maxOf(task)}
                                        aria-invalid={Boolean(maxErrors[task.id])}
                                        onChange={(event) => {
                                            const { value } = event.target;
                                            setMaxEdits((current) => ({
                                                ...current,
                                                [task.id]: value,
                                            }));
                                            setMaxErrors((current) => ({
                                                ...current,
                                                [task.id]: undefined,
                                            }));
                                        }}
                                    />
                                    {maxErrors[task.id] && (
                                        <p className="m-0 mt-1 w-28 type-small text-destructive">
                                            {maxErrors[task.id]}
                                        </p>
                                    )}
                                </td>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {grid.rows.map((row, rowIndex) => (
                            <tr key={row.enrolmentId} className="border-t border-border">
                                <th
                                    scope="row"
                                    className="px-3 py-2 text-left font-normal wrap-anywhere"
                                >
                                    {row.name}
                                </th>
                                {grid.tasks.map((task, column) => {
                                    const key = cellKey(row.enrolmentId, task.id);
                                    const text = textOf(row, key);
                                    const error =
                                        apiErrors[key] ||
                                        conflicts[key] ||
                                        getCellError(text, effectiveMax(task));
                                    const history = changesFor(key);
                                    return (
                                        <td key={task.id} className="px-2 py-2 align-top">
                                            <Input
                                                className={CELL}
                                                inputMode="numeric"
                                                aria-label={`${task.title} for ${row.name}`}
                                                data-row={rowIndex}
                                                data-column={column}
                                                value={text}
                                                aria-invalid={Boolean(error)}
                                                onChange={(event) => edit(key, event.target.value)}
                                                onPaste={(event) =>
                                                    handlePaste(event, rowIndex, column)
                                                }
                                            />
                                            {error && (
                                                <p className="m-0 mt-1 w-28 type-small text-destructive">
                                                    {error}
                                                </p>
                                            )}
                                            {history.length > 0 && (
                                                <Button
                                                    type="button"
                                                    variant="link"
                                                    className="h-auto p-0 type-small"
                                                    onClick={() => setHistoryFor(key)}
                                                    aria-label={`Changes to ${task.title} for ${row.name}`}
                                                >
                                                    Changed
                                                </Button>
                                            )}
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Field className="max-w-xl">
                <FieldLabel htmlFor={`reason-${term}-${criterion.id}`}>
                    Reason for changing saved scores (optional)
                </FieldLabel>
                <Input
                    id={`reason-${term}-${criterion.id}`}
                    maxLength={200}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                />
                <FieldDescription>
                    Your students see it with each change to a score they already had.
                </FieldDescription>
            </Field>
            <div className="flex flex-wrap items-center gap-3">
                <Button type="button" onClick={handleSave} disabled={save.pending}>
                    {save.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {save.pending ? "Saving…" : `Save ${criterion.name} scores`}
                </Button>
                <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                    {status}
                </p>
            </div>
            <ServerStartingNotice show={save.isSlow} className="m-0" />
            {save.error &&
                Object.keys(save.error.fieldErrors ?? {}).length === 0 &&
                save.error.status !== 409 && (
                    <Alert variant="destructive">
                        <AlertDescription className="text-destructive">
                            {save.error.message}
                        </AlertDescription>
                    </Alert>
                )}

            <Dialog
                open={historyFor !== null}
                onOpenChange={(open) => !open && setHistoryFor(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            Changes to {historyTask?.title} for {historyRow?.name}
                        </DialogTitle>
                        <DialogDescription>Newest first.</DialogDescription>
                    </DialogHeader>
                    <ul className="m-0 flex flex-col gap-3 pl-5 type-body">
                        {historyFor &&
                            changesFor(historyFor).map((change) => (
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
