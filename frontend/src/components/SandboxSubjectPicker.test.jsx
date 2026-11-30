// @vitest-environment jsdom
// The sandbox subject picker with no subjects (F23, T-JM-20): it says so and
// links to the add-subject form on My Subjects, closing the picker.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SandboxSubjectPicker } from "./SandboxSubjectPicker";

afterEach(cleanup);

describe("SandboxSubjectPicker", () => {
    it("offers to add a subject when there are none", () => {
        const onClose = vi.fn();
        render(
            <MemoryRouter>
                <SandboxSubjectPicker subjects={[]} onClose={onClose} />
            </MemoryRouter>,
        );

        expect(screen.getByText("No subjects yet")).toBeTruthy();
        expect(screen.getByText("Add a subject to plan its target grade here.")).toBeTruthy();
        const link = screen.getByRole("link", { name: "Add subject" });
        expect(link.getAttribute("href")).toBe("/student/subject?add=subject");

        fireEvent.click(link);
        expect(onClose).toHaveBeenCalled();
    });
});
