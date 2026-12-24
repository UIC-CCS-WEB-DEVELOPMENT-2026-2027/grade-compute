// @vitest-environment jsdom
// The pill editor (F10): criteria split down to a third level, and a handle
// moved by dragging it and with the keyboard. The maths is tested in
// src/lib/rules.test.js.
import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultTree, createStandardTree } from "@/lib/rules";
import { PillEditor } from "./PillEditor";

function Editor({ initialTree }) {
    const [tree, setTree] = useState(initialTree);
    return <PillEditor tree={tree} onChange={setTree} structureLocked={false} />;
}

function click(name) {
    fireEvent.click(screen.getByRole("button", { name }));
}

beforeEach(() => {
    // jsdom has no pointer capture.
    Element.prototype.setPointerCapture = vi.fn();
});

afterEach(() => {
    cleanup();
    delete Element.prototype.setPointerCapture;
});

describe("the criteria's levels", () => {
    it("splits a criterion down to a third level, and no further", () => {
        render(<Editor initialTree={createDefaultTree()} />);

        click("Split Criteria 1 into subcriteria");
        const second = screen.getByRole("region", { name: "Criteria 1 breakdown" });
        fireEvent.click(
            within(second).getByRole("button", { name: "Split SubCriteria 1 into subcriteria" }),
        );
        const third = screen.getByRole("region", { name: "SubCriteria 1 breakdown" });

        expect(within(third).getByLabelText("SubCriteria 1 percentage").value).toBe("100");
        expect(within(third).queryByRole("button", { name: /^Split/ })).toBeNull();

        fireEvent.click(within(third).getByRole("button", { name: "Add a criterion" }));
        expect(within(third).getAllByRole("textbox")).toHaveLength(2);
    });
});

describe("a handle", () => {
    function renderTwo() {
        render(<Editor initialTree={createDefaultTree()} />);
        click("Add a criterion");
        const handle = screen.getByRole("slider");
        return { handle, start: Number(handle.getAttribute("aria-valuenow")) };
    }

    it("moves with the arrow keys, Home and End", () => {
        const { handle, start } = renderTwo();
        const value = () => Number(screen.getByRole("slider").getAttribute("aria-valuenow"));

        fireEvent.keyDown(handle, { key: "ArrowLeft" });
        expect(value()).toBe(start - 1);
        fireEvent.keyDown(handle, { key: "ArrowLeft", shiftKey: true });
        expect(value()).toBe(start - 11);
        fireEvent.keyDown(handle, { key: "Home" });
        expect(value()).toBe(1);
        fireEvent.keyDown(handle, { key: "End" });
        expect(value()).toBe(99);
    });

    it("moves when it is dragged", () => {
        const { handle } = renderTwo();
        const [left, right] = ["Criteria 1", "Criteria 2"].map(
            (name) =>
                screen.getByLabelText(`${name} percentage`).closest("[role=group]")
                    .previousElementSibling,
        );
        left.getBoundingClientRect = () => ({ left: 0, right: 500 });
        right.getBoundingClientRect = () => ({ left: 500, right: 1000 });

        fireEvent.pointerDown(handle, { pointerId: 1, clientX: 500 });
        fireEvent.pointerMove(handle, { pointerId: 1, clientX: 300 });
        fireEvent.pointerUp(handle, { pointerId: 1, clientX: 300 });
        fireEvent.pointerMove(handle, { pointerId: 1, clientX: 800 });

        expect(screen.getByLabelText("Criteria 1 percentage").value).toBe("30");
        expect(screen.getByLabelText("Criteria 2 percentage").value).toBe("70");
    });

    it("says what it divides, in every level", () => {
        render(<Editor initialTree={createStandardTree()} />);

        const sliders = screen.getAllByRole("slider");
        expect(sliders).toHaveLength(2);
        for (const slider of sliders) {
            expect(slider.getAttribute("aria-label")).toMatch(/^Divider between .+ and .+$/);
            expect(slider.tabIndex).toBe(0);
        }
    });
});
