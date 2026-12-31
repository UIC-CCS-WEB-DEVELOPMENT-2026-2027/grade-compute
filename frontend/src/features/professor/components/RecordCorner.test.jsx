// @vitest-environment jsdom
// What stands in the sheet's corner while the bar is hidden
// (spec/roles/professor.md §11, T-JM-201).
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { setupBrowserTests } from "@/test/browser.js";
import { RecordCorner } from "./RecordCorner";

setupBrowserTests();

const renderCorner = (props = {}) =>
    render(
        <RecordCorner
            canSave={false}
            changeCount={0}
            saving={false}
            shortcuts={{ open: false }}
            {...props}
        />,
    );

describe("RecordCorner", () => {
    it("shows the bar again, and says whether a click or a key did it", () => {
        const onToggle = vi.fn();
        renderCorner({ onToggle });
        const show = screen.getByRole("button", { name: "Show the toolbar" });
        fireEvent.click(show, { detail: 1 });
        fireEvent.click(show, { detail: 0 });
        expect(onToggle.mock.calls).toEqual([[{ byKey: false }], [{ byKey: true }]]);
        // Nothing else takes a Tab stop.
        expect(screen.getAllByRole("button")).toEqual([show]);
    });

    it("has Save with its number while something is unsaved, and says it's saving", () => {
        const onSave = vi.fn();
        const { rerender } = renderCorner({ canSave: true, changeCount: 12, onSave });
        const save = screen.getByRole("button", { name: "Save 12 changes" });
        expect(save.textContent).toBe("Save12");
        fireEvent.click(save);
        expect(onSave).toHaveBeenCalledOnce();

        rerender(<RecordCorner canSave changeCount={12} saving shortcuts={{ open: false }} />);
        expect(screen.getByRole("button", { name: "Saving…" }).disabled).toBe(true);
    });
});
