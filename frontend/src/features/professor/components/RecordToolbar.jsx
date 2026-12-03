// The class record's toolbar (spec/roles/professor.md §11, T-JM-96), one row:
// Save with the reason beside it, Discard changes, Undo and Redo, the cell
// tools (Copy, Clear, Fill down, Fill right, Select to here; one Cell tools
// menu on narrow screens), Keyboard shortcuts and View. The buttons after
// Save are icons, each with its name as a tooltip.
import {
    ArrowDownToLineIcon,
    ArrowRightToLineIcon,
    CopyIcon,
    EraserIcon,
    EyeIcon,
    Redo2Icon,
    SaveIcon,
    SquareDashedMousePointerIcon,
    Undo2Icon,
    WrenchIcon,
    XIcon,
} from "lucide-react";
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
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { RecordShortcutsHelp } from "@/features/professor/components/RecordShortcutsHelp";
import { cn } from "@/lib/utils";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// An icon button with its name as its tooltip. pressed: a toggle's state.
function ToolButton({ label, icon: Icon, onClick, disabled = false, pressed }) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={label}
                        aria-pressed={pressed}
                        disabled={disabled}
                        onClick={onClick}
                    />
                }
            >
                <Icon aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

// changeCount: unsaved changes. saving: the save is running. reason and
// onReasonChange: the reason field; reasonId: its id. canUndo, canRedo.
// cellTools: null on the Summary sheet, else { hasSelection, canFill,
// extendNext, onSelectToHere, onCopy, onClear, onFill(direction) }. itemsRow
// ("above" | "below") and onItemsRow. shortcuts: { open, onOpenChange }.
// reasonShown: on phones the reason takes its own line, only while a saved
// score is changed. lead: what starts the row (full screen's class menu).
// end: what ends it.
export function RecordToolbar({
    changeCount,
    saving,
    onSave,
    reason,
    onReasonChange,
    reasonId,
    reasonShown,
    onDiscard,
    canUndo,
    onUndo,
    canRedo,
    onRedo,
    cellTools,
    itemsRow,
    onItemsRow,
    shortcuts,
    lead = null,
    end = null,
}) {
    const reasonField = (
        <Input
            id={reasonId}
            maxLength={200}
            placeholder="Reason (optional)"
            aria-label="Reason for changing saved scores (optional)"
            aria-describedby={`${reasonId}-help`}
            title="Your students see it with each change to a score they already had."
            className="w-full transition-[width] sm:w-48 sm:focus:w-80"
            value={reason}
            onChange={(event) => onReasonChange(event.target.value)}
        />
    );
    return (
        <div className="flex flex-col gap-2">
            <div
                role="toolbar"
                aria-label="Class record"
                className="flex min-w-0 flex-wrap items-center gap-1 sm:flex-nowrap"
            >
                {lead}
                <Button
                    type="button"
                    data-save
                    onClick={onSave}
                    disabled={changeCount === 0 || saving}
                    aria-label={saving ? "Saving…" : `Save ${plural(changeCount, "change")}`}
                >
                    {saving ? (
                        <Spinner data-icon="inline-start" aria-hidden="true" />
                    ) : (
                        <SaveIcon data-icon="inline-start" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">
                        {saving ? "Saving…" : `Save ${plural(changeCount, "change")}`}
                    </span>
                    <span className="sm:hidden" aria-hidden="true">
                        {changeCount}
                    </span>
                </Button>
                <div
                    className={cn(
                        "order-last basis-full sm:order-none sm:basis-auto",
                        !reasonShown && "hidden sm:block",
                    )}
                >
                    {reasonField}
                </div>
                <ToolButton
                    label="Discard changes"
                    icon={XIcon}
                    onClick={onDiscard}
                    disabled={changeCount === 0 || saving}
                />
                <ToolButton label="Undo" icon={Undo2Icon} onClick={onUndo} disabled={!canUndo} />
                <ToolButton label="Redo" icon={Redo2Icon} onClick={onRedo} disabled={!canRedo} />
                {cellTools && (
                    <>
                        <div className="hidden items-center gap-1 lg:flex">
                            <ToolButton
                                label="Copy"
                                icon={CopyIcon}
                                onClick={cellTools.onCopy}
                                disabled={!cellTools.hasSelection}
                            />
                            <ToolButton
                                label="Clear"
                                icon={EraserIcon}
                                onClick={cellTools.onClear}
                                disabled={!cellTools.hasSelection}
                            />
                            <ToolButton
                                label="Fill down"
                                icon={ArrowDownToLineIcon}
                                onClick={() => cellTools.onFill("down")}
                                disabled={!cellTools.canFill}
                            />
                            <ToolButton
                                label="Fill right"
                                icon={ArrowRightToLineIcon}
                                onClick={() => cellTools.onFill("right")}
                                disabled={!cellTools.canFill}
                            />
                            <ToolButton
                                label="Select to here"
                                icon={SquareDashedMousePointerIcon}
                                onClick={cellTools.onSelectToHere}
                                disabled={!cellTools.hasSelection}
                                pressed={cellTools.extendNext}
                            />
                        </div>
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="lg:hidden"
                                        aria-label="Cell tools"
                                    />
                                }
                            >
                                <WrenchIcon aria-hidden="true" />
                                <span className="hidden sm:inline">Cell tools</span>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-auto">
                                {[
                                    ["Copy", cellTools.onCopy, !cellTools.hasSelection],
                                    ["Clear", cellTools.onClear, !cellTools.hasSelection],
                                    [
                                        "Fill down",
                                        () => cellTools.onFill("down"),
                                        !cellTools.canFill,
                                    ],
                                    [
                                        "Fill right",
                                        () => cellTools.onFill("right"),
                                        !cellTools.canFill,
                                    ],
                                    [
                                        cellTools.extendNext
                                            ? "Select to here (on)"
                                            : "Select to here",
                                        cellTools.onSelectToHere,
                                        !cellTools.hasSelection,
                                    ],
                                ].map(([label, onClick, disabled]) => (
                                    <DropdownMenuItem
                                        key={label}
                                        onClick={onClick}
                                        disabled={disabled}
                                    >
                                        {label}
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </>
                )}
                <div className="ml-auto flex items-center gap-1">
                    <RecordShortcutsHelp
                        open={shortcuts.open}
                        onOpenChange={shortcuts.onOpenChange}
                    />
                    {cellTools && (
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={<Button type="button" variant="ghost" aria-label="View" />}
                            >
                                <EyeIcon aria-hidden="true" />
                                <span className="hidden sm:inline">View</span>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-auto">
                                <DropdownMenuGroup>
                                    <DropdownMenuLabel>Number of items</DropdownMenuLabel>
                                    <DropdownMenuRadioGroup
                                        value={itemsRow}
                                        onValueChange={onItemsRow}
                                    >
                                        <DropdownMenuRadioItem value="above">
                                            Above the task names
                                        </DropdownMenuRadioItem>
                                        <DropdownMenuRadioItem value="below">
                                            Below the task names
                                        </DropdownMenuRadioItem>
                                    </DropdownMenuRadioGroup>
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                    {end}
                </div>
            </div>
            <p id={`${reasonId}-help`} className="sr-only">
                Your students see it with each change to a score they already had.
            </p>
        </div>
    );
}
