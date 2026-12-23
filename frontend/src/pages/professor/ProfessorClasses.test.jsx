// @vitest-environment jsdom
// The professor's classes (spec/roles/professor.md §2, T-JM-65): the semester's
// classes, the empty state, another semester, and New class with the
// browser's checks and the API's messages.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ProfessorClasses } from "./ProfessorClasses";

setupBrowserTests();

const PROFESSOR = { ...TEST_STUDENT, id: 9, name: "Ana Lim", role: "professor" };
const RULE = { id: 7, ruleName: "Web Lab Rule", canEdit: true, isTemplate: false };
const CLASS = {
    id: 4,
    subjectCode: "QA203",
    subjectName: "Web Development",
    programSection: "BSIT-2A",
    semester: "first",
    academicYear: "2026-2027",
    units: 3,
    joinCode: "ABCD2345",
    studentCount: 2,
    rule: RULE,
    updatedAt: "t1",
};

function Opened() {
    const location = useLocation();
    return <p>Opened {location.pathname}</p>;
}

async function renderPage(routes, url = "/professor/classes") {
    const server = fakeApi({
        "GET /user": () => ({ data: PROFESSOR }),
        "GET /semesters/current": () => ({
            data: { semester: "first", academicYear: "2026-2027" },
        }),
        "GET /rules": () => ({
            data: [
                RULE,
                { ...RULE, id: 1, ruleName: "Template", canEdit: false, isTemplate: true },
            ],
        }),
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route
                    path="/professor/classes"
                    element={
                        <RequireRole roles={["professor"]}>
                            <ProfessorClasses />
                        </RequireRole>
                    }
                />
                <Route path="*" element={<Opened />} />
            </Routes>
        </MemoryRouter>,
    );
    return server;
}

describe("ProfessorClasses", () => {
    it("lists the current semester's classes, each opening its class", async () => {
        const server = await renderPage({ "GET /classes": () => ({ data: [CLASS] }) });

        const link = await screen.findByRole("link", { name: /Web Development/ });
        expect(link.getAttribute("href")).toBe("/professor/classes/4");
        expect(within(link).getByText("2 students")).toBeTruthy();
        expect(within(link).getByText("Web Lab Rule")).toBeTruthy();
        // The sidebar asks for the current semester too, with no query.
        expect(server.callsTo("GET", "/classes").find((call) => call.query.semester).query).toEqual(
            {
                semester: "first",
                academicYear: "2026-2027",
            },
        );
    });

    it("says when a semester has no classes, and reads another semester", async () => {
        const server = await renderPage({ "GET /classes": () => ({ data: [] }) });

        expect(await screen.findByText("No classes in First Semester 2026–2027")).toBeTruthy();
        fireEvent.change(screen.getByLabelText("Semester"), {
            target: { value: "summer-2027-2028" },
        });
        expect(await screen.findByText("No classes in Summer 2027–2028")).toBeTruthy();
        expect(server.callsTo("GET", "/classes").at(-1).query).toEqual({
            semester: "summer",
            academicYear: "2027-2028",
        });
    });

    it("creates a class with the professor's own rule, after the browser's checks", async () => {
        const server = await renderPage({
            "GET /classes": () => ({ data: [] }),
            "POST /classes": ({ body }) => ({ status: 201, data: { data: { ...CLASS, ...body } } }),
        });
        fireEvent.click((await screen.findAllByRole("button", { name: "New class" }))[0]);
        expect(screen.getByText("Students join it with its class code.")).toBeTruthy();
        const dialog = await screen.findByRole("dialog");
        expect(
            within(dialog)
                .getAllByRole("option")
                .map((option) => option.textContent),
        ).toContain("Web Lab Rule");
        expect(within(dialog).queryByRole("option", { name: "Template" })).toBeNull();

        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Create class" }));
        });
        expect(within(dialog).getByText("Please enter the subject code.")).toBeTruthy();
        expect(server.callsTo("POST", "/classes")).toHaveLength(0);

        fireEvent.change(within(dialog).getByLabelText("Subject code"), {
            target: { value: "qa203" },
        });
        fireEvent.change(within(dialog).getByLabelText("Subject name"), {
            target: { value: "Web Development" },
        });
        fireEvent.change(within(dialog).getByLabelText("Section"), {
            target: { value: "BSIT-2A" },
        });
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Create class" }));
        });

        expect(await screen.findByText("Opened /professor/classes/4")).toBeTruthy();
        expect(server.callsTo("POST", "/classes")[0].body).toEqual({
            subjectCode: "QA203",
            subjectName: "Web Development",
            programSection: "BSIT-2A",
            semester: "first",
            academicYear: "2026-2027",
            units: 3,
            computationRuleId: 7,
        });
    });

    it("shows the API's message under its field", async () => {
        await renderPage({
            "GET /classes": () => ({ data: [] }),
            "POST /classes": () => ({
                status: 422,
                data: {
                    message: "Choose one of your own rules. Duplicate a template first to use it.",
                    errors: {
                        computationRuleId: [
                            "Choose one of your own rules. Duplicate a template first to use it.",
                        ],
                    },
                },
            }),
        });
        fireEvent.click((await screen.findAllByRole("button", { name: "New class" }))[0]);
        const dialog = await screen.findByRole("dialog");
        for (const [label, value] of [
            ["Subject code", "QA203"],
            ["Subject name", "Web Development"],
            ["Section", "BSIT-2A"],
        ]) {
            fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
        }
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Create class" }));
        });

        expect(
            await within(dialog).findByText(
                "Choose one of your own rules. Duplicate a template first to use it.",
            ),
        ).toBeTruthy();
    });
});
