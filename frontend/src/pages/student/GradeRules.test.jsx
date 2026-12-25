// @vitest-environment jsdom
// The rules list through the API (F10): the rules from GET /api/rules with
// their usage, their loading and couldn't-load states, Duplicate (POST
// .../duplicate), Delete with a replacement (DELETE), and rules the student
// can only duplicate.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import {
    UNREADABLE_CRITERIA,
    makeApiEnrolments,
    makeApiRules,
    studentRoutes,
} from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { RequireStudent } from "@/app/RequireStudent";
import { GradeRules } from "./GradeRules";

setupBrowserTests();

const USED_BY_IT101 = [
    {
        classId: 101,
        subjectCode: "IT101",
        subjectName: "Computer Systems Servicing",
        programSection: "BSIT-2A",
    },
];

// The seed rule (used by IT101), a template and a second rule of the student's.
function makeRules() {
    const [standard] = makeApiRules();
    return [
        { ...standard, usage: USED_BY_IT101 },
        {
            ...standard,
            id: 2,
            ruleName: "School Template",
            isTemplate: true,
            canEdit: false,
            usage: [],
        },
        { ...standard, id: 3, ruleName: "Projects Rule", usage: [] },
    ];
}

function renderPage(routes = {}, rules = makeRules()) {
    const server = fakeApi({ ...studentRoutes({ rules }), ...routes });
    render(
        <MemoryRouter initialEntries={["/student/rules"]}>
            <Routes>
                <Route
                    path="/student/rules"
                    element={
                        <RequireStudent>
                            <GradeRules />
                        </RequireStudent>
                    }
                />
                <Route path="/student/rules/:ruleId" element={<p>Rule page</p>} />
            </Routes>
        </MemoryRouter>,
    );
    return server;
}

const card = (name) => screen.getByRole("link", { name }).closest("article");

describe("the rules", () => {
    it("lists each rule with how many of the student's subjects use it", async () => {
        renderPage();
        await screen.findByRole("link", { name: "Standard IT Rule (70/30)" });
        expect(
            within(card("Standard IT Rule (70/30)")).getByText("Used by 1 subject"),
        ).toBeTruthy();
        expect(within(card("Projects Rule")).getByText("Not used by any subject")).toBeTruthy();
    });

    it("shows the cards' shape while the rules load", () => {
        renderPage({ "GET /rules": () => new Promise(() => {}) });
        expect(screen.getByText("Loading your rules…")).toBeTruthy();
    });

    it("offers Try again when they couldn't be loaded", async () => {
        renderPage({ "GET /rules": () => NETWORK_ERROR });
        expect(await screen.findByText("Your rules couldn't be loaded")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    });

    it("offers no Delete for a template, only Duplicate", async () => {
        renderPage();
        await screen.findByRole("link", { name: "School Template" });
        const template = card("School Template");
        expect(within(template).queryByRole("button", { name: /Delete/ })).toBeNull();
        expect(within(template).getByRole("button", { name: "Duplicate" })).toBeTruthy();
    });
});

describe("Duplicate", () => {
    it("asks the API for a copy and opens it", async () => {
        const server = renderPage({
            "POST /rules/:id/duplicate": () => ({
                status: 201,
                data: { data: { ...makeRules()[0], id: 9, ruleName: "Copy" } },
            }),
        });
        await screen.findByRole("link", { name: "School Template" });
        await act(async () => {
            fireEvent.click(
                within(card("School Template")).getByRole("button", { name: "Duplicate" }),
            );
        });
        expect(await screen.findByText("Rule page")).toBeTruthy();
        expect(server.callsTo("POST", "/rules/2/duplicate")).toHaveLength(1);
    });

    it("says why when it fails", async () => {
        renderPage({ "POST /rules/:id/duplicate": () => ({ status: 404, data: {} }) });
        await screen.findByRole("link", { name: "Projects Rule" });
        await act(async () => {
            fireEvent.click(
                within(card("Projects Rule")).getByRole("button", { name: "Duplicate" }),
            );
        });
        expect(await screen.findByText("This doesn't exist any more.")).toBeTruthy();
    });
});

describe("Delete", () => {
    async function openDelete(name, routes) {
        const server = renderPage({
            "DELETE /rules/:id": () => ({ status: 204 }),
            ...routes,
        });
        await screen.findByRole("link", { name });
        fireEvent.click(within(card(name)).getByRole("button", { name: /Delete/ }));
        return server;
    }

    it("deletes an unused rule", async () => {
        const server = await openDelete("Projects Rule");
        expect(
            screen.getByText("No subjects use this rule. Deleting it can't be undone."),
        ).toBeTruthy();
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Delete rule" }));
        });
        await vi.waitFor(() => expect(server.callsTo("DELETE", "/rules/3")).toHaveLength(1));
        expect(server.callsTo("DELETE", "/rules/3")[0].body).toEqual({});
        expect(await screen.findByText("Deleted Projects Rule.")).toBeTruthy();
    });

    it("moves a used rule's subjects to the chosen replacement", async () => {
        const server = await openDelete("Standard IT Rule (70/30)");
        expect(screen.getByText(/1 subject uses\s*this rule/)).toBeTruthy();
        fireEvent.change(screen.getByRole("combobox"), { target: { value: "3" } });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Delete rule" }));
        });
        await vi.waitFor(() =>
            expect(server.callsTo("DELETE", "/rules/1")[0]?.body).toEqual({
                replacementRuleId: 3,
            }),
        );
    });

    it("warns about the tasks the replacement wouldn't count", async () => {
        const rules = makeRules();
        rules[2].criteria = [{ id: "proj", name: "Projects", weight: 1, children: [] }];
        rules[2].effectiveMultipliers = { proj: 1 };
        fakeApi({ ...studentRoutes({ rules, enrolments: makeApiEnrolments() }) });
        renderPage({}, rules);
        await screen.findByRole("link", { name: "Standard IT Rule (70/30)" });
        fireEvent.click(
            within(card("Standard IT Rule (70/30)")).getByRole("button", { name: /Delete/ }),
        );
        fireEvent.change(screen.getByRole("combobox"), { target: { value: "3" } });
        expect(
            await screen.findByText(/4 recorded tasks in AT, TLA, Exam won't count/),
        ).toBeTruthy();
    });

    it("keeps the dialog open with the API's message when it fails", async () => {
        await openDelete("Projects Rule", {
            "DELETE /rules/:id": () => ({ status: 500, data: { message: "Server Error" } }),
        });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Delete rule" }));
        });
        expect(
            await screen.findByText("Something went wrong on our side. Try again."),
        ).toBeTruthy();
        expect(screen.getByRole("button", { name: "Delete rule" })).toBeTruthy();
    });
});

describe("with no rules (F23)", () => {
    it("says there are no rules yet and links to a new one", async () => {
        renderPage({}, []);
        expect(await screen.findByText("No rules yet")).toBeTruthy();
        expect(screen.getByRole("link", { name: "New rule" }).getAttribute("href")).toBe(
            "/student/rules/new",
        );
    });
});

it.each(Object.entries(UNREADABLE_CRITERIA))(
    "still lists the rules when one has %s (T-JM-162)",
    async (_, criteria) => {
        const [standard, template] = makeRules();
        renderPage({}, [{ ...standard, criteria }, template]);
        expect(await screen.findByRole("link", { name: standard.ruleName })).toBeTruthy();
        expect(screen.getByRole("link", { name: "School Template" })).toBeTruthy();
    },
);
