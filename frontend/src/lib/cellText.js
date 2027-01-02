// Text that leaves the app for a spreadsheet: copied from the class record, or saved
// as a file.

// What a spreadsheet would work out as a formula. A plain number is only a number.
const FORMULA = /^(?![+-]?\d+(\.\d+)?$)[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/;

export function isFormulaText(text) {
    return FORMULA.test(text.trimStart());
}
