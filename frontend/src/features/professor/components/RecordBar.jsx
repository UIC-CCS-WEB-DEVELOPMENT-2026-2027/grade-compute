// The class record's one bar, above the sheet (spec/roles/professor.md §11,
// T-JM-201): the button that hides it; in full screen, the class's menu; Save,
// Discard changes, Undo and Redo; where the chosen cell is, with a field that
// edits its value, like a spreadsheet's formula bar; then ⋯, Keyboard shortcuts
// and Full screen. The buttons and the cell are drawn apart, so typing draws
// only the cell again. On a phone the cell takes a second line, and Discard
// changes and Redo are in ⋯. Hidden, the cell's line stays on a phone and a
// tablet, because typing happens there. A finalized class's record (§15,
// T-JM-120) has only what looks and copies: "Finalized" stands where Save was,
// and Discard changes stays while something typed is unsaved.
import { memo, useRef } from "react";
import {
    EllipsisIcon,
    LockIcon,
    Maximize2Icon,
    Minimize2Icon,
    Redo2Icon,
    Undo2Icon,
    XIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { RecordBarToggle } from "@/features/professor/components/RecordBarToggle";
import { RecordSaveButton } from "@/features/professor/components/RecordSaveButton";
import { RecordShortcutsHelp } from "@/features/professor/components/RecordShortcutsHelp";
import { RecordToolButton } from "@/features/professor/components/RecordToolButton";
import { cn } from "@/lib/utils";

const MARKS = [
    ["P", "Present"],
    ["L", "Late"],
    ["A", "Absent"],
    ["", "Clear"],
];

const BarStart = memo(function BarStart({
    lead,
    changeCount,
    saving,
    canUndo,
    canRedo,
    readOnly,
    onToggle,
    onSave,
    onDiscard,
    onUndo,
    onRedo,
}) {
    return (
        // On a phone it shrinks instead of pushing the bar's end to a new line.
        <div className="flex min-w-0 flex-1 basis-0 items-center gap-0.5 sm:flex-none sm:basis-auto">
            {/* On a tablet the cell's line shares this row, so hiding it frees nothing. */}
            <RecordBarToggle isHidden={false} onToggle={onToggle} className="sm:tap:hidden" />
            {lead}
            {readOnly ? (
                <Badge variant="secondary">
                    <LockIcon data-icon="inline-start" aria-hidden="true" />
                    Finalized
                </Badge>
            ) : (
                <RecordSaveButton inBar changeCount={changeCount} saving={saving} onSave={onSave} />
            )}
            {(!readOnly || changeCount > 0) && (
                <RecordToolButton
                    label="Discard changes"
                    icon={XIcon}
                    onClick={onDiscard}
                    disabled={changeCount === 0 || saving}
                    className="max-sm:hidden"
                />
            )}
            {!readOnly && (
                <>
                    <RecordToolButton
                        label="Undo"
                        icon={Undo2Icon}
                        onClick={onUndo}
                        disabled={!canUndo}
                    />
                    <RecordToolButton
                        label="Redo"
                        icon={Redo2Icon}
                        onClick={onRedo}
                        disabled={!canRedo}
                        className="max-sm:hidden"
                    />
                </>
            )}
        </div>
    );
});

const BarEnd = memo(function BarEnd({
    changeCount,
    saving,
    canRedo,
    readOnly,
    onDiscard,
    onRedo,
    cellTools,
    itemsRow,
    onItemsRow,
    onImport,
    onDownload,
    shortcuts,
    fullScreen,
}) {
    const hasDiscard = !readOnly || changeCount > 0;
    // "find" or "file" when that is what was chosen in the menu.
    const chosen = useRef(null);
    return (
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
            <DropdownMenu>
                <DropdownMenuTrigger
                    render={
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="More"
                            title="More"
                        />
                    }
                >
                    <EllipsisIcon aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    className="w-auto"
                    // Find a student opens its field, which the focus goes to, and the
                    // dialog of an import or a download takes it by itself.
                    finalFocus={() => {
                        const item = chosen.current;
                        chosen.current = null;
                        if (item === "file") return false;
                        return (item === "find" && cellTools?.findRef.current) || true;
                    }}
                >
                    {cellTools && (
                        <DropdownMenuGroup>
                            <DropdownMenuItem
                                onClick={() => {
                                    chosen.current = "find";
                                    cellTools.onFind();
                                }}
                                disabled={!cellTools.canFind}
                            >
                                Find a student
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={cellTools.onCopy}
                                disabled={!cellTools.hasSelection}
                            >
                                Copy
                            </DropdownMenuItem>
                            {!readOnly && !cellTools.isClosed && (
                                <>
                                    <DropdownMenuItem
                                        onClick={cellTools.onCut}
                                        disabled={!cellTools.hasSelection}
                                    >
                                        Cut
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={cellTools.onClear}
                                        disabled={!cellTools.hasSelection}
                                    >
                                        Clear
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={cellTools.onFillDown}
                                        disabled={!cellTools.canFill}
                                    >
                                        Fill down
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={cellTools.onFillRight}
                                        disabled={!cellTools.canFill}
                                    >
                                        Fill right
                                    </DropdownMenuItem>
                                </>
                            )}
                            <DropdownMenuItem
                                onClick={cellTools.onSelectToHere}
                                disabled={!cellTools.hasSelection}
                            >
                                {cellTools.extendNext ? "Select to here (on)" : "Select to here"}
                            </DropdownMenuItem>
                        </DropdownMenuGroup>
                    )}
                    <DropdownMenuGroup>
                        {onImport && (
                            <DropdownMenuItem
                                onClick={() => {
                                    chosen.current = "file";
                                    onImport();
                                }}
                                disabled={saving}
                            >
                                Import from a file
                            </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                            onClick={() => {
                                chosen.current = "file";
                                onDownload();
                            }}
                            disabled={saving}
                        >
                            Download as Excel
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuGroup className="sm:hidden">
                        {hasDiscard && (
                            <DropdownMenuItem
                                onClick={onDiscard}
                                disabled={changeCount === 0 || saving}
                            >
                                Discard changes
                            </DropdownMenuItem>
                        )}
                        {!readOnly && (
                            <DropdownMenuItem onClick={onRedo} disabled={!canRedo}>
                                Redo
                            </DropdownMenuItem>
                        )}
                    </DropdownMenuGroup>
                    {cellTools && (
                        <DropdownMenuGroup>
                            <DropdownMenuLabel>Number of items</DropdownMenuLabel>
                            <DropdownMenuRadioGroup value={itemsRow} onValueChange={onItemsRow}>
                                <DropdownMenuRadioItem value="above">
                                    Above the task names
                                </DropdownMenuRadioItem>
                                <DropdownMenuRadioItem value="below">
                                    Below the task names
                                </DropdownMenuRadioItem>
                            </DropdownMenuRadioGroup>
                        </DropdownMenuGroup>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
            <div className="max-sm:hidden">
                <RecordShortcutsHelp open={shortcuts.open} onOpenChange={shortcuts.onOpenChange} />
            </div>
            <RecordToolButton
                label="Full screen"
                icon={fullScreen.on ? Minimize2Icon : Maximize2Icon}
                onClick={fullScreen.onToggle}
                aria-pressed={fullScreen.on}
            />
        </div>
    );
});

// Where the chosen cell is ("Ana Cruz · Quiz 2 · out of 20"), its field, and
// Changes for a score with a history. With a block it says how many cells.
function BarCell({
    inputId,
    inputRef,
    place,
    value,
    isEditable,
    type,
    selectedCount,
    stats,
    changes,
    isMark,
    onChange,
    onEnter,
    onEscape,
    onLeave,
    onShowChanges,
    onMark,
    onTry,
}) {
    return (
        <div className="flex min-w-0 items-center gap-2">
            <label htmlFor={inputId} className="min-w-0 truncate text-muted-foreground sm:max-w-80">
                {place ?? "Choose a cell"}
                {selectedCount > 1 && ` · ${selectedCount} cells selected`}
                {stats && (
                    // On phones the status bar has no room for them.
                    <span className="sm:hidden">
                        {" "}
                        · Sum {stats.sum} · Average {stats.average}
                    </span>
                )}
            </label>
            <Input
                ref={inputRef}
                id={inputId}
                type={type}
                className={cn(
                    "h-control-sm min-w-16 flex-1 basis-40 rounded-md",
                    isMark && "tap:hidden",
                )}
                value={value}
                readOnly={!isEditable}
                onChange={(event) => onChange(event.target.value)}
                onFocus={isEditable ? undefined : onTry}
                onClick={isEditable ? undefined : onTry}
                onBlur={onLeave}
                onKeyDown={(event) => {
                    if (event.key === "Enter") {
                        event.preventDefault();
                        onEnter(event.shiftKey);
                    } else if (event.key === "Escape") {
                        event.preventDefault();
                        event.stopPropagation();
                        onEscape();
                    }
                }}
            />
            {isMark ? (
                <div
                    role="group"
                    aria-label="Mark"
                    className="ml-auto hidden shrink-0 gap-1 tap:flex"
                >
                    {MARKS.map(([mark, label]) => (
                        <Button
                            key={label}
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={label}
                            onClick={() => onMark(mark)}
                            className="tap:min-w-11"
                        >
                            {mark || "Clear"}
                        </Button>
                    ))}
                </div>
            ) : (
                isEditable && (
                    <Button
                        type="button"
                        size="sm"
                        className="hidden shrink-0 shadow-none tap:inline-flex"
                        onClick={() => onEnter(false)}
                    >
                        Done
                    </Button>
                )
            )}
            {changes > 0 && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={onShowChanges}
                >
                    Changes ({changes})
                </Button>
            )}
        </div>
    );
}

// isHidden: only the cell's line shows, and only where a screen is typed on by
// touch. barRef: the bar while it shows; cellRef: the cell's part, for F6.
// cell: BarCell's, or null on the Summary sheet. changeCount: unsaved changes.
// saving: the save is running. readOnly: nothing can be typed or saved. lead:
// full screen's class menu. cellTools: null on the Summary sheet, else {
// isClosed (nothing on the sheet can be changed), hasSelection, canFill,
// canFind, findRef (Find a student's field), extendNext,
// onFind, onSelectToHere, onCopy, onCut, onClear, onFillDown, onFillRight }. itemsRow ("above" | "below") and onItemsRow.
// onImport: Import from a file (§12), or null when no term can be changed.
// onDownload: Download as Excel (§12).
// shortcuts: { open, onOpenChange }. fullScreen: { on, onToggle }. onToggle:
// RecordBarToggle's.
export function RecordBar({
    isHidden,
    barRef,
    cellRef,
    cell,
    changeCount,
    saving,
    readOnly = false,
    canUndo,
    canRedo,
    lead = null,
    cellTools,
    itemsRow,
    shortcuts,
    fullScreen,
    onToggle,
    onSave,
    onDiscard,
    onUndo,
    onRedo,
    onItemsRow,
    onImport = null,
    onDownload,
}) {
    if (isHidden && !cell) return null;
    const shared = { changeCount, saving, readOnly, canRedo, onDiscard, onRedo };
    return (
        <div
            ref={isHidden ? null : barRef}
            {...(isHidden ? {} : { role: "toolbar", "aria-label": "Class record" })}
            className={cn(
                "flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border bg-card p-1 sm:flex-nowrap tap:py-0.5",
                isHidden && "hidden tap:flex",
            )}
        >
            {!isHidden && (
                <BarStart
                    {...shared}
                    lead={lead}
                    canUndo={canUndo}
                    onToggle={onToggle}
                    onSave={onSave}
                    onUndo={onUndo}
                />
            )}
            {cell && (
                <div
                    ref={cellRef}
                    className={cn(
                        "min-w-0 basis-full sm:flex-1 sm:basis-0",
                        !isHidden && "order-last sm:order-none",
                    )}
                >
                    <BarCell {...cell} />
                </div>
            )}
            {!isHidden && (
                <BarEnd
                    {...shared}
                    cellTools={cellTools}
                    itemsRow={itemsRow}
                    onItemsRow={onItemsRow}
                    onImport={onImport}
                    onDownload={onDownload}
                    shortcuts={shortcuts}
                    fullScreen={fullScreen}
                />
            )}
        </div>
    );
}
