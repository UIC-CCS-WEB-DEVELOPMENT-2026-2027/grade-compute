// Everything "Make a rule from a file" needs once a file is chosen. The dialog
// loads it as its own chunk, so nobody else downloads the file code.
export { describeFileProblem, openFile } from "@/features/class-file/lib/openFile";
export { getSheetsToShow, hasEnoughNumbers } from "@/features/class-file/lib/sheetQuestions";
export { findSameRule, readRules } from "./readRules";
export { startFromFile } from "./ruleFileStart";
