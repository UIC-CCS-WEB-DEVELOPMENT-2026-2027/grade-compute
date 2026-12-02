// @vitest-environment jsdom
// One professor's class (spec/roles/professor.md §2, §3, T-JM-65): the class
// code (new code, turn off), editing the details (a rule change asks first;
// 409 shows the newer class), deleting it, and a class that isn't theirs.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ProfessorClassDetail } from "./ProfessorClassDetail";

setupBrowserTests();

const PROFESSOR = { ...TEST_STUDENT, id: 9, role: "professor" };
const RULES = [
    { id: 7, ruleName: "Web Lab Rule", canEdit: true },
    { id: 8, ruleName: "Lecture Rule", canEdit: true },
];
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
    rule: RULES[0],
    updatedAt: "t1",
};

async function renderPage(routes, tab = "") {
    const server = fakeApi({
        "GET /user": () => ({ data: PROFESSOR }),
        "GET /classes": () => ({ data: [CLASS] }),
        "GET /classes/:id": () => ({ data: CLASS }),
        "GET /rules": () => ({ data: RULES }),
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={[`/professor/classes/4${tab}`]}>
            <Routes>
                <Route
                    path="/professor/classes/:classId"
                    element={
                        <RequireRole roles={["professor"]}>
                            <ProfessorClassDetail />
                        </RequireRole>
                    }
                />
                <Route path="/professor/classes" element={<p>All classes page</p>} />
            </Routes>
        </MemoryRouter>,
    );
    return server;
}

async function press(name, within_ = screen) {
    await act(async () => {
        fireEvent.click(within_.getByRole("button", { name }));
    });
}

describe("ProfessorClassDetail", () => {
    it("shows the class and its code, makes a new one and turns joining off", async () => {
        // The API keeps the code, so reading the class again gives the new one.
        let current = CLASS;
        const server = await renderPage({
            "GET /classes/:id": () => ({ data: current }),
            "POST /classes/:id/join-code": () => {
                current = { ...current, joinCode: "WXYZ6789" };
                return { data: current };
            },
            "DELETE /classes/:id/join-code": () => {
                current = { ...current, joinCode: null };
                return { status: 204 };
            },
        });

        expect(await screen.findByRole("heading", { name: "Web Development" })).toBeTruthy();
        expect(screen.getByLabelText("Class code").textContent).toBe("ABCD2345");
        await press("New code");
        expect(await screen.findByText("WXYZ6789")).toBeTruthy();
        await press("Turn off");
        expect(
            await screen.findByText("Joining is off. Make a new code to let students join again."),
        ).toBeTruthy();
        expect(server.callsTo("DELETE", "/classes/4/join-code")).toHaveLength(1);
    });

    it("asks before changing the rule of a class with students, then saves only what changed", async () => {
        const server = await renderPage(
            {
                "PATCH /classes/:id": ({ body }) => ({
                    data: { ...CLASS, units: 4, rule: RULES[1], ...body },
                }),
            },
            "?tab=settings",
        );
        fireEvent.change(await screen.findByLabelText("Grading rule"), { target: { value: "8" } });
        fireEvent.change(screen.getByLabelText("Units"), { target: { value: "4" } });
        await press("Save changes");

        const dialog = await screen.findByRole("alertdialog");
        expect(
            within(dialog).getByText(/its 2 students will be worked out with Lecture Rule/),
        ).toBeTruthy();
        expect(server.callsTo("PATCH", "/classes/4")).toHaveLength(0);
        await press("Change rule", within(dialog));

        expect(await screen.findByText("Changes saved.")).toBeTruthy();
        expect(server.callsTo("PATCH", "/classes/4")[0].body).toEqual({
            units: 4,
            computationRuleId: 8,
            updatedAt: "t1",
        });
    });

    it("says the grading was saved, with the saved choice still shown", async () => {
        let current = { ...CLASS, gradingPeriods: "prelim-midterm-finals", officialScoreCount: 0 };
        const server = await renderPage(
            {
                "GET /classes/:id": () => ({ data: current }),
                "PATCH /classes/:id": ({ body }) => {
                    current = { ...current, ...body, updatedAt: "t2" };
                    return { data: current };
                },
            },
            "?tab=settings",
        );
        fireEvent.change(await screen.findByLabelText("Grading periods"), {
            target: { value: "three-terms" },
        });
        await press("Save grading");

        expect(await screen.findByText("Changes saved.")).toBeTruthy();
        expect(screen.getByLabelText("Grading periods").value).toBe("three-terms");
        expect(server.callsTo("PATCH", "/classes/4")[0].body).toMatchObject({
            gradingPeriods: "three-terms",
            updatedAt: "t1",
        });
    });

    it("says attendance was turned on; it has no tab of its own", async () => {
        let current = { ...CLASS, gradingPeriods: "prelim-midterm-finals", attendance: null };
        await renderPage(
            {
                "GET /classes/:id": () => ({ data: current }),
                "PATCH /classes/:id": ({ body }) => {
                    current = { ...current, ...body, updatedAt: "t2" };
                    return { data: current };
                },
            },
            "?tab=settings",
        );
        await screen.findByText("Save attendance", undefined, { timeout: 4000 });
        await act(async () => {
            fireEvent.click(screen.getByRole("switch", { name: "Take attendance" }));
        });
        await press("Save attendance");

        expect(await screen.findByText("Changes saved.")).toBeTruthy();
        expect(screen.getByLabelText("An absence counts").value).toBe("1");
        expect(screen.queryByRole("tab", { name: "Attendance" })).toBeNull();
    });

    it("opens the class record at the old Attendance address", async () => {
        await renderPage(
            {
                "GET /classes/:id": () => ({ data: { ...CLASS, tasks: [] } }),
                "GET /classes/:id/students": () => ({ data: [] }),
                "GET /classes/:id/score-changes": () => ({ data: [] }),
            },
            "?tab=attendance",
        );

        const tab = await screen.findByRole("tab", { name: "Class record" });
        expect(tab.getAttribute("aria-selected")).toBe("true");
    });

    it("shows the newer class when someone changed it meanwhile (409)", async () => {
        await renderPage(
            {
                "PATCH /classes/:id": () => ({
                    status: 409,
                    data: {
                        message: "This class was changed since you opened it.",
                        current: { ...CLASS, programSection: "BSIT-2B", updatedAt: "t2" },
                    },
                }),
            },
            "?tab=settings",
        );
        fireEvent.change(await screen.findByLabelText("Units"), { target: { value: "5" } });
        await press("Save changes");

        expect(
            await screen.findByText(
                "This class was changed since you opened it. Here is the newer version.",
            ),
        ).toBeTruthy();
        expect(screen.getByLabelText("Section").value).toBe("BSIT-2B");
    });

    it("keeps a class with students, with the API's message", async () => {
        await renderPage(
            {
                "DELETE /classes/:id": () => ({
                    status: 422,
                    data: {
                        message: "Remove the students first, then delete the class.",
                        errors: { class: ["Remove the students first, then delete the class."] },
                    },
                }),
            },
            "?tab=settings",
        );
        await press("Delete class", within(await screen.findByRole("tabpanel")));
        const dialog = await screen.findByRole("alertdialog");
        await press("Delete class", within(dialog));

        expect(
            await within(dialog).findByText("Remove the students first, then delete the class."),
        ).toBeTruthy();
    });

    it("deletes a class with no students and goes back to the classes", async () => {
        await renderPage(
            {
                "GET /classes/:id": () => ({ data: { ...CLASS, studentCount: 0 } }),
                "DELETE /classes/:id": () => ({ status: 204 }),
            },
            "?tab=settings",
        );
        await press("Delete class", within(await screen.findByRole("tabpanel")));
        await press("Delete class", within(await screen.findByRole("alertdialog")));

        expect(await screen.findByText("All classes page")).toBeTruthy();
    });

    it("says a class that isn't the professor's isn't available", async () => {
        await renderPage({
            "GET /classes/:id": () => ({ status: 404, data: { message: "Not Found" } }),
        });

        expect(await screen.findByText("This class isn't available")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to Classes" }).getAttribute("href")).toBe(
            "/professor/classes",
        );
    });
});
