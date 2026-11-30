// @vitest-environment jsdom
// The Dashboard's empty states (F23, F2a; T-JM-20): no made-up updates, and a
// new student's empty grade history opens the add-subject form.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { seedBrowser, setupBrowserTests } from "@/test/browser.js";
import { makeSeedDb } from "@/test/fixtures.js";
import { RequireStudent } from "@/app/RequireStudent";
import { StudentDashboard } from "./StudentDashboard";

setupBrowserTests();

function renderPage(db = makeSeedDb()) {
    seedBrowser(db);
    return render(
        <MemoryRouter>
            <RequireStudent>
                <StudentDashboard />
            </RequireStudent>
        </MemoryRouter>,
    );
}

// The seed database with the signed-in student (U1) in no class.
function newStudentDb() {
    const db = makeSeedDb();
    db.classes.forEach((classItem) => {
        classItem.studentRecords = classItem.studentRecords.filter(
            (record) => record.studentId !== "U1",
        );
    });
    return db;
}

describe("Recent Updates", () => {
    it("shows that there are no updates yet instead of sample ones", () => {
        renderPage();

        expect(screen.getByText("No updates yet")).toBeTruthy();
        expect(screen.getByText("Your professors' posted grades will show here.")).toBeTruthy();
        expect(screen.queryByText(/posted an official grade/)).toBeNull();
    });
});

describe("grade history for a new student", () => {
    it("says there is no history yet, for the term shown", () => {
        renderPage(newStudentDb());

        expect(screen.getByText("No grade history yet")).toBeTruthy();
        expect(
            screen.getByText("Each subject's Prelim grade shows here after its first scored task."),
        ).toBeTruthy();
    });

    it("opens the add-subject form with focus on its first field", () => {
        renderPage(newStudentDb());
        expect(screen.queryByText("New Subject Request")).toBeNull();

        const history = screen.getByRole("region", { name: "Prelim Grade History" });
        fireEvent.click(within(history).getByRole("button", { name: "Add subject" }));

        expect(screen.getByText("New Subject Request")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Subject code"));
    });

    it("keeps the table's own button from moving focus", () => {
        renderPage(newStudentDb());

        fireEvent.click(screen.getByRole("button", { name: "+ Add subject" }));

        expect(screen.getByText("New Subject Request")).toBeTruthy();
        expect(document.activeElement).not.toBe(screen.getByLabelText("Subject code"));
    });
});
