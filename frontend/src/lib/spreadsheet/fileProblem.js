// Why a spreadsheet file couldn't be read, by its code
// (spec/roles/professor.md §12):
//   old      an .xls file from before 2007
//   locked   it needs a password to open
//   damaged  not a spreadsheet, or a broken one
//   big      over 5 MB, or over 50 MB once it is unpacked

export class FileProblem extends Error {
    constructor(code) {
        super(`The file can't be read: ${code}.`);
        this.name = "FileProblem";
        this.code = code;
    }
}
