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

    const row = (enrolmentId, subjectCode, canPlan) => ({
        enrolmentId,
        subjectCode,
        subjectName: `Subject ${subjectCode}`,
        expectedGrade: null,
        canPlan,
    });
    const renderPicker = (subjects) =>
        render(
            <MemoryRouter>
                <SandboxSubjectPicker subjects={subjects} onClose={() => {}} />
            </MemoryRouter>,
        );

    it("lists only the subjects whose sandbox is open (F27)", () => {
        renderPicker([row(1, "IT101", true), row(2, "IT102", false)]);
        expect(screen.getAllByRole("listitem")).toHaveLength(1);
        expect(screen.getByText("Subject IT101")).toBeTruthy();
    });

    it("says why when every subject's sandbox is closed", () => {
        renderPicker([row(2, "IT102", false)]);
        expect(screen.getByText("No subjects to plan")).toBeTruthy();
        expect(screen.queryByRole("link", { name: "Add subject" })).toBeNull();
    });
});
