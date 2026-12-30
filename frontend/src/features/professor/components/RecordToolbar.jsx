// The class record's toolbar (spec/roles/professor.md §11, T-JM-96), one row
// at every width: Save with the reason beside it, Discard changes, Undo and
// Redo, the cell tools (Copy, Clear, Fill down, Fill right, Select to here),
// Keyboard shortcuts, View and Full screen. The buttons after Save are icons,
// each with its name as a tooltip. To stay one row, the cell tools are one
// Cell tools menu below 1280px, which on phones also holds Discard changes
// and View; Save shows its icon and count below 768px. A finalized class's
// record (§15, T-JM-120) has only what looks and copies: "Finalized" stands
// where Save was, and Discard changes stays while something typed is unsaved.
import { memo } from "react";
import {
    ArrowDownToLineIcon,
    ArrowRightToLineIcon,
    CopyIcon,
    EraserIcon,
    EyeIcon,
    LockIcon,
    Maximize2Icon,
    Minimize2Icon,
    Redo2Icon,
    SaveIcon,
    SquareDashedMousePointerIcon,
    Undo2Icon,
    WrenchIcon,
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
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { RecordShortcutsHelp } from "@/features/professor/components/RecordShortcutsHelp";
import { cn } from "@/lib/utils";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// An icon button with its name as its tooltip. pressed: a toggle's state.
const ToolButton = memo(function ToolButton({
    label,
    icon: Icon,
    onClick,
    disabled = false,
    pressed,
    className,
}) {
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
                        className={className}
                    />
                }
            >
                <Icon aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
});

// changeCount: unsaved changes. saving: the save is running. reason and
// onReasonChange: the reason field; reasonId: its id. canUndo, canRedo.
// cellTools: null on the Summary sheet, else { hasSelection, canFill,
// extendNext, onSelectToHere, onCopy, onClear, onFillDown, onFillRight }. itemsRow
// ("above" | "below") and onItemsRow. shortcuts: { open, onOpenChange }.
// reasonShown: on phones the reason takes its own line, only while a saved
// score is changed. lead: what starts the row (full screen's class menu).
// fullScreen: { on, onToggle }, the Full screen toggle that ends the row.
// readOnly: nothing can be typed or saved.
export const RecordToolbar = memo(function RecordToolbar({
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
    fullScreen = null,
    readOnly = false,
}) {
    const canDiscard = !readOnly || changeCount > 0;
    const reasonField = (
        <Input
            id={reasonId}
            maxLength={200}
            placeholder="Reason (optional)"
            aria-label="Reason for changing saved scores (optional)"
            aria-describedby={`${reasonId}-help`}
            title="Your students see it with each change to a score they already had."
            className="w-full"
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
                {readOnly && (
                    <Badge variant="secondary">
                        <LockIcon data-icon="inline-start" aria-hidden="true" />
                        Finalized
                    </Badge>
                )}
                {!readOnly && (
                    <>
                        <Button
                            type="button"
                            data-save
                            onClick={onSave}
                            disabled={changeCount === 0 || saving}
                            aria-label={
                                saving ? "Saving…" : `Save ${plural(changeCount, "change")}`
                            }
                        >
                            {saving ? (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            ) : (
                                <SaveIcon data-icon="inline-start" aria-hidden="true" />
                            )}
                            <span className="hidden md:inline">
                                {saving ? "Saving…" : `Save ${plural(changeCount, "change")}`}
                            </span>
                            <span className="md:hidden" aria-hidden="true">
                                {changeCount}
                            </span>
                        </Button>
                        <div
                            className={cn(
                                "order-last basis-full sm:order-none sm:w-40 sm:min-w-24 sm:basis-auto lg:w-48",
                                !reasonShown && "hidden sm:block",
                            )}
                        >
                            {reasonField}
                        </div>
                    </>
                )}
                {canDiscard && (
                    <ToolButton
                        label="Discard changes"
                        icon={XIcon}
                        onClick={onDiscard}
                        disabled={changeCount === 0 || saving}
                        className="hidden sm:inline-flex"
                    />
                )}
                {!readOnly && (
                    <>
                        <ToolButton
                            label="Undo"
                            icon={Undo2Icon}
                            onClick={onUndo}
                            disabled={!canUndo}
                        />
                        <ToolButton
                            label="Redo"
                            icon={Redo2Icon}
                            onClick={onRedo}
                            disabled={!canRedo}
                        />
                    </>
                )}
                {cellTools && (
                    <>
                        <div className="hidden items-center gap-1 xl:flex">
                            <ToolButton
                                label="Copy"
                                icon={CopyIcon}
                                onClick={cellTools.onCopy}
                                disabled={!cellTools.hasSelection}
                            />
                            {!readOnly && (
                                <>
                                    <ToolButton
                                        label="Clear"
                                        icon={EraserIcon}
                                        onClick={cellTools.onClear}
                                        disabled={!cellTools.hasSelection}
                                    />
                                    <ToolButton
                                        label="Fill down"
                                        icon={ArrowDownToLineIcon}
                                        onClick={cellTools.onFillDown}
                                        disabled={!cellTools.canFill}
                                    />
                                    <ToolButton
                                        label="Fill right"
                                        icon={ArrowRightToLineIcon}
                                        onClick={cellTools.onFillRight}
                                        disabled={!cellTools.canFill}
                                    />
                                </>
                            )}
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
                                        className="xl:hidden"
                                        aria-label="Cell tools"
                                    />
                                }
                            >
                                <WrenchIcon aria-hidden="true" />
                                <span className="hidden lg:inline">Cell tools</span>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-auto">
                                {[
                                    ["Copy", cellTools.onCopy, !cellTools.hasSelection],
                                    ...(readOnly
                                        ? []
                                        : [
                                              ["Clear", cellTools.onClear, !cellTools.hasSelection],
                                              [
                                                  "Fill down",
                                                  cellTools.onFillDown,
                                                  !cellTools.canFill,
                                              ],
                                              [
                                                  "Fill right",
                                                  cellTools.onFillRight,
                                                  !cellTools.canFill,
                                              ],
                                          ]),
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
                                {/* On phones, what the row has no room for. */}
                                {canDiscard && (
                                    <DropdownMenuItem
                                        className="sm:hidden"
                                        onClick={onDiscard}
                                        disabled={changeCount === 0 || saving}
                                    >
                                        Discard changes
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuGroup className="sm:hidden">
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
                    </>
                )}
                <div className="ml-auto flex shrink-0 items-center gap-1">
                    <div className="hidden sm:block">
                        <RecordShortcutsHelp
                            open={shortcuts.open}
                            onOpenChange={shortcuts.onOpenChange}
                        />
                    </div>
                    {cellTools && (
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        aria-label="View"
                                        className="hidden sm:inline-flex"
                                    />
                                }
                            >
                                <EyeIcon aria-hidden="true" />
                                <span className="hidden lg:inline">View</span>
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
                    {fullScreen && (
                        <ToolButton
                            label="Full screen"
                            icon={fullScreen.on ? Minimize2Icon : Maximize2Icon}
                            onClick={fullScreen.onToggle}
                            pressed={fullScreen.on}
                        />
                    )}
                </div>
            </div>
            <p id={`${reasonId}-help`} className="sr-only">
                Your students see it with each change to a score they already had.
            </p>
        </div>
    );
});
