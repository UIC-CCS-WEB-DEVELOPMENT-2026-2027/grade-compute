// The class record's status colours (spec/roles/professor.md §11, T-JM-96),
// shared by the term sheets and the Summary sheet: Consult on the warning
// tint, Drop on the destructive colour with white text (5.34:1), each beside
// its word.
export const STATUS_STYLES = {
    Consult: "bg-warning-soft font-semibold",
    Drop: "bg-destructive font-semibold text-primary-foreground",
};

// Every cell of a term's sheet, and those of its frozen name column.
export const CELL = "h-record-row border-b border-l border-border px-2 whitespace-nowrap";
export const NAME_CELL =
    "sticky left-0 z-10 w-36 max-w-36 truncate border-r text-left sm:w-52 sm:max-w-52";

// A criterion's colour (lib/rules.js getCriterionColors, as on its rule's
// pages), written out so Tailwind sees each class: its group heading's tint
// and bar, the bar under its tasks' headings, and the line down its group.
export const GROUP_TONE = {
    1: "bg-criteria-1/15 border-t-4 border-t-criteria-1",
    2: "bg-criteria-2/15 border-t-4 border-t-criteria-2",
    3: "bg-criteria-3/15 border-t-4 border-t-criteria-3",
    4: "bg-criteria-4/15 border-t-4 border-t-criteria-4",
    5: "bg-criteria-5/15 border-t-4 border-t-criteria-5",
    6: "bg-criteria-6/15 border-t-4 border-t-criteria-6",
    7: "bg-criteria-7/15 border-t-4 border-t-criteria-7",
    8: "bg-criteria-8/15 border-t-4 border-t-criteria-8",
};
export const TASK_BAR = {
    1: "border-b-2 border-b-criteria-1",
    2: "border-b-2 border-b-criteria-2",
    3: "border-b-2 border-b-criteria-3",
    4: "border-b-2 border-b-criteria-4",
    5: "border-b-2 border-b-criteria-5",
    6: "border-b-2 border-b-criteria-6",
    7: "border-b-2 border-b-criteria-7",
    8: "border-b-2 border-b-criteria-8",
};
export const GROUP_LINE = {
    1: "border-l-2 border-l-criteria-1",
    2: "border-l-2 border-l-criteria-2",
    3: "border-l-2 border-l-criteria-3",
    4: "border-l-2 border-l-criteria-4",
    5: "border-l-2 border-l-criteria-5",
    6: "border-l-2 border-l-criteria-6",
    7: "border-l-2 border-l-criteria-7",
    8: "border-l-2 border-l-criteria-8",
};
