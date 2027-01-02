// Everything "Make a rule from a file" needs once a file is chosen. The dialog
// loads it as its own chunk, so nobody else downloads the file code.
import { FileProblem } from "@/lib/spreadsheet/fileProblem";
import { MAX_FILE_BYTES, readWorkbook } from "@/lib/spreadsheet/readWorkbook";
import { readRules } from "./readRules";

export { findSameRule } from "./readRules";
export { startFromFile } from "./ruleFileStart";

// What a file the professor chose says about its rules (readRules). Throws a
// FileProblem for a file that can't be read.
export async function readRuleFile(file) {
    if (file.size > MAX_FILE_BYTES) throw new FileProblem("big");
    return readRules(await readWorkbook(new Uint8Array(await file.arrayBuffer())));
}
