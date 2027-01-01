// The class record sheet's header rows, kept in view (spec/roles/professor.md
// §5, §11): the rule's criteria as groups with Computed and Attendance beside
// them, then the Number of items and task rows, each heading with its ▾ menu.
// A heading is drawn again only when something it shows changes.
import { memo } from "react";
import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { RecordCell } from "@/features/professor/components/RecordCell";
import { RecordColumnEdge } from "@/features/professor/components/RecordColumnEdge";
import { RecordTip } from "@/features/professor/components/RecordTip";
import { cellKind, isEditable, sameCell } from "@/features/professor/lib/recordGrid";
import {
    CELL,
    COMPUTED_CELL,
    CORNER_ROOM,
    CORNER_TOP,
    GROUP_LINE,
    GROUP_NAME,
    NAME_CELL,
} from "@/features/professor/lib/recordStyles";
import { cn } from "@/lib/utils";

const ATTENDANCE_KINDS = new Set(["session", "absences", "status"]);
const isAttendance = ({ kind, key }) => ATTENDANCE_KINDS.has(kind) || key === "add-session";

// The aria-sort of the heading the rows were last sorted by.
const sortedBy = (sortBy, by) =>
    sortBy?.by === by ? (sortBy.descending ? "descending" : "ascending") : undefined;

// A heading's ▾. Every ▾ opens the sheet's one menu (menu: its handle), which
// shows what payload names: a cell, or a group. It shows while its heading is
// pointed at or chosen; always: it always shows.
function MenuButton({ menu, label, payload, always = false, className }) {
    return (
        <DropdownMenuTrigger
            handle={menu}
            payload={payload}
            render={
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    tabIndex={-1}
                    aria-label={label}
                    className={cn(
                        "shrink-0 text-record-muted-foreground tap:size-control-sm",
                        !always &&
                            "opacity-0 group-focus-within/heading:opacity-100 group-hover/heading:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100",
                        className,
                    )}
                    onPointerDown={(event) => event.stopPropagation()}
                    // A closed menu leaves the focus here. The arrow keys go on
                    // from the chosen cell (RecordGrid), not back into the menu.
                    onKeyDown={(event) => {
                        if (event.key.startsWith("Arrow")) event.preventBaseUIHandler();
                    }}
                />
            }
        >
            <ChevronDownIcon aria-hidden="true" />
        </DropdownMenuTrigger>
    );
}

// The groups' rows, one for each level of the rule. columns: getSheetColumns.
// corner: null, or what stands over "Student" (RecordHeadings').
const GroupRows = memo(function GroupRows({
    layout,
    columns,
    colors,
    sortBy,
    menu,
    corner,
    onWidth,
    onFit,
}) {
    const { depth, computedCollapsed } = columns;
    const placeOf = (test) => layout.columns.findIndex(test) + 1;
    const attendance = layout.columns.filter(isAttendance).length;
    const heading = cn(CELL, "group/heading bg-muted text-left font-semibold");
    return columns.groupRows.map((groups, level) => (
        <tr key={level} aria-rowindex={level + 1}>
            {level === 0 && (
                <th
                    scope="col"
                    rowSpan={depth}
                    aria-colindex={1}
                    aria-sort={sortedBy(sortBy, "name")}
                    className={cn(
                        CELL,
                        NAME_CELL,
                        "z-30 font-semibold",
                        corner && CORNER_ROOM,
                        corner && depth > 1 && CORNER_TOP,
                    )}
                >
                    {/* On a phone, or over narrow names, there's no room for it beside Save. */}
                    <span
                        className={cn(
                            corner === "save" && "max-sm:sr-only",
                            corner === "tightSave" && "sr-only",
                        )}
                    >
                        Student
                    </span>
                    <RecordColumnEdge column="name" onWidth={onWidth} onFit={onFit} />
                </th>
            )}
            {groups.map((group) => (
                <th
                    key={group.id}
                    scope="colgroup"
                    colSpan={group.colSpan}
                    rowSpan={group.rowSpan}
                    // After the names, and counted from 1.
                    aria-colindex={group.start + 2}
                    className={cn(
                        heading,
                        GROUP_LINE[colors.get(group.id)],
                        group.collapsed && "px-0 text-center",
                    )}
                >
                    {group.collapsed ? (
                        <MenuButton
                            menu={menu}
                            always
                            label={`Menu for the ${group.name} columns`}
                            payload={{ group }}
                        />
                    ) : (
                        <span className={GROUP_NAME}>
                            <span className="truncate" title={group.name}>
                                {group.name}
                            </span>
                            <MenuButton
                                menu={menu}
                                label={`Menu for the ${group.name} columns`}
                                payload={{ group }}
                                className="tap:opacity-100"
                            />
                        </span>
                    )}
                </th>
            ))}
            {level === 0 && (
                <th
                    scope="colgroup"
                    rowSpan={depth}
                    colSpan={computedCollapsed ? 1 : columns.computed.length}
                    aria-colindex={placeOf(
                        ({ kind, key }) => kind === "computed" || key === "fold:computed",
                    )}
                    className={cn(heading, computedCollapsed && "px-0 text-center")}
                >
                    <span className={computedCollapsed ? undefined : GROUP_NAME}>
                        {!computedCollapsed && <span>Computed</span>}
                        <MenuButton
                            menu={menu}
                            always={computedCollapsed}
                            label="Menu for the computed columns"
                            payload={{
                                group: {
                                    id: "computed",
                                    name: "computed",
                                    collapsed: computedCollapsed,
                                },
                            }}
                            className="tap:opacity-100"
                        />
                    </span>
                </th>
            )}
            {level === 0 && attendance > 0 && (
                <th
                    scope="colgroup"
                    rowSpan={depth}
                    colSpan={attendance}
                    aria-colindex={placeOf(isAttendance)}
                    className={heading}
                >
                    <span className={GROUP_NAME}>Attendance</span>
                </th>
            )}
        </tr>
    ));
});

// One cell of the Number of items or task row. text, label, hasMenu and the
// rest of what it shows: getHeadingCells'. active: the chosen cell is in its
// column. onWidth, onFit: RecordColumnEdge's.
const HeadingCell = memo(function HeadingCell({
    layout,
    row,
    index,
    text,
    label,
    hasMenu,
    active,
    sorted,
    menu,
    onWidth,
    onFit,
    ...info
}) {
    const column = layout.columns[index];
    const cell = { row, column: column.key };
    const kind = cellKind(layout, cell);
    if (!kind) return <td className={cn(CELL, "bg-card")} />;

    const shared = { as: "th", cell, index, readOnly: !isEditable(layout, cell), ...info };
    if (kind === "add" || kind === "folded") {
        return (
            <RecordCell
                {...shared}
                scope="col"
                aria-label={label}
                title={label}
                className={cn(
                    "cursor-pointer px-0 text-center text-record-muted-foreground hover:bg-secondary hover:text-primary",
                    kind === "add" ? "bg-card" : "bg-muted",
                )}
            >
                {kind === "add" ? (
                    <PlusIcon aria-hidden="true" className="mx-auto size-4" />
                ) : (
                    <span aria-hidden="true">…</span>
                )}
            </RecordCell>
        );
    }
    const isTitle = row === "title";
    const isName = column.kind === "name";
    const name = isName ? (isTitle ? "Task" : "Number of items") : text;
    const deleted = column.deleted && isTitle;
    // The names, and each task that has been saved.
    const hasEdge = isTitle && (isName || (column.kind === "task" && hasMenu));
    return (
        <RecordCell
            {...shared}
            scope={isName ? "row" : "col"}
            aria-sort={sorted}
            className={cn(
                "group/heading font-normal",
                isName && cn(NAME_CELL, "z-30"),
                isTitle ? "bg-muted text-left font-semibold" : !isName && "text-right tabular-nums",
                !isTitle && !isName && (kind === "computed" ? COMPUTED_CELL : "bg-card"),
                isTitle && active && !isName && !deleted && "bg-border",
                (deleted || (!isTitle && !isName)) && "text-record-muted-foreground",
                deleted && "line-through",
            )}
        >
            <span className={cn("flex items-center", !isTitle && !isName && "justify-end")}>
                <span className="truncate" title={name}>
                    <RecordTip error={info.error}>{name}</RecordTip>
                </span>
                {deleted && <span className="sr-only"> (deleted when you save)</span>}
                {hasMenu && (
                    <MenuButton
                        menu={menu}
                        label={`Menu for ${isName ? "the names" : name}`}
                        payload={{ cell }}
                        className={
                            isName
                                ? "ml-auto tap:opacity-100"
                                : cn(
                                      "absolute top-1/2 right-0.5 -translate-y-1/2 bg-card tap:invisible tap:group-focus-within/heading:visible tap:group-focus-within/heading:delay-300 tap:aria-expanded:visible",
                                      hasEdge && "pointer-fine:right-1.5",
                                  )
                        }
                    />
                )}
            </span>
            {hasEdge && <RecordColumnEdge column={column.key} onWidth={onWidth} onFit={onFit} />}
        </RecordCell>
    );
});

// layout: getGridLayout. columns: getSheetColumns. headings: getHeadingCells.
// parts: the columns to draw (getColumnSegments). colors: each criterion's
// colour number. sortBy: the sort the rows were last put in, or null. menu: the
// sheet's menu handle. focus, tabStop, bounds, editor, draft, corner, onWidth
// and onFit: RecordGrid's.
export function RecordHeadings({
    layout,
    columns,
    headings,
    parts,
    colors,
    sortBy,
    menu,
    focus,
    tabStop,
    bounds,
    editor,
    draft,
    corner,
    onWidth,
    onFit,
}) {
    const headerRows = layout.rows.filter((row) => row === "items" || row === "title");
    const sortOf = (column) => {
        if (column.source?.kind === "term") return sortedBy(sortBy, "grade");
        return column.kind === "absences" ? sortedBy(sortBy, "absences") : undefined;
    };
    return (
        <thead className="sticky top-0 z-20">
            <GroupRows
                layout={layout}
                columns={columns}
                colors={colors}
                sortBy={sortBy}
                menu={menu}
                corner={corner}
                onWidth={onWidth}
                onFit={onFit}
            />
            {headerRows.map((row, place) => (
                <tr key={row} aria-rowindex={columns.depth + place + 1}>
                    {parts.map((part) => {
                        if (!("index" in part)) {
                            return (
                                <td
                                    key={`gap-${part.from}`}
                                    colSpan={part.to - part.from}
                                    aria-hidden="true"
                                    className="bg-muted"
                                />
                            );
                        }
                        const column = layout.columns[part.index];
                        const cell = { row, column: column.key };
                        const chosen = sameCell(focus, cell);
                        const {
                            text,
                            label,
                            menu: hasMenu,
                            error,
                            unsaved,
                        } = headings[row][column.key];
                        return (
                            <HeadingCell
                                key={column.key}
                                layout={layout}
                                row={row}
                                index={part.index}
                                text={chosen && draft !== null ? draft : text}
                                label={label}
                                hasMenu={hasMenu}
                                error={error}
                                unsaved={unsaved}
                                menu={menu}
                                onWidth={onWidth}
                                onFit={onFit}
                                active={focus?.column === column.key}
                                sorted={row === "title" ? sortOf(column) : undefined}
                                chosen={chosen}
                                tabStop={sameCell(tabStop, cell)}
                                selected={
                                    bounds !== null &&
                                    place >= bounds.top &&
                                    place <= bounds.bottom &&
                                    part.index >= bounds.left &&
                                    part.index <= bounds.right
                                }
                                editor={chosen ? editor : null}
                            />
                        );
                    })}
                </tr>
            ))}
        </thead>
    );
}
