import { describe, expect, it } from "vitest";
import { collegeSheets, mastersSheets } from "@/test/classRecordFiles";
import { readTestFile } from "@/test/readTestFile";
import { makeWorkbook } from "@/test/workbook";
import { makeXlsx, makeZip } from "@/test/zip";
import { FileProblem } from "./fileProblem";
import { MAX_FILE_BYTES, readWorkbook } from "./readWorkbook";

const sheetData = (cells) =>
    `<worksheet><sheetData><row r="1">${cells}</row></sheetData></worksheet>`;

async function getProblem(bytes) {
    try {
        await readWorkbook(bytes);
        return null;
    } catch (problem) {
        expect(problem).toBeInstanceOf(FileProblem);
        return problem.code;
    }
}

describe("readWorkbook", () => {
    it.each([
        ["college.xlsx", collegeSheets],
        ["masters.xlsx", mastersSheets],
    ])("reads every cell of %s, as Excel saved it", async (file, makeSheets) => {
        const workbook = await readWorkbook(readTestFile(file));
        const expected = makeWorkbook(makeSheets());

        expect(workbook.sheets.map(({ name }) => name)).toEqual(
            expected.sheets.map(({ name }) => name),
        );
        workbook.sheets.forEach((sheet, index) => {
            const wanted = expected.sheets[index];
            expect([...sheet.cells.keys()].sort()).toEqual([...wanted.cells.keys()].sort());
            for (const [key, cell] of sheet.cells) {
                const { value, formula, isDate, isError } = wanted.cells.get(key);
                expect({ key, formula: cell.formula, isDate: cell.isDate }).toEqual({
                    key,
                    formula,
                    isDate,
                });
                expect({ key, isError: cell.isError }).toEqual({ key, isError });
                if (typeof value === "number") expect(cell.value).toBeCloseTo(value, 9);
                else expect({ key, value: cell.value }).toEqual({ key, value });
            }
            expect(sheet.merges).toHaveLength(wanted.merges.length);
            expect(sheet.merges).toEqual(expect.arrayContaining(wanted.merges));
            expect([sheet.lastRow, sheet.lastColumn]).toEqual([wanted.lastRow, wanted.lastColumn]);
        });
        expect(workbook.savedAt).toMatch(/^2027-01-/);
    });

    it("reads a file downloaded from Google Sheets", async () => {
        const { sheets, savedAt } = await readWorkbook(readTestFile("google-sheets.xlsx"));
        expect(sheets.map(({ name }) => name)).toEqual(["Whole course", "Summary", "Grade tables"]);
        expect([...sheets[0].cells.values()].filter((cell) => cell.formula).length).toBeGreaterThan(
            100,
        );
        // Google Sheets doesn't say when it was last changed.
        expect(savedAt).toBeNull();
    });

    it("reads texts, numbers, errors, days and formulas that are copied down", async () => {
        const styles = `<styleSheet><numFmts><numFmt numFmtId="170" formatCode="mmm d"/><numFmt numFmtId="171" formatCode="0.0&quot;d&quot;"/></numFmts>
            <cellXfs><xf numFmtId="0"/><xf numFmtId="170"/><xf numFmtId="171"/></cellXfs></styleSheet>`;
        const xml = `<worksheet><sheetData>
            <row r="1"><c r="A1" t="inlineStr"><is><r><t>Dela </t></r><r><t>Pe&#241;a &amp; Co</t></r></is></c>
                <c r="B1" s="1"><v>46251</v></c><c r="C1" s="2"><v>12.5</v></c><c r="D1" t="e"><f>1/0</f><v>#DIV/0!</v></c></row>
            <row r="2"><c r="A2"><f t="shared" ref="A2:A3" si="0">B2*$C$1</f><v>25</v></c><c r="B2"><v>2</v></c></row>
            <row r="3"><c r="A3"><f t="shared" si="0"/><v>37.5</v></c><c r="B3"><v>3</v></c><c r="C3" t="b"><v>1</v></c></row>
            </sheetData></worksheet>`;
        const { sheets } = await readWorkbook(makeXlsx(xml, { "xl/styles.xml": styles }));
        const get = (key) => sheets[0].cells.get(key);
        expect(get("1:1").value).toBe("Dela Peña & Co");
        expect(get("1:2")).toMatchObject({ value: "2026-08-17", isDate: true });
        expect(get("1:3")).toMatchObject({ value: 12.5, isDate: false });
        expect(get("1:4")).toMatchObject({ value: "#DIV/0!", isError: true });
        expect(get("3:1").formula).toBe("B3*$C$1");
        expect(get("3:3").value).toBe(true);
    });

    it("leaves out a cell typed by accident at the far end of the sheet", async () => {
        const xml = `<worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c><c r="C1"><v>2</v></c></row>
            <row r="1048576"><c r="XFD1048576"><v>3</v></c></row></sheetData></worksheet>`;
        const { sheets } = await readWorkbook(makeXlsx(xml));
        expect([sheets[0].lastRow, sheets[0].lastColumn]).toEqual([1, 3]);
    });

    it("says what is wrong with a file it can't read", async () => {
        const college = readTestFile("college.xlsx");
        expect(await getProblem(readTestFile("old.xls"))).toBe("old");
        expect(await getProblem(readTestFile("locked.xlsx"))).toBe("locked");
        expect(await getProblem(college.subarray(0, college.length / 2))).toBe("damaged");
        expect(await getProblem(new TextEncoder().encode("Name,Quiz 1\nAbad,9\n"))).toBe("damaged");
        expect(await getProblem(new Uint8Array(0))).toBe("damaged");
        expect(await getProblem(makeZip({ "word/document.xml": "<document/>" }))).toBe("damaged");
        expect(await getProblem(new Uint8Array(MAX_FILE_BYTES + 1))).toBe("big");
    });

    it("says a file is damaged when a part of it was changed after it was zipped", async () => {
        const bytes = makeXlsx(sheetData('<c r="A1"><v>1</v></c>'.repeat(50)));
        expect(await getProblem(bytes)).toBeNull();
        // Inside the compressed sheet, past the workbook's two small parts.
        const broken = bytes.slice();
        for (let at = 420; at < 440; at += 1) broken[at] ^= 0xff;
        expect(await getProblem(broken)).toBe("damaged");
    });

    it("refuses a file that defines its own entities", async () => {
        const xml = `<!DOCTYPE worksheet [<!ENTITY a "aaaaaaaaaa">]>${sheetData("")}`;
        expect(await getProblem(makeXlsx(sheetData("")))).toBeNull();
        expect(await getProblem(makeXlsx(xml))).toBe("damaged");
    });

    // Reading it letter by letter from each letter took minutes.
    it("isn't held up by a tag with one very long word", async () => {
        const xml = sheetData("").replace("<row", `<row ${"a".repeat(1_000_000)}`);
        const start = performance.now();
        expect(await getProblem(makeXlsx(xml))).toBeNull();
        expect(performance.now() - start).toBeLessThan(3000);
    });

    it("stops unpacking a small file that swells", async () => {
        const swelling = makeXlsx(sheetData("") + " ".repeat(60 * 1024 * 1024));
        expect(swelling.length).toBeLessThan(MAX_FILE_BYTES);
        expect(await getProblem(swelling)).toBe("big");
    });
});
