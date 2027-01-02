// A class record file the professor chose, read in the browser. Nothing is
// uploaded (spec/roles/professor.md §12).
import { FILE_MESSAGES, FileProblem } from "@/lib/spreadsheet/fileProblem";
import { MAX_FILE_BYTES, readWorkbook } from "@/lib/spreadsheet/readWorkbook";

// Its workbook. Throws a FileProblem for a file that can't be read.
export async function openFile(file) {
    if (file.size > MAX_FILE_BYTES) throw new FileProblem("big");
    return readWorkbook(new Uint8Array(await file.arrayBuffer()));
}

// What the professor is told when openFile throws.
export const describeFileProblem = (problem) =>
    FILE_MESSAGES[problem instanceof FileProblem ? problem.code : "damaged"];
