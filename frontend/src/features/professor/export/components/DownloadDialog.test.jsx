// @vitest-environment jsdom
// "Download as Excel" (spec/roles/professor.md §12, T-JM-227): what it asks, what
// it says, and the file each button gives, read back as a spreadsheet would.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { downloadFile } from "@/lib/dom/downloadFile";
import { readWorkbook } from "@/lib/spreadsheet/readWorkbook";
import { setupBrowserTests } from "@/test/browser.js";
import { makeExportClass } from "@/test/exportClass";
import { DownloadDialog } from "./DownloadDialog";

vi.mock("@/lib/dom/downloadFile", () => ({ downloadFile: vi.fn() }));
setupBrowserTests();
beforeEach(() => downloadFile.mockReset());

const SAVED = makeExportClass({ count: 3 });
const MIDTERM = { key: "midterm", label: "Midterm" };

function renderDialog(props = {}) {
    const calls = { onSave: vi.fn(), onDone: vi.fn(), onClose: vi.fn() };
    const draw = (more = {}) => (
        <DownloadDialog
            saved={SAVED}
            term={MIDTERM}
            itemsBelow={false}
            changeCount={0}
            canSave
            {...calls}
            {...props}
            {...more}
        />
    );
    const { rerender } = render(draw());
    return { ...calls, update: (more) => rerender(draw(more)) };
}
const button = (name) => screen.getByRole("button", { name });
const buttons = () => screen.getAllByRole("button").map(({ textContent }) => textContent);

// The file the browser was given: { name, sheets }.
async function getFile() {
    await waitFor(() => expect(downloadFile).toHaveBeenCalledTimes(1));
    const [bytes, name, type] = downloadFile.mock.calls[0];
    expect(type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    return { name, sheets: (await readWorkbook(bytes)).sheets };
}

describe("DownloadDialog", () => {
    it("says what the file holds and gives every term and the Summary", async () => {
        const { onDone, onClose } = renderDialog();
        expect(screen.getByRole("dialog", { name: /Download the class record/ })).toBeTruthy();
        expect(
            screen.getByText(
                "This file has your students' names and grades. Keep it somewhere safe.",
            ),
        ).toBeTruthy();
        expect(buttons()).toEqual(["Cancel", "Download", "Close"]);
        const all = screen.getByRole("radio", { name: "All terms and the Summary" });
        expect(all.getAttribute("aria-checked")).toBe("true");

        fireEvent.click(button("Download"));
        const { name, sheets } = await getFile();
        expect(name).toBe("CS301 BSCS-3A Class Record.xlsx");
        expect(sheets.map((sheet) => sheet.name)).toEqual([
            "Prelim",
            "Midterm",
            "Finals",
            "Summary",
        ]);
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
        expect(onDone).toHaveBeenCalledWith(name);
    });

    it("gives only the term shown when that is chosen, with the Number of items row where it is", async () => {
        renderDialog({ itemsBelow: true });
        fireEvent.click(screen.getByRole("radio", { name: "Only Midterm" }));
        fireEvent.click(button("Download"));
        const { sheets } = await getFile();
        expect(sheets.map((sheet) => sheet.name)).toEqual(["Midterm"]);
        expect(sheets[0].cells.get("5:1").value).toBe("Number of items");
    });

    it("has nothing to choose on the Summary or with one period", async () => {
        renderDialog({
            term: null,
            saved: makeExportClass({ count: 3, gradingPeriods: "whole-course" }),
        });
        expect(screen.queryByRole("radio")).toBeNull();
        fireEvent.click(button("Download"));
        const { sheets } = await getFile();
        expect(sheets.map((sheet) => sheet.name)).toEqual(["Whole course", "Summary"]);
    });

    it("downloads without the unsaved changes, and keeps them", async () => {
        const { onSave, onClose } = renderDialog({ changeCount: 1 });
        expect(
            screen.getByText("You have 1 unsaved change. The file has only what is saved."),
        ).toBeTruthy();
        expect(buttons()).toEqual([
            "Cancel",
            "Download without them",
            "Save and download",
            "Close",
        ]);
        fireEvent.click(button("Download without them"));
        await getFile();
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(onSave).not.toHaveBeenCalled();
    });

    it("saves first, then downloads what was saved", async () => {
        let finish;
        const onSave = vi.fn(() => new Promise((done) => (finish = done)));
        const { update, onClose } = renderDialog({ changeCount: 3, onSave });
        fireEvent.click(button("Save and download"));
        expect(button("Saving…").disabled).toBe(true);
        expect(button("Cancel").disabled).toBe(true);
        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
        expect(onClose).not.toHaveBeenCalled();
        expect(downloadFile).not.toHaveBeenCalled();

        const [task] = SAVED.tasks;
        const key = `901:${task.id}`;
        const savedCells = { ...SAVED.savedCells, [key]: { saved: 1, updatedAt: null } };
        await act(async () => {
            update({ saved: { ...SAVED, savedCells }, changeCount: 0 });
            finish(true);
        });
        const { sheets } = await getFile();
        expect(sheets[0].cells.get("6:2").value).toBe(1);
        expect(SAVED.savedCells[key].saved).not.toBe(1);
    });

    it("closes without a file when the save is refused, for the record says why", async () => {
        const { onClose } = renderDialog({ changeCount: 3, onSave: async () => false });
        fireEvent.click(button("Save and download"));
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(downloadFile).not.toHaveBeenCalled();
    });

    it("can't save what a finalized class still has unsaved", () => {
        renderDialog({ changeCount: 2, canSave: false });
        expect(buttons()).toEqual(["Cancel", "Download without them", "Close"]);
    });

    it("says so when the browser is too old, and when the file can't be made", async () => {
        vi.stubGlobal("CompressionStream", undefined);
        const { onClose } = renderDialog();
        fireEvent.click(button("Download"));
        expect((await screen.findByRole("alert")).textContent).toBe(
            "This browser can't make the file. Update it, or use another browser.",
        );
        vi.unstubAllGlobals();
        downloadFile.mockClear();

        fireEvent.click(button("Download"));
        await getFile();
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });
});
