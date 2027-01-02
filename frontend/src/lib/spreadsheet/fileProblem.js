// Why a spreadsheet file couldn't be read, by its code
// (spec/roles/professor.md §12):
//   old      an .xls file from before 2007
//   locked   it needs a password to open
//   damaged  not a spreadsheet, or a broken one
//   big      over 5 MB, or over 50 MB once it is unpacked

// What the user is told, and "none" for a file with no class record in it.
export const FILE_MESSAGES = {
    old: "This is an older Excel file. Open it and save it as .xlsx, then try again.",
    locked: "This file is locked with a password. Remove the password, then try again.",
    damaged: "This file couldn't be opened. Check that it's an .xlsx file.",
    big: "This file is too big. Remove pictures or extra sheets, then try again.",
    none: "No class record was found in this file. It needs students in rows and scores in columns.",
};

export class FileProblem extends Error {
    constructor(code) {
        super(`The file can't be read: ${code}.`);
        this.name = "FileProblem";
        this.code = code;
    }
}
