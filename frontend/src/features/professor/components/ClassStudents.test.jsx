// @vitest-environment jsdom
// A class's Students tab (spec/roles/professor.md §3, T-JM-66): official grades
// and missing tasks per student and for the class, adding a student by email
// with the API's messages, and removing one after a confirmation.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ClassStudents } from "./ClassStudents";

setupBrowserTests();

const RULE = {
    criteria: [
        { id: "labs", name: "Labs", weight: 0.6, children: [] },
        { id: "exam", name: "Exam", weight: 0.4, children: [] },
    ],
    effectiveMultipliers: { labs: 0.6, exam: 0.4 },
};
const CLASS = { id: 4, subjectCode: "QA203", programSection: "BSIT-2A", rule: RULE };

function entry(id, name, lab, exam) {
    return {
        id,
        studentId: id + 100,
        name,
        email: `${name.toLowerCase()}@student.edu`,
        programSection: "BSIT-2A",
        grades: {
            prelim: {
                labs: [{ id: 1, title: "Lab 1", maxScore: 50, officialScore: lab }],
                exam: [{ id: 2, title: "Prelim Exam", maxScore: 100, officialScore: exam }],
            },
            midterm: {},
            finals: {},
        },
    };
}

async function press(name, scope = screen) {
    await act(async () => {
        fireEvent.click(scope.getByRole("button", { name }));
    });
}

describe("ClassStudents", () => {
    it("shows each student's official grades and missing tasks, and the class's", async () => {
        fakeApi({
            "GET /classes/:id/students": () => ({
                data: [entry(1, "Ana", 42, 81), entry(2, "Ben", 40, null)],
            }),
        });
        render(<ClassStudents schoolClass={CLASS} />);

        const ana = (await screen.findByText("Ana")).closest("li");
        // The Prelim grade, and the final grade so far.
        expect(within(ana).getAllByText("82.8%")).toHaveLength(2);
        expect(within(ana).getByRole("button", { name: "0 missing tasks for Ana" }).disabled).toBe(
            true,
        );

        await press("1 missing tasks for Ben");
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Prelim · Exam · Prelim Exam")).toBeTruthy();

        expect(screen.getByText("1 student: Ben")).toBeTruthy();
    });

    it("says when the class has no students", async () => {
        fakeApi({ "GET /classes/:id/students": () => ({ data: [] }) });
        render(<ClassStudents schoolClass={CLASS} />);

        expect(await screen.findByText("No students yet")).toBeTruthy();
    });

    it("adds a student by email, with the API's message under the field", async () => {
        let roster = [];
        const server = fakeApi({
            "GET /classes/:id/students": () => ({ data: roster }),
            "POST /classes/:id/students": ({ body }) => {
                if (body.email === "own@student.edu") {
                    return {
                        status: 409,
                        data: {
                            message:
                                "This student added this subject themselves. Ask them to join with the class code, so they can link it.",
                        },
                    };
                }
                roster = [entry(3, "Cara", null, null)];
                return { status: 201, data: { data: roster[0] } };
            },
        });
        render(<ClassStudents schoolClass={CLASS} />);
        const field = await screen.findByLabelText("Add a student by email");

        await press("Add student");
        expect(screen.getByText("Enter the student's email.")).toBeTruthy();

        fireEvent.change(field, { target: { value: "own@student.edu" } });
        await press("Add student");
        expect(
            await screen.findByText(
                "This student added this subject themselves. Ask them to join with the class code, so they can link it.",
            ),
        ).toBeTruthy();

        fireEvent.change(field, { target: { value: "cara@student.edu" } });
        await press("Add student");
        expect(await screen.findByText("Cara was added to the class.")).toBeTruthy();
        expect(await screen.findByText("Cara")).toBeTruthy();
        expect(server.callsTo("POST", "/classes/4/students")).toHaveLength(2);
    });

    it("removes a student after the confirmation", async () => {
        let roster = [entry(1, "Ana", 42, 81)];
        const server = fakeApi({
            "GET /classes/:id/students": () => ({ data: roster }),
            "DELETE /classes/:id/students/:studentId": () => {
                roster = [];
                return { status: 204 };
            },
        });
        render(<ClassStudents schoolClass={CLASS} />);

        await screen.findByText("Ana");
        await press("Remove Ana");
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Remove Ana from QA203 BSIT-2A?")).toBeTruthy();
        await press("Remove student", within(dialog));

        expect(await screen.findByText("No students yet")).toBeTruthy();
        expect(server.callsTo("DELETE", "/classes/4/students/101")).toHaveLength(1);
    });
});
