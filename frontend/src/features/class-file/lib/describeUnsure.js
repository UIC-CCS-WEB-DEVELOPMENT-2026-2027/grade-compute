// What the app isn't sure of in a class record file, in words
// (spec/roles/professor.md §12).
import { formatList } from "@/lib/format";

const UNSURE = {
    names: "which rows are students",
    items: "where the highest scores are",
    tasks: "which columns are tasks",
    grade: "which column is the term's grade",
};

// "Not sure which rows are students and which columns are tasks.", or "". unsure:
// findClassRecord's.
export const describeUnsure = (unsure) =>
    unsure.length ? `Not sure ${formatList(unsure.map((name) => UNSURE[name]))}.` : "";
