// What was found in a class record file, sheet by sheet, before anything is done
// with it (spec/roles/professor.md §12). records: findClassRecords' list.
import { formatList } from "@/lib/format";

const UNSURE = {
    names: "which rows are students",
    items: "where the highest scores are",
    tasks: "which columns are tasks",
    grade: "which column is the term's grade",
};

const count = (number, word) => `${number || "no"} ${word}${number === 1 ? "" : "s"}`;

function describePart({ tasks, withoutScores, students, nameless }) {
    return `${count(tasks.length + withoutScores.length, "task")}, ${count(
        students.length + nameless.length,
        "student",
    )}`;
}

export function FileContents({ records }) {
    const unused = records.filter(({ parts }) => parts.length === 0).map(({ sheet }) => sheet.name);
    return (
        <div className="flex flex-col gap-2">
            <h3 className="m-0 type-small font-semibold text-foreground">Found in this file</h3>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0 type-small">
                {records.flatMap(({ sheet, parts }) =>
                    parts.map((part, index) => (
                        <li
                            key={`${sheet.name}-${index}`}
                            className="flex flex-col rounded-lg border border-border bg-muted px-4 py-2"
                        >
                            <span className="wrap-anywhere text-foreground">
                                <strong className="font-semibold">
                                    {parts.length > 1 && part.term
                                        ? `${sheet.name}, ${part.term.name}`
                                        : sheet.name}
                                </strong>
                                : {describePart(part)}
                            </span>
                            {part.unsure.length > 0 && (
                                <span className="text-highlight-text">
                                    Not sure {formatList(part.unsure.map((name) => UNSURE[name]))}.
                                </span>
                            )}
                        </li>
                    )),
                )}
            </ul>
            {unused.length > 0 && (
                <p className="m-0 type-small wrap-anywhere text-muted-foreground">
                    Not used: {formatList(unused)}.
                </p>
            )}
        </div>
    );
}
