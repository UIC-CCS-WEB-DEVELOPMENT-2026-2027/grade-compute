// The "pill" grade computation rule editor.
// It draws one pill for the total grade, then one pill for every criterion
// that has subcriteria, indented by depth.
//
// Props:
// - tree: criteria tree from rules.js (ruleToTree() or createDefaultTree())
// - onChange(newTree): called with the updated tree after every valid edit
// - structureLocked: true hides add, delete, rename, and split (Phase 1)
// - shortened: ids of criteria whose names were cut to fit, for a rule from a file
import { PillLevel } from "./PillLevel";

function getLevels(node, depth = 0) {
    if (!node?.children?.length) return [];
    return [
        { id: node.id, depth },
        ...node.children.flatMap((child) => getLevels(child, depth + 1)),
    ];
}

export function PillEditor({ tree, onChange, structureLocked = true, shortened = [] }) {
    const levels = getLevels(tree);

    return (
        <div className="flex flex-col gap-7">
            {levels.map((level) => (
                <PillLevel
                    key={level.id}
                    tree={tree}
                    levelId={level.id}
                    depth={level.depth}
                    structureLocked={structureLocked}
                    shortened={shortened}
                    onChange={onChange}
                />
            ))}
            <p className="m-0 max-w-prose type-small text-muted-foreground">
                Type a percentage or drag a handle. The difference comes from the criterion on the
                right, or from the left for the last one. Hover over, tap, or tab to a parent name
                to see its full breakdown.
            </p>
        </div>
    );
}
