// Everything "Make a rule from a file" needs once a file is chosen. The dialog
// loads it as its own chunk, so nobody else downloads the file code.
import { FileProblem } from "@/lib/spreadsheet/fileProblem";
import { MAX_FILE_BYTES, readWorkbook } from "@/lib/spreadsheet/readWorkbook";

export { getSheetsToShow, hasEnoughNumbers } from "@/features/class-file/lib/sheetQuestions";
export { findSameRule, readRules } from "./readRules";
export { startFromFile } from "./ruleFileStart";

// The workbook in a file the professor chose. Throws a FileProblem for a file
// that can't be read.
export async function readRuleFile(file) {
    if (file.size > MAX_FILE_BYTES) throw new FileProblem("big");
    return readWorkbook(new Uint8Array(await file.arrayBuffer()));
}
