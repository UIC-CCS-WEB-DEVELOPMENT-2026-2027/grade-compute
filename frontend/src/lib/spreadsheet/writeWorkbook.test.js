// The .xlsx files the app writes, read back with its own reader. That Excel and
// Google Sheets open them is checked by hand (docs/BEHAVIOUR_CHECKLIST.md).
import { describe, expect, it } from "vitest";
import { cellKey } from "./cells";
import { readWorkbook } from "./readWorkbook";
import { writeWorkbook } from "./writeWorkbook";
import { openZip } from "./zip";

const SAVED_AT = "2026-12-05T08:00:00Z";
const makeSheet = (name, rows, more = {}) => ({
    name,
    cells: new Map(
        rows.flatMap((row, at) =>
            row.flatMap((cell, column) =>
                cell === null ? [] : [[cellKey(at + 1, column + 1), cell]],
            ),
        ),
    ),
    merges: [],
    frozen: { row: 1, column: 1 },
    widths: {},
    lastRow: rows.length,
    lastColumn: Math.max(...rows.map((row) => row.length)),
    ...more,
});
const read = async (...sheets) => readWorkbook(await writeWorkbook(sheets, { savedAt: SAVED_AT }));

describe("a written workbook", () => {
    it("has the texts, numbers, formulas and dates it was given", async () => {
        const { sheets, savedAt } = await read(
            makeSheet("Prelim", [
                [
                    { value: "Name" },
                    { value: 'Dela Peña & <Cruz> "Jr"' },
                    { value: 46251, style: "day" },
                ],
                [{ value: 12.5 }, { value: 40, formula: 'IF(A2>10,A2*2+15,"")' }, { value: "" }],
                [
                    { value: "1 &lt; 2 & 3" },
                    { value: "", formula: 'IF(A3="","",1)' },
                    { value: "Name" },
                ],
            ]),
            makeSheet("Grade tables", [[{ value: 0 }]]),
        );
        expect(savedAt).toBe(SAVED_AT);
        expect(sheets.map(({ name }) => name)).toEqual(["Prelim", "Grade tables"]);
        const at = (row, column) => sheets[0].cells.get(cellKey(row, column));
        expect(at(1, 2)).toMatchObject({ value: 'Dela Peña & <Cruz> "Jr"', formula: null });
        expect(at(1, 3)).toMatchObject({ value: "2026-08-17", isDate: true });
        expect(at(2, 1).value).toBe(12.5);
        expect(at(2, 2)).toMatchObject({ value: 40, formula: 'IF(A2>10,A2*2+15,"")' });
        expect(at(3, 2).formula).toBe('IF(A3="","",1)');
        expect(at(3, 3).value).toBe("Name");
        expect(at(3, 1).value).toBe("1 &lt; 2 & 3");
    });

    it("keeps merged cells, widths and what stays in place", async () => {
        const merges = [{ top: 1, left: 2, bottom: 2, right: 4 }];
        const bytes = await writeWorkbook(
            [
                makeSheet("A", [[{ value: 1 }]], {
                    merges,
                    widths: { 1: 32 },
                    frozen: { row: 4, column: 1 },
                }),
            ],
            { savedAt: SAVED_AT },
        );
        expect((await readWorkbook(bytes)).sheets[0].merges).toEqual(merges);
        const xml = new TextDecoder().decode(
            await openZip(bytes, 1e6).read("xl/worksheets/sheet1.xml"),
        );
        expect(xml).toContain('<col min="1" max="1" width="32" customWidth="1"/>');
        expect(xml).toContain('xSplit="1" ySplit="4" topLeftCell="B5"');
    });

    it.each(["=1+1", "+63 917", "-A1", "@SUM(A1)"])(
        "keeps %s a text, also once its cell is edited",
        async (text) => {
            const bytes = await writeWorkbook([makeSheet("A", [[{ value: text }]])], {
                savedAt: SAVED_AT,
            });
            const cell = (await readWorkbook(bytes)).sheets[0].cells.get("1:1");
            expect(cell).toMatchObject({ value: text, formula: null });
            const zip = openZip(bytes, 1e6);
            const decode = async (name) => new TextDecoder().decode(await zip.read(name));
            const [, style] = (await decode("xl/worksheets/sheet1.xml")).match(/r="A1" s="(\d+)"/);
            const styles = (await decode("xl/styles.xml"))
                .match(/<cellXfs.*<\/cellXfs>/)[0]
                .match(/<xf [^>]*>/g);
            expect(styles[style]).toContain('quotePrefix="1"');
        },
    );

    it("leaves out characters a file can't hold", async () => {
        const { sheets } = await read(makeSheet("A", [[{ value: "An\u0000a\u0007" }]]));
        expect(sheets[0].cells.get("1:1").value).toBe("Ana");
    });
});
