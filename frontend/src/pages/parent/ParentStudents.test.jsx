// @vitest-environment jsdom
// The parent's landing page (spec/roles/parent.md §2, §3, T-JM-76): "Link a
// student" with the parent's own variant, and where each request stands.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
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
            name: `Student ${id}`,
            programSection: status === "approved" ? "BSIT-2A" : null,
        },
        ...extra,
    };
}

async function renderPage(variant, routes = {}) {
    const server = fakeApi({
        "GET /user": () => ({ data: { ...PARENT, linkVariant: variant } }),
        "GET /parent-links": () => ({ data: [] }),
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

describe("ParentStudents (T-JM-76)", () => {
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

    it("lists the linked students, then each request with where it stands", async () => {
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
        expect(await screen.findByText("Student 5")).toBeTruthy();
        expect(screen.getByText("BSIT-2A")).toBeTruthy();

        const requests = screen
            .getByRole("heading", { name: "Requests" })
            .closest("[data-slot=card]");
        const items = within(requests).getAllByRole("listitem");
        expect(items.map((item) => item.textContent)).toEqual([
            "Student 1as MotherWaiting for the student to confirm",
            "Student 2as MotherWaiting for the school to confirm",
            "Student 3as MotherNot approvedThis request wasn't approved. The school's note: Not on the school's record.",
        ]);
    });

    it("says how a student shows when none is linked, with no requests list", async () => {
        await renderPage("code");
        expect(await screen.findByText("No linked students yet")).toBeTruthy();
        expect(screen.queryByRole("heading", { name: "Requests" })).toBeNull();
    });
});
