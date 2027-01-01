// The class record's keyboard shortcuts (spec/roles/professor.md §11,
// T-JM-96): a popover from the bar, also opened with Ctrl+/ as in Google
// Sheets, which works while the bar is hidden too (T-JM-201).
import { KeyboardIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const GROUPS = [
    [
        "Moving",
        [
            ["Arrow keys", "Move one cell"],
            ["Ctrl + arrow", "To the row's or column's edge"],
            ["Home, End", "The row's first or last cell"],
            ["Ctrl + Home, Ctrl + End", "The sheet's first score or last cell"],
            ["Page Up, Page Down", "A screen up or down"],
            ["Tab, Shift + Tab", "The next or previous cell you type into"],
            ["Ctrl + F", "Find a student"],
            ["F6", "Between the toolbar, its cell field, the sheet and the status bar"],
        ],
    ],
    [
        "Selecting",
        [
            ["Shift + arrow", "Select a block"],
            ["Shift + Space", "Select the student's row"],
            ["Ctrl + Space", "Select the task's column"],
            ["Ctrl + A", "Select every score and mark"],
            ["Esc", "Keep only the chosen cell"],
        ],
    ],
    [
        "Editing",
        [
            ["Type", "Replace the cell"],
            ["Enter, F2", "Edit what the cell holds"],
            ["Enter, Tab", "Keep what you typed and move on"],
            ["Esc", "Stop editing without changing the cell"],
            ["Delete", "Clear the selected scores and marks"],
        ],
    ],
    [
        "Copying and filling",
        [
            ["Ctrl + C, Ctrl + X", "Copy or cut, for Excel or Google Sheets"],
            ["Ctrl + V", "Paste; onto a name, paste by name"],
            ["Ctrl + D, Ctrl + R", "Fill down or right"],
            ["", "Dragging the selection's small square fills too"],
            ["", "Show hidden columns before pasting across them"],
        ],
    ],
    [
        "Saving",
        [
            ["Ctrl + Z", "Undo"],
            ["Ctrl + Y, Ctrl + Shift + Z", "Redo"],
            ["Ctrl + S", "Save"],
            ["Ctrl + Shift + F", "Hide or show the toolbar"],
            ["Shift + F10", "The cell's or heading's menu"],
            ["Alt + Down", "The heading's menu"],
        ],
    ],
];

// open and onOpenChange: the popover, which Ctrl+/ also opens. withButton:
// false while the bar is hidden: then only the keys open it, from where this is.
export function RecordShortcutsHelp({ open, onOpenChange, withButton = true }) {
    return (
        <Popover open={open} onOpenChange={onOpenChange}>
            {withButton ? (
                <PopoverTrigger
                    render={
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Keyboard shortcuts"
                            title="Keyboard shortcuts"
                        />
                    }
                >
                    <KeyboardIcon aria-hidden="true" />
                </PopoverTrigger>
            ) : (
                <PopoverTrigger
                    nativeButton={false}
                    tabIndex={-1}
                    render={<span aria-hidden="true" className="invisible absolute inset-0" />}
                />
            )}
            <PopoverContent
                align={withButton ? "end" : "start"}
                className="max-h-picker-list w-80 overflow-y-auto"
            >
                <p className="m-0 font-semibold">Keyboard shortcuts</p>
                <p className="m-0 text-muted-foreground">On a Mac, ⌘ instead of Ctrl.</p>
                {GROUPS.map(([title, keys]) => (
                    <div key={title} className="flex flex-col gap-1">
                        <p className="m-0 font-semibold">{title}</p>
                        <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-1">
                            {keys.map(([key, what]) => (
                                <div key={what} className="contents">
                                    <dt>{key && <Kbd>{key}</Kbd>}</dt>
                                    <dd className="m-0">{what}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                ))}
            </PopoverContent>
        </Popover>
    );
}
