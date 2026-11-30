// @vitest-environment jsdom
// The rule editor builds every save from the data as it is at that moment,
// so a change made after the page opened, such as removing a subject in the
// Sidebar, isn't overwritten (docs/ERROR_HANDLING_REVIEW.md E9), and a
// failed Duplicate says why (E15). It also shows current data after such a
// change, and saves nothing when the stored data can't be read (T-32).
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { seedBrowser, setupBrowserTests } from "@/test/browser.js";
import { makeSeedDb } from "@/test/fixtures.js";
import { duplicateRule } from "@/lib/rules";
import { RequireStudent } from "@/app/RequireStudent";
import { saveDb } from "@/services/db";
import { RuleDetailPage } from "./RuleDetailPage";

setupBrowserTests();

function renderPage(db = makeSeedDb(), url = "/student/rules/CR-1") {
    seedBrowser(db);
    return render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route
                    path="/student/rules/:ruleId"
                    element={
                        <RequireStudent>
                            <RuleDetailPage />
                        </RequireStudent>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
}

const storedDb = () => JSON.parse(localStorage.getItem("compugrade_db"));
const storedClassIds = () => storedDb().classes.map((item) => item.id);

// Another screen removes the subject from the stored data while this page is
// open, the way the Sidebar did before it moved to the API (T-JM-6).
function removeSubjectInSidebar() {
    const db = JSON.parse(localStorage.getItem("compugrade_db"));
    db.classes = db.classes.filter((item) => item.id !== "C101");
    db.subjects = db.subjects.filter((subject) =>
        db.classes.some((item) => item.subjectId === subject.id),
    );
    // Its pending request went with it.
    db.verificationQueue = db.verificationQueue.filter((request) => request.subjectId !== "SUB-1");
    act(() => saveDb(db));
}

describe("saves use the data as it is now", () => {
    it("a removed subject doesn't come back after Duplicate", () => {
        renderPage();
        removeSubjectInSidebar();
        expect(storedClassIds()).toEqual([]);

        fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));

        expect(storedClassIds()).toEqual([]);
        expect(storedDb().computationRules).toHaveLength(2);
    });

    it("a removed subject doesn't come back after saving an edit", () => {
        renderPage();
        removeSubjectInSidebar();

        fireEvent.click(screen.getByRole("button", { name: "Edit" }));
        fireEvent.change(screen.getByLabelText(/^Rule name/), {
            target: { value: "Renamed rule" },
        });
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

        expect(storedClassIds()).toEqual([]);
        expect(storedDb().computationRules[0].ruleName).toBe("Renamed rule");
    });
});

describe("a failed Duplicate", () => {
    it("says why when the rule was deleted elsewhere", () => {
        const db = makeSeedDb();
        renderPage(db);
        // Another tab deletes the rule after this page opened.
        localStorage.setItem(
            "compugrade_db",
            JSON.stringify({ ...db, computationRules: [], classes: [] }),
        );

        fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));

        expect(screen.getByRole("status").textContent).toBe("This rule no longer exists.");
        expect(storedDb().computationRules).toEqual([]);
    });
});

const UNAVAILABLE = "Your changes could not be saved because local data is unavailable.";

describe("the page shows current data", () => {
    it("updates the used-by line after a subject is removed in the Sidebar", () => {
        renderPage();
        expect(screen.getByText("Used by IT101.")).toBeTruthy();

        removeSubjectInSidebar();

        expect(screen.getByText("Not used by any subject yet.")).toBeTruthy();
    });

    it("the delete dialog knows the subject was removed", () => {
        renderPage(duplicateRule(makeSeedDb(), "CR-1").db);
        removeSubjectInSidebar();

        fireEvent.click(screen.getByRole("button", { name: "Delete" }));

        expect(
            screen.getByText("No subjects use this rule. Deleting it can't be undone."),
        ).toBeTruthy();
    });

    it("keeps unsaved edits when the data changes", () => {
        renderPage();
        fireEvent.click(screen.getByRole("button", { name: "Edit" }));
        fireEvent.change(screen.getByLabelText(/^Rule name/), {
            target: { value: "Renamed rule" },
        });

        removeSubjectInSidebar();

        expect(screen.getByLabelText(/^Rule name/).value).toBe("Renamed rule");
    });
});

describe("unreadable stored data", () => {
    it("Duplicate saves nothing and says why", () => {
        renderPage();
        localStorage.setItem("compugrade_db", "not json");

        fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));

        expect(screen.getByRole("status").textContent).toBe(UNAVAILABLE);
        expect(localStorage.getItem("compugrade_db")).toBe("not json");
    });

    it("Save saves nothing and says why", () => {
        renderPage();
        fireEvent.click(screen.getByRole("button", { name: "Edit" }));
        fireEvent.change(screen.getByLabelText(/^Rule name/), {
            target: { value: "Renamed rule" },
        });
        localStorage.setItem("compugrade_db", "not json");

        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

        expect(screen.getByText(UNAVAILABLE)).toBeTruthy();
        expect(localStorage.getItem("compugrade_db")).toBe("not json");
    });

    it("Delete saves nothing and says why in the dialog", () => {
        renderPage(duplicateRule(makeSeedDb(), "CR-1").db);
        localStorage.setItem("compugrade_db", "not json");

        fireEvent.click(screen.getByRole("button", { name: "Delete" }));
        fireEvent.click(screen.getByRole("button", { name: "Delete rule" }));

        expect(screen.getByRole("alert").textContent).toBe(UNAVAILABLE);
        expect(localStorage.getItem("compugrade_db")).toBe("not json");
    });
});

describe("a rule that isn't available (F23)", () => {
    it("says so and links back to all rules", () => {
        renderPage(makeSeedDb(), "/student/rules/CR-404");

        expect(
            screen.getByRole("heading", { level: 1, name: "This rule isn't available" }),
        ).toBeTruthy();
        expect(screen.getByText("It may have been deleted.")).toBeTruthy();
        const links = screen.getAllByRole("link", { name: "All rules" });
        expect(links).toHaveLength(1);
        expect(links[0].getAttribute("href")).toBe("/student/rules");
    });
});
