// The class record sheet's header rows, kept in view (spec/roles/professor.md
// §5, §11): the rule's criteria as groups with Computed and Attendance beside
// them, then the Number of items and task rows, each heading with its menu.
import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RecordCell } from "@/features/professor/components/RecordCell";
import { cellKind } from "@/features/professor/lib/recordGrid";
import { CELL, GROUP_TONE, NAME_CELL, TASK_BAR } from "@/features/professor/lib/recordStyles";
import { cn } from "@/lib/utils";

// A heading's ▾ menu. items: [{ label, onSelect, destructive, note }].
function HeaderMenu({ label, items }) {
    if (!items.length) return null;
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        tabIndex={-1}
                        aria-label={label}
                        className="ml-auto shrink-0"
                        onPointerDown={(event) => event.stopPropagation()}
                    />
                }
            >
                <ChevronDownIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <MenuItems items={items} />
        </DropdownMenu>
    );
}

function MenuItems({ items }) {
    return (
        <DropdownMenuContent align="start" className="w-auto">
            <DropdownMenuGroup>
                {items.map((item) =>
                    item.note ? (
                        <DropdownMenuLabel key={item.label} className="max-w-56 font-normal">
                            {item.label}
                        </DropdownMenuLabel>
                    ) : (
                        <DropdownMenuItem
                            key={item.label}
                            variant={item.destructive ? "destructive" : "default"}
                            onClick={item.onSelect}
                        >
                            {item.label}
                        </DropdownMenuItem>
                    ),
                )}
            </DropdownMenuGroup>
        </DropdownMenuContent>
    );
}

// grid: what RecordGrid knows.
export function RecordHeadings({ grid }) {
    const {
        layout,
        columns,
        colors,
        sortBy,
        styled,
        read,
        withTip,
        menuItems,
        addLabel,
        groupMenu,
    } = grid;
    const headingCell = (row, column) => {
        const cell = { row, column: column.key };
        const kind = cellKind(layout, cell);
        if (!kind) {
            return (
                <th
                    key={column.key}
                    className={cn(CELL, styled(column).tone ?? "bg-card", styled(column).line)}
                />
            );
        }
        if (column.kind === "name") {
            return (
                <RecordCell
                    grid={grid}
                    key={column.key}
                    cell={cell}
                    as="th"
                    scope="row"
                    className={cn(NAME_CELL, "z-30 bg-muted font-semibold")}
                >
                    <span className="flex items-center gap-1">
                        {row === "title" ? "Task" : "Number of items"}
                        {row === "title" && (
                            <HeaderMenu label="Sorting by name" items={menuItems(cell)} />
                        )}
                    </span>
                </RecordCell>
            );
        }
        if (kind === "add") {
            return (
                <RecordCell
                    grid={grid}
                    key={column.key}
                    cell={cell}
                    as="th"
                    scope="col"
                    aria-label={addLabel(column)}
                    title={addLabel(column)}
                    className={cn(
                        "w-8 min-w-8 cursor-pointer bg-secondary px-0 text-center",
                        styled(column).line,
                    )}
                >
                    <PlusIcon aria-hidden="true" className="mx-auto size-4" />
                </RecordCell>
            );
        }
        if (kind === "folded") {
            const name = column.source?.leafName ?? "computed";
            return (
                <RecordCell
                    grid={grid}
                    key={column.key}
                    cell={cell}
                    as="th"
                    scope="col"
                    aria-label={`Show the ${name} columns`}
                    className={cn(
                        "w-10 min-w-10 cursor-pointer bg-muted px-0 text-center",
                        styled(column).line,
                    )}
                >
                    <span aria-hidden="true">…</span>
                </RecordCell>
            );
        }
        const text = read(cell);
        const deleted = column.deleted && row === "title";
        const menu = row === "title" ? menuItems(cell) : [];
        return (
            <RecordCell
                grid={grid}
                key={column.key}
                cell={cell}
                as="th"
                scope="col"
                aria-sort={
                    row === "title" &&
                    sortBy &&
                    column.source?.kind === "term" &&
                    sortBy.by === "grade"
                        ? sortBy.descending
                            ? "descending"
                            : "ascending"
                        : row === "title" &&
                            sortBy &&
                            column.kind === "absences" &&
                            sortBy.by === "absences"
                          ? sortBy.descending
                              ? "descending"
                              : "ascending"
                          : undefined
                }
                tone={styled(column).tone ?? "bg-card"}
                className={cn(
                    "max-w-32 font-semibold",
                    row === "items" && "font-normal",
                    column.kind === "task" && "w-20 min-w-20",
                    row === "title" && column.kind === "task" && TASK_BAR[styled(column).colour],
                    styled(column).line,
                    deleted && "text-record-muted-foreground line-through",
                )}
            >
                <span className="flex items-center gap-1">
                    <span className="truncate" title={text}>
                        {withTip(cell, text)}
                    </span>
                    {deleted && <span className="sr-only"> (deleted when you save)</span>}
                    {menu.length > 0 && <HeaderMenu label={`Menu for ${text}`} items={menu} />}
                </span>
            </RecordCell>
        );
    };

    const groupRows = columns.groupRows.map((cells, level) => (
        <tr key={`group-${level}`}>
            {level === 0 && (
                <th
                    scope="col"
                    rowSpan={columns.depth}
                    aria-sort={
                        sortBy?.by === "name"
                            ? sortBy.descending
                                ? "descending"
                                : "ascending"
                            : undefined
                    }
                    className={cn(CELL, NAME_CELL, "z-30 bg-muted font-semibold")}
                >
                    Student
                </th>
            )}
            {cells.map((group) => (
                <th
                    key={group.id}
                    scope="colgroup"
                    colSpan={group.colSpan}
                    rowSpan={group.rowSpan}
                    className={cn(
                        CELL,
                        "bg-card font-semibold",
                        GROUP_TONE[colors.get(group.id)],
                        group.collapsed && "px-0",
                    )}
                >
                    <span className="flex items-center gap-1">
                        <span className="truncate">{group.collapsed ? "" : group.name}</span>
                        <HeaderMenu
                            label={`Menu for the ${group.name} columns`}
                            items={groupMenu(group)}
                        />
                    </span>
                </th>
            ))}
            {level === 0 && (
                <th
                    scope="colgroup"
                    rowSpan={columns.depth}
                    colSpan={columns.computedCollapsed ? 1 : columns.computed.length}
                    className={cn(
                        CELL,
                        "border-l-input bg-muted font-semibold",
                        columns.computedCollapsed && "px-0",
                    )}
                >
                    <span className="flex items-center gap-1">
                        <span className="truncate">
                            {columns.computedCollapsed ? "" : "Computed"}
                        </span>
                        <HeaderMenu
                            label="Menu for the computed columns"
                            items={groupMenu({
                                id: "computed",
                                name: "computed",
                                collapsed: columns.computedCollapsed,
                            })}
                        />
                    </span>
                </th>
            )}
            {level === 0 && layout.columns.some((column) => column.kind === "absences") && (
                <th
                    scope="colgroup"
                    rowSpan={columns.depth}
                    colSpan={
                        layout.columns.filter(
                            (column) =>
                                ["session", "absences", "status"].includes(column.kind) ||
                                column.key === "add-session",
                        ).length
                    }
                    className={cn(CELL, "border-l-input bg-record-attendance font-semibold")}
                >
                    Attendance
                </th>
            )}
        </tr>
    ));

    const headerRows = layout.rows
        .filter((row) => row === "items" || row === "title")
        .map((row) => (
            <tr key={row}>{layout.columns.map((column) => headingCell(row, column))}</tr>
        ));

    return (
        <thead className="sticky top-0 z-20">
            {groupRows}
            {headerRows}
        </thead>
    );
}
