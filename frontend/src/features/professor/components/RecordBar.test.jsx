// @vitest-environment jsdom
// The class record's bar on its own (spec/roles/professor.md §11, T-JM-201):
// what's in it and in its ⋯ menu, for an open and a finalized class, on the
// Summary sheet, and while it's hidden.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { setupBrowserTests } from "@/test/browser.js";
import { RecordBar } from "./RecordBar";

setupBrowserTests();

const CELL = {
    inputId: "bar-cell",
    place: "Ana Cruz · Quiz 2 · out of 20",
    value: "17",
    isEditable: true,
    isMark: false,
    type: "text",
    selectedCount: 1,
    stats: null,
    changes: 0,
};
const TOOLS = { hasSelection: true, canFill: true, extendNext: false };

function renderBar(props = {}) {
    render(
        <RecordBar
            isHidden={false}
            cell={CELL}
            changeCount={3}
            saving={false}
            canUndo
            canRedo
            cellTools={TOOLS}
            itemsRow="above"
            shortcuts={{ open: false }}
            fullScreen={{ on: false }}
            {...props}
        />,
    );
}

const buttons = () =>
    screen
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label") ?? button.textContent);

async function openMore() {
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    const items = await screen.findAllByRole("menuitem");
    return items.map((item) => item.textContent);
}

describe("RecordBar", () => {
    it("is one row: the button that hides it, Save, the changes, the cell, then ⋯, the keys and Full screen", async () => {
        renderBar();
        expect(buttons()).toEqual([
            "Hide the toolbar",
            "Save 3 changes",
            "Discard changes",
            "Undo",
            "Redo",
            "Done",
            "More",
            "Keyboard shortcuts",
            "Full screen",
        ]);
        expect(screen.getByLabelText("Ana Cruz · Quiz 2 · out of 20").value).toBe("17");
        // Discard changes and Redo are here for phones only.
        expect(await openMore()).toEqual([
            "Find a student",
            "Copy",
            "Cut",
            "Clear",
            "Fill down",
            "Fill right",
            "Select to here",
            "Download as Excel",
            "Discard changes",
            "Redo",
        ]);
        expect(screen.getAllByRole("menuitemradio")).toHaveLength(2);
    });

    it("says how many cells are chosen, and has Changes for a score with a history", () => {
        const onShowChanges = vi.fn();
        renderBar({ cell: { ...CELL, selectedCount: 4, changes: 2, onShowChanges } });
        expect(screen.getByText("Ana Cruz · Quiz 2 · out of 20 · 4 cells selected")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Changes (2)" }));
        expect(onShowChanges).toHaveBeenCalledOnce();
    });

    it("has P, L, A and Clear for a mark", () => {
        const onMark = vi.fn();
        renderBar({ cell: { ...CELL, isMark: true, onMark } });
        ["Present", "Late", "Absent", "Clear"].forEach((name) =>
            fireEvent.click(screen.getByRole("button", { name })),
        );
        expect(onMark.mock.calls).toEqual([["P"], ["L"], ["A"], [""]]);
        expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
    });

    it("only looks and copies in a finalized class", async () => {
        renderBar({ readOnly: true, changeCount: 0, cell: { ...CELL, isEditable: false } });
        expect(screen.getByText("Finalized")).toBeTruthy();
        expect(buttons()).toEqual([
            "Hide the toolbar",
            "More",
            "Keyboard shortcuts",
            "Full screen",
        ]);
        expect(await openMore()).toEqual([
            "Find a student",
            "Copy",
            "Select to here",
            "Download as Excel",
        ]);
    });

    it("has no cell and no cell tools on the Summary sheet, but the download and what a phone's row leaves out", async () => {
        renderBar({ cell: null, cellTools: null });
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(await openMore()).toEqual(["Download as Excel", "Discard changes", "Redo"]);
        expect(screen.queryByRole("menuitemradio")).toBeNull();
    });

    it("keeps only the cell's line while it's hidden", () => {
        renderBar({ isHidden: true });
        expect(screen.queryByRole("toolbar")).toBeNull();
        expect(buttons()).toEqual(["Done"]);
        expect(screen.getByLabelText("Ana Cruz · Quiz 2 · out of 20")).toBeTruthy();
    });
});
