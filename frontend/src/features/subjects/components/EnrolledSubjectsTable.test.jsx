// @vitest-environment jsdom
// The Enrolled Subjects table's empty states (F23, T-JM-20): no subjects yet,
// nothing needing attention, and nothing matching, each with its next step.
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { setupBrowserTests } from "@/test/browser.js";
import { EnrolledSubjectsTable } from "./EnrolledSubjectsTable";

setupBrowserTests();

function row(overrides = {}) {
    return {
        enrolmentId: 101,
        subjectCode: "IT101",
        subjectName: "Computer Systems Servicing",
        professor: "Prof. Maria Santos",
        officialGrade: 90,
        expectedGrade: 90,
        status: "passing",
        ...overrides,
    };
}

function renderTable(props = {}) {
    return render(
        <MemoryRouter>
            <EnrolledSubjectsTable {...props} />
        </MemoryRouter>,
    );
}

describe("EnrolledSubjectsTable professor (T-JM-171)", () => {
    it.each([
        [false, 1],
        [true, 0],
        [null, 0],
    ])("marks one who isn't verified (%s)", (professorVerified, badges) => {
        renderTable({ subjects: [row({ professorVerified })] });
        expect(screen.queryAllByText("Not verified")).toHaveLength(badges);
    });
});

describe("EnrolledSubjectsTable empty states", () => {
    it("offers to add the first subject, with focus in the form", () => {
        renderTable({ subjects: [] });

        expect(screen.getByText("No subjects yet")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Add subject" }));

        expect(screen.getByText("New subject")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Subject code"));
    });

    it("names the semester on My Subjects", () => {
        renderTable({ subjects: [], semesterLabel: "First Semester 2026–2027" });

        expect(screen.getByText("No subjects in First Semester 2026–2027")).toBeTruthy();
        expect(
            screen.getByText("Add a subject for this semester to track its grades."),
        ).toBeTruthy();
    });

    it("says nothing needs attention when every subject is passing", () => {
        renderTable({ subjects: [row()] });

        fireEvent.click(screen.getByRole("button", { name: "Needs attention" }));

        expect(screen.getByText("Nothing needs attention")).toBeTruthy();
        expect(screen.getByText("Subjects below the 75% passing grade show here.")).toBeTruthy();
    });

    it("clears a search that matches nothing", () => {
        renderTable({ subjects: [row()] });

        fireEvent.change(screen.getByLabelText("Search subjects"), {
            target: { value: "chemistry" },
        });
        expect(screen.getByText("No subjects match")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Show all subjects" })).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Clear search" }));

        expect(screen.getByLabelText("Search subjects").value).toBe("");
        expect(screen.getByText("Computer Systems Servicing")).toBeTruthy();
    });

    it("offers both ways out when a search finds nothing among subjects needing attention", () => {
        renderTable({ subjects: [row({ status: "below", expectedGrade: 60 })] });

        fireEvent.click(screen.getByRole("button", { name: /Needs attention/ }));
        fireEvent.change(screen.getByLabelText("Search subjects"), {
            target: { value: "chemistry" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Show all subjects" }));

        expect(screen.getByRole("button", { name: "Clear search" })).toBeTruthy();
        expect(
            screen.getByRole("button", { name: "All subjects" }).getAttribute("aria-pressed"),
        ).toBe("true");
    });

    it("offers to join a professor's class with its code instead", () => {
        renderTable({ subjects: [] });

        fireEvent.click(screen.getByRole("button", { name: "Add subject" }));
        fireEvent.click(screen.getByRole("tab", { name: "Join with a class code" }));

        expect(screen.getByText("Join a Professor's Class")).toBeTruthy();
        expect(screen.queryByText("New subject")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(screen.queryByText("Join a Professor's Class")).toBeNull();
    });
});

describe("EnrolledSubjectsTable filter", () => {
    it("counts the subjects that need attention and shows only them", () => {
        renderTable({
            subjects: [
                row({ statusLabel: "Passing" }),
                row({
                    enrolmentId: 102,
                    subjectCode: "GE105",
                    subjectName: "Ethics",
                    expectedGrade: 70,
                    status: "below",
                    statusLabel: "Below passing",
                }),
            ],
        });
        fireEvent.click(screen.getByRole("button", { name: /^Needs attention\s*1$/ }));
        expect(screen.getByText("Ethics")).toBeTruthy();
        expect(screen.getByText("Below passing")).toBeTruthy();
        expect(screen.queryByText("Computer Systems Servicing")).toBeNull();
    });
});

describe("EnrolledSubjectsTable by grade status (F27)", () => {
    const cells = (props) => {
        renderTable({ subjects: [row(props)] });
        return screen
            .getByRole("link", { name: "Open IT101" })
            .closest("tr")
            .querySelectorAll("td");
    };

    it("shows the final grade under review, with no expected grade", () => {
        const [, official, expected] = cells({ stage: "review", expectedGrade: null });
        expect(official.textContent).toContain("90%");
        expect(official.textContent).toContain("Final grade, under review");
        expect(expected.textContent).toContain("Replaced by your final grade");
        expect(expected.textContent).not.toContain("No scores yet");
    });

    it("says a finalized grade is final", () => {
        const [, official] = cells({ stage: "final", expectedGrade: null });
        expect(official.textContent).toContain("Final grade");
        expect(official.textContent).not.toContain("under review");
    });

    it("has no way to add a subject when canAdd is false", () => {
        renderTable({ subjects: [], semesterLabel: "Summer 2025–2026", canAdd: false });
        expect(screen.queryByRole("button", { name: /Add subject/ })).toBeNull();
        expect(screen.getByText("The subjects you took this semester show here.")).toBeTruthy();
    });
});
