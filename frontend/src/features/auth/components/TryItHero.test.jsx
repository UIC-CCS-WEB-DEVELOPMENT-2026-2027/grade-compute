// @vitest-environment jsdom
// The sign-in page's try-it hero (spec/features.md F1, T-12): the student
// calculator, the professor's small class record, the switch between them,
// and each side keeping what was typed.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { setupBrowserTests } from "@/test/browser.js";
import { TryItHero } from "./TryItHero";

setupBrowserTests();

function type(label, value) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function result(term) {
    return screen.getByText(term).nextElementSibling.textContent;
}

function switchTo() {
    fireEvent.click(screen.getByRole("switch", { name: "Professor" }));
}

function rowOf(name) {
    return within(screen.getByRole("row", { name: new RegExp(`^${name}`) }));
}

describe("TryItHero", () => {
    it("opens on the student side with the example worked out", () => {
        render(<TryItHero />);
        expect(screen.getByRole("switch", { name: "Professor" }).getAttribute("aria-checked")).toBe(
            "false",
        );
        expect(screen.getByLabelText("Quizzes weight (%)").value).toBe("30");
        expect(screen.getByLabelText("Major exam score (%)").value).toBe("");
        expect(screen.getByLabelText("Target grade (%)").value).toBe("90");
        expect(result("Grade so far")).toBe("89.6%");
        expect(result("Needed on what's left")).toBe("90.4%");
    });

    it("works the result out again as the student types", () => {
        render(<TryItHero />);
        type("Target grade (%)", "40");
        expect(result("Needed on what's left")).toBe("Target already reached");
        type("Target grade (%)", "99");
        expect(result("Needed on what's left")).toBe("Out of reach (needs over 100%)");
        type("Major exam score (%)", "70");
        expect(result("Grade so far")).toBe("79.8%");
        expect(screen.queryByText("Needed on what's left")).toBeNull();
    });

    it("marks a value that can't count as invalid and leaves it out", () => {
        render(<TryItHero />);
        type("Quizzes score (%)", "120");
        expect(screen.getByLabelText("Quizzes score (%)").getAttribute("aria-invalid")).toBe(
            "true",
        );
        expect(result("Grade so far")).toBe("92%");
    });

    it("switches to the professor's class record, graded as it's typed", () => {
        render(<TryItHero />);
        switchTo();
        expect(screen.getByRole("switch", { name: "Professor" }).getAttribute("aria-checked")).toBe(
            "true",
        );
        const table = within(screen.getByRole("table", { name: "Example class record" }));
        expect(table.getByRole("columnheader", { name: "Quizzes 40%" })).toBeTruthy();
        expect(table.getByRole("rowheader", { name: "Number of items" })).toBeTruthy();
        expect(rowOf("Student A").getByText("87.8%")).toBeTruthy();
        expect(rowOf("Student A").getByText("Passed")).toBeTruthy();
        expect(rowOf("Student B").getByText("58%")).toBeTruthy();
        expect(rowOf("Student B").getByText("Failed")).toBeTruthy();
        expect(rowOf("Passed").getByText("2")).toBeTruthy();
        expect(rowOf("Failed").getByText("1")).toBeTruthy();
        expect(rowOf("Pass rate").getByText("66.7%")).toBeTruthy();

        type("Student B, Exam score", "50");
        expect(rowOf("Student B").getByText("82%")).toBeTruthy();
        expect(rowOf("Student B").getByText("Passed")).toBeTruthy();
        expect(rowOf("Pass rate").getByText("100%")).toBeTruthy();
    });

    it("shows no grade and no pass rate once every score is cleared", () => {
        render(<TryItHero />);
        switchTo();
        for (const student of ["Student A", "Student B", "Student C"]) {
            for (const task of ["Quiz 1", "Quiz 2", "Exam"]) type(`${student}, ${task} score`, "");
        }
        expect(rowOf("Student A").getAllByText("—")).toHaveLength(2);
        expect(rowOf("Pass rate").getByText("no grades yet")).toBeTruthy();
    });

    it("keeps what was typed on each side when switching back and forth", () => {
        render(<TryItHero />);
        type("Target grade (%)", "85");
        switchTo();
        type("Student C, Exam score", "40");
        switchTo();
        expect(screen.getByLabelText("Target grade (%)").value).toBe("85");
        switchTo();
        expect(screen.getByLabelText("Student C, Exam score").value).toBe("40");
    });
});
