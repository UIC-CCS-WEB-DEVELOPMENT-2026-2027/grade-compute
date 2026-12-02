// @vitest-environment jsdom
// The parent's landing page (spec/roles/parent.md §2, §3, T-JM-76, T-JM-77):
// "Link a student" with the parent's own variant, where each request stands,
// and a card per linked student with their official subjects.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ParentStudents } from "./ParentStudents";

setupBrowserTests();

const PARENT = {
    ...TEST_STUDENT,
    id: 8,
    name: "Rosa Reyes",
    email: "rosa@mail.com",
    role: "parent",
};

function link(id, status, extra = {}) {
    return {
        id,
        relationship: "Mother",
        status,
        note: null,
        createdAt: "2026-11-10T02:00:00.000000Z",
        student: {
            id: status === "approved" ? 100 + id : null,
            name: `Student ${id}`,
            programSection: status === "approved" ? "BSIT-2A" : null,
        },
        ...extra,
    };
}

// QA203 with Quiz 1 at 18/20: an official final grade of 90.
const SUBJECT = {
    id: 7,
    class: {
        subjectCode: "QA203",
        subjectName: "Web Development",
        professorName: "Prof. Lea Santos",
        programSection: "BSIT-2A",
        semester: "first",
        academicYear: "2026-2027",
        gradingPeriods: null,
    },
    rule: {
        ruleName: "Web Lab Rule",
        criteria: [{ id: "labs", name: "Labs", weight: 1, children: [] }],
        effectiveMultipliers: { labs: 1 },
        settings: null,
    },
    grades: {
        prelim: { labs: [{ id: 1, title: "Quiz 1", maxScore: 20, officialScore: 18 }] },
        midterm: {},
        finals: {},
    },
};

async function renderPage(variant, routes = {}) {
    const server = fakeApi({
        "GET /user": () => ({ data: { ...PARENT, linkVariant: variant } }),
        "GET /parent-links": () => ({ data: [] }),
        "GET /semesters/current": () => ({
            data: { semester: "first", academicYear: "2026-2027" },
        }),
        "GET /parent/students/:id/enrolments": () => ({ data: [] }),
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={["/parent"]}>
            <RequireRole roles={["parent"]}>
                <Routes>
                    <Route path="/parent" element={<ParentStudents />} />
                </Routes>
            </RequireRole>
        </MemoryRouter>,
    );
    await screen.findByRole("form", { name: "Link a student" });
    return server;
}

function type(label, value) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function send() {
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    });
}

describe("ParentStudents (T-JM-76, T-JM-77)", () => {
    it("asks variant A for a link code and sends it to the school", async () => {
        const server = await renderPage("code", {
            "POST /parent-links": () => ({ status: 201, data: { data: link(4, "pending") } }),
        });
        expect(
            screen.getByText(/Ask the student to create a link code/, { exact: false }),
        ).toBeTruthy();
        expect(screen.queryByLabelText("Student number")).toBeNull();

        await send();
        expect(screen.getByText("Relationship is required.")).toBeTruthy();
        expect(screen.getByText("Enter the link code.")).toBeTruthy();
        expect(server.callsTo("POST", "/parent-links")).toHaveLength(0);

        type("Relationship", " Mother ");
        type("Link code", "abcd2345");
        await send();
        expect(server.callsTo("POST", "/parent-links")[0].body).toEqual({
            relationship: "Mother",
            code: "abcd2345",
        });
        expect(screen.getByText("Request sent. The school will check it.")).toBeTruthy();
        expect(screen.getByLabelText("Link code").value).toBe("");
    });

    it("shows the code's refusal under its field", async () => {
        await renderPage("code", {
            "POST /parent-links": () => ({
                status: 422,
                data: {
                    message: "This code isn't valid. Ask the student for a new one.",
                    errors: { code: ["This code isn't valid. Ask the student for a new one."] },
                },
            }),
        });
        type("Relationship", "Mother");
        type("Link code", "ZZZZ9999");
        await send();
        expect(
            screen.getByText("This code isn't valid. Ask the student for a new one."),
        ).toBeTruthy();
        expect(screen.getByLabelText("Link code").getAttribute("aria-invalid")).toBe("true");
    });

    it("asks variant B for the guardian details and shows a mismatch under the form", async () => {
        const server = await renderPage("details", {
            "POST /parent-links": () => ({
                status: 422,
                data: {
                    message: "These details don't match.",
                    errors: {
                        details: [
                            "These details don't match a student's guardian details. Ask the student to check their Settings.",
                        ],
                    },
                },
            }),
        });
        type("Relationship", "Mother");
        type("Student number", "2026-00123");
        type("Your full name", "Rosa Reyes");
        type("Your email", "rosa");
        await send();
        expect(screen.getByText("Enter a valid email address.")).toBeTruthy();

        type("Your email", "rosa@mail.com");
        await send();
        expect(server.callsTo("POST", "/parent-links")[0].body).toEqual({
            relationship: "Mother",
            studentNumber: "2026-00123",
            name: "Rosa Reyes",
            email: "rosa@mail.com",
        });
        expect(
            screen.getByText(
                "These details don't match a student's guardian details. Ask the student to check their Settings.",
            ),
        ).toBeTruthy();
    });

    it("answers variant C the same way whatever the API found", async () => {
        await renderPage("name_number", {
            "POST /parent-links": () => ({ status: 202, data: "" }),
        });
        type("Relationship", "Father");
        type("Student's full name", "Ana Reyes");
        type("Student number", "2026-00123");
        await send();
        expect(
            screen.getByText("Request sent. The student and the school will check it."),
        ).toBeTruthy();
    });

    it("shows the API's words for a request that exists, and the limit's", async () => {
        let status = 409;
        await renderPage("code", {
            "POST /parent-links": () => ({
                status,
                data: {
                    message:
                        status === 409
                            ? "You're already linked to this student, or waiting for the school to confirm."
                            : "Too Many Attempts.",
                },
            }),
        });
        type("Relationship", "Mother");
        type("Link code", "ABCD2345");
        await send();
        expect(
            screen.getByText(
                "You're already linked to this student, or waiting for the school to confirm.",
            ),
        ).toBeTruthy();

        status = 429;
        await send();
        expect(screen.getByText("Too many attempts. Try again in a minute.")).toBeTruthy();
    });

    it("lists each request that isn't approved with where it stands", async () => {
        await renderPage("code", {
            "GET /parent-links": () => ({
                data: [
                    link(1, "waiting_for_student"),
                    link(2, "pending"),
                    link(3, "rejected", { note: "Not on the school's record." }),
                    link(5, "approved"),
                ],
            }),
        });

        const requests = (await screen.findByRole("heading", { name: "Requests" })).closest(
            "[data-slot=card]",
        );
        const items = within(requests).getAllByRole("listitem");
        expect(items.map((item) => item.textContent)).toEqual([
            "Student 1as MotherWaiting for the student to confirm",
            "Student 2as MotherWaiting for the school to confirm",
            "Student 3as MotherNot approvedThis request wasn't approved. The school's note: Not on the school's record.",
        ]);
    });

    it("shows a card per linked student with this semester's official subjects", async () => {
        const server = await renderPage("code", {
            "GET /parent-links": () => ({ data: [link(5, "approved")] }),
            "GET /parent/students/:id/enrolments": () => ({ data: [SUBJECT] }),
        });

        const card = (await screen.findByRole("heading", { name: "Student 5" })).closest(
            "[data-slot=card]",
        );
        expect(within(card).getByRole("link", { name: "Student 5" }).getAttribute("href")).toBe(
            "/parent/students/105",
        );
        expect(within(card).getByText("BSIT-2A · your mother")).toBeTruthy();
        await within(card).findByText("QA203");
        expect(within(card).getByText("Web Development")).toBeTruthy();
        // Quiz 1 18/20 → 90%: the official final grade.
        expect(within(card).getByText("90%")).toBeTruthy();
        expect(within(card).getByText("Passing")).toBeTruthy();
        expect(within(card).getByText("FIRST SEMESTER 2026–2027")).toBeTruthy();
        expect(server.callsTo("GET", "/parent/students/105/enrolments")[0].query).toEqual({});
    });

    it("says when a linked student has no official subjects this semester", async () => {
        await renderPage("code", {
            "GET /parent-links": () => ({ data: [link(5, "approved")] }),
        });
        expect(await screen.findByText("No official subjects this semester")).toBeTruthy();
    });

    it("removes a link after asking", async () => {
        let links = [link(5, "approved")];
        const server = await renderPage("code", {
            "GET /parent-links": () => ({ data: links }),
            "DELETE /parent-links/:id": () => {
                links = [];
                return { status: 204 };
            },
        });
        fireEvent.click(
            await screen.findByRole("button", { name: "Remove the link with Student 5" }),
        );
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Remove the link with Student 5?")).toBeTruthy();
        expect(
            within(dialog).getByText(
                "You won't see their grades any more. To follow them again, send a new request.",
            ),
        ).toBeTruthy();

        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Remove link" }));
        });
        expect(server.callsTo("DELETE", "/parent-links/5")).toHaveLength(1);
        await waitFor(() => expect(screen.getByText("No linked students yet")).toBeTruthy());
    });

    it("says how a student shows when none is linked, with no requests list", async () => {
        await renderPage("code");
        expect(await screen.findByText("No linked students yet")).toBeTruthy();
        expect(screen.queryByRole("heading", { name: "Requests" })).toBeNull();
    });
});
