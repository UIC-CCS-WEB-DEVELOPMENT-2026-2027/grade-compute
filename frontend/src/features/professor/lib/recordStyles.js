// The class record's look (spec/roles/professor.md §11, T-JM-200), shared by
// the term sheets and the Summary sheet: white cells with thin lines between
// them, light grey headings and names, and each criterion's rule colour as a
// line under its group's heading.

// Every cell: one row's height, with a line on its right and under it.
export const CELL = "h-record-row border-r border-b border-border px-2 whitespace-nowrap";
// A name, or a heading over the names: it stays in view on the left.
export const NAME_CELL = "sticky left-0 z-10 truncate bg-muted text-left";
// Room beside "Student" for the button that shows the bar again (RecordCorner).
export const CORNER_ROOM = "pl-11 tap:pl-13";
// In a corner more than one row high, "Student" is level with that button.
export const CORNER_TOP = "pt-2.5 align-top tap:pt-3.5";
// A value the record works out, on a fainter grey than the headings.
export const COMPUTED_CELL = "bg-record-calm text-record-muted-foreground";
// How wide the Summary sheet's names are. A term sheet's start as wide, and
// can be changed (record-names in index.css).
export const NAME_WIDTH = "w-36 sm:w-52";
// A group's name stays beside the names while the group's columns scroll past.
export const GROUP_NAME =
    "sticky left-(--record-names-past) flex w-fit max-w-full items-center gap-1";

// A student's status, beside its word: Consult on the warning tint, Drop on
// the destructive colour with white text (5.34:1).
export const STATUS_STYLES = {
    Consult: "bg-warning-soft font-semibold text-foreground",
    Drop: "bg-destructive font-semibold text-primary-foreground",
};

// The line under a criterion's group heading, in its rule colour (lib/rules.js
// getCriterionColors), written out so Tailwind sees each class.
export const GROUP_LINE = {
    1: "border-b-2 border-b-criteria-1",
    2: "border-b-2 border-b-criteria-2",
    3: "border-b-2 border-b-criteria-3",
    4: "border-b-2 border-b-criteria-4",
    5: "border-b-2 border-b-criteria-5",
    6: "border-b-2 border-b-criteria-6",
    7: "border-b-2 border-b-criteria-7",
    8: "border-b-2 border-b-criteria-8",
};

// How wide each of a term sheet's columns is, by what it holds. The sheet's
// columns have set widths, because most of their cells aren't drawn; the
// widths are measured from the page (hooks/useRecordWindow.js).
const COMPUTED_WIDTHS = {
    task: "w-22",
    criterion: "w-24",
    term: "w-28",
    scale: "w-19",
    descriptor: "w-28",
};

// column: the grid's (getGridLayout). columns: getSheetColumns. outcomes: the
// footer's, by criterion, whose words need more room.
export function getColumnWidth(column, columns, outcomes) {
    const { kind, source } = column;
    if (kind === "name") return "w-(--record-names)";
    if (kind === "folded") return "w-10";
    if (kind === "add") {
        // Alone in its group, it makes room for the group's name.
        const isAlone =
            source.leafId &&
            columns.raw.filter((item) => item.leafId === source.leafId).length === 1;
        return isAlone ? "w-28" : "w-8";
    }
    if (kind === "computed") {
        if (outcomes?.[source.id]) return "w-38";
        return COMPUTED_WIDTHS[source.kind];
    }
    if (kind === "session") return column.isNew ? "w-34" : "w-19";
    if (kind === "absences") return "w-24";
    if (kind === "status") return "w-22";
    return "w-19";
}
