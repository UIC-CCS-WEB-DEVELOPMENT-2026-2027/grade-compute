// @vitest-environment jsdom
// The rule page through the API (F10): the rule and its usage from GET
// /api/rules, saving (PUT with the updatedAt it was loaded with; 409 shows
// the newer rule), the API's messages under the fields, new rules (POST),
// Duplicate, and rules the student can only duplicate. Edits in progress
// stay when the rules are read again after a write elsewhere.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { makeApiRules, studentRoutes } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { RequireStudent } from "@/app/RequireStudent";
import { notifyDataChanged } from "@/services/api";
import { RuleDetailPage } from "./RuleDetailPage";

setupBrowserTests();

const USED_BY_IT101 = [
    {
        classId: 101,
        subjectCode: "IT101",
        subjectName: "Computer Systems Servicing",
        programSection: "BSIT-2A",
    },
];

function makeRules() {
    const [standard] = makeApiRules();
    return [
        { ...standard, usage: USED_BY_IT101 },
        { ...standard, id: 2, ruleName: "School Template", isTemplate: true, canEdit: false },
    ];
}

function Where() {
    return <p>Opened another page</p>;
}

function renderPage(url = "/student/rules/1", routes = {}, rules = makeRules()) {
    const server = fakeApi({ ...studentRoutes({ rules }), ...routes });
    render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route
                    path="/student/rules/new"
                    element={
                        <RequireStudent>
                            <RuleDetailPage isNew />
                        </RequireStudent>
                    }
                />
                <Route
                    path="/student/rules/:ruleId"
                    element={
                        <RequireStudent>
                            <RuleDetailPage />
                        </RequireStudent>
                    }
                />
                <Route path="*" element={<Where />} />
            </Routes>
        </MemoryRouter>,
    );
    return server;
}

async function startEditing() {
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
}

function rename(value) {
    fireEvent.change(screen.getByLabelText(/^Rule name/), { target: { value } });
}

async function click(name) {
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name }));
    });
}

describe("loading the rule", () => {
    it("shows the rule and the subjects that use it", async () => {
        renderPage();
        expect(
            await screen.findByRole("heading", { level: 1, name: "Standard IT Rule (70/30)" }),
        ).toBeTruthy();
        expect(screen.getByText("Used by IT101.")).toBeTruthy();
    });

    it("shows the same shares in the formula, the pie chart and the table", async () => {
        renderPage();
        expect(
            await screen.findByText("Grade = 0.49 × AT + 0.21 × TLA + 0.30 × Exam"),
        ).toBeTruthy();
        const pie = screen.getByRole("img", { name: /^Nested pie chart/ });
        expect(pie.getAttribute("aria-label")).toBe(
            "Nested pie chart: Classwork 70%, AT 49%, TLA 21%, Exam 30%",
        );

        fireEvent.click(screen.getByRole("button", { name: "Table" }));
        const breakdown = screen.getByRole("region", { name: "Breakdown" });
        const shares = within(breakdown)
            .getAllByRole("row")
            .slice(1)
            .map((row) => [
                within(row).getByRole("rowheader").textContent,
                within(row).getAllByRole("cell").at(-1).textContent,
            ]);
        expect(shares).toEqual([
            ["Classwork", "70%"],
            ["AT", "49%"],
            ["TLA", "21%"],
            ["Exam", "30%"],
        ]);
    });

    it("sums up every grading setting", async () => {
        const [rule] = makeRules();
        renderPage(undefined, {}, [
            {
                ...rule,
                settings: {
                    conversion: "linear",
                    conversionBase: 40,
                    conversionTable: [],
                    componentTotals: true,
                    emptyTasks: "zero",
                    rounding: "whole",
                    passingGrade: 60,
                    gradeScale: [{ min: 0, value: "5.0" }],
                    descriptors: [{ min: 0, label: "No Credit" }],
                },
            },
        ]);
        const settings = await screen.findByRole("region", { name: "Grading settings" });

        const shown = within(settings)
            .getAllByRole("term")
            .map((term) => [term.textContent, term.nextElementSibling.textContent]);
        expect(shown).toEqual([
            ["Score conversion", "Linear base 40"],
            ["Criterion grade", "Total score ÷ total maximum"],
            ["Empty tasks", "Counted as zero"],
            ["Rounding", "To a whole number"],
            ["Passing grade", "60"],
            ["Grade scale", "0+ → 5.0"],
            ["Descriptors", "0+ → No Credit"],
        ]);
    });

    it("shows the page's shape while it loads", () => {
        renderPage(undefined, { "GET /rules": () => new Promise(() => {}) });
        expect(screen.getByText("Loading the rule…")).toBeTruthy();
    });

    it("offers Try again when it couldn't be loaded", async () => {
        renderPage(undefined, { "GET /rules": () => NETWORK_ERROR });
        expect(await screen.findByText("This rule couldn't be loaded")).toBeTruthy();
    });

    it("says a rule that isn't the student's isn't available, with a way back (F23)", async () => {
        renderPage("/student/rules/404");
        expect(
            await screen.findByRole("heading", { level: 1, name: "This rule isn't available" }),
        ).toBeTruthy();
        expect(screen.getByText("It may have been deleted.")).toBeTruthy();
        const links = screen.getAllByRole("link", { name: "All rules" });
        expect(links).toHaveLength(1);
        expect(links[0].getAttribute("href")).toBe("/student/rules");
    });
});

describe("a rule the student can only duplicate", () => {
    it("offers Duplicate, not Edit or Delete, and says why", async () => {
        renderPage("/student/rules/2");
        expect(
            await screen.findByText("A template rule. Duplicate it to make your own version."),
        ).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
        expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();
        expect(screen.getByRole("button", { name: "Duplicate" })).toBeTruthy();
    });
});

describe("saving an edit", () => {
    const saved = ({ params, body }) => ({
        data: {
            ...makeRules()[0],
            id: Number(params.id),
            ...body,
            updatedAt: "2026-11-12T00:00:00.000000Z",
        },
    });

    it("sends the rule with the updatedAt it was loaded with, after the impact dialog", async () => {
        const server = renderPage(undefined, { "PUT /rules/:id": saved });
        await startEditing();
        rename("Renamed rule");
        await click("Save changes");
        // IT101 uses it, so the dialog asks first.
        expect(screen.getByText("Update this rule for every subject?")).toBeTruthy();
        await click("Update anyway");

        await vi.waitFor(() => expect(server.callsTo("PUT", "/rules/1")).toHaveLength(1));
        expect(server.callsTo("PUT", "/rules/1")[0].body).toMatchObject({
            ruleName: "Renamed rule",
            tags: makeRules()[0].tags,
            effectiveMultipliers: { AT: 0.49, TLA: 0.21, Exam: 0.3 },
            updatedAt: "2026-11-11T00:00:00.000000Z",
        });
        expect(await screen.findByText("Changes saved.")).toBeTruthy();
    });

    it("shows the newer rule when someone changed it since it was opened (409)", async () => {
        renderPage(undefined, {
            "PUT /rules/:id": () => ({
                status: 409,
                data: {
                    message: "Changed.",
                    current: { ...makeRules()[0], ruleName: "Their name" },
                },
            }),
        });
        await startEditing();
        rename("My name");
        await click("Save changes");
        await click("Update anyway");

        expect(
            await screen.findByText(
                "This rule was changed since you opened it. Here is the newer version; make your changes again.",
            ),
        ).toBeTruthy();
        expect(screen.getByText("Their name")).toBeTruthy();
    });

    it("shows the API's message under the name", async () => {
        renderPage(undefined, {
            "PUT /rules/:id": () => ({
                status: 422,
                data: {
                    message: 'A rule named "Taken" already exists.',
                    errors: { ruleName: ['A rule named "Taken" already exists.'] },
                },
            }),
        });
        await startEditing();
        rename("Taken");
        await click("Save changes");
        await click("Update anyway");

        expect(await screen.findByText('A rule named "Taken" already exists.')).toBeTruthy();
        expect(screen.getByLabelText(/^Rule name/).value).toBe("Taken");
    });

    it("checks the name in the browser first, against the student's and template names", async () => {
        const server = renderPage();
        await startEditing();
        rename("school template");
        await click("Save changes");
        expect(screen.getByText('A rule named "school template" already exists.')).toBeTruthy();
        expect(server.callsTo("PUT", "/rules/1")).toHaveLength(0);
    });

    it("keeps unsaved edits when the rules are read again", async () => {
        renderPage();
        await startEditing();
        rename("Renamed rule");

        await act(async () => notifyDataChanged());

        expect(screen.getByLabelText(/^Rule name/).value).toBe("Renamed rule");
    });
});

describe("new rules and copies", () => {
    it("creates a new rule and opens it", async () => {
        const server = renderPage("/student/rules/new", {
            "POST /rules": ({ body }) => ({
                status: 201,
                data: { data: { ...makeRules()[0], ...body, id: 7 } },
            }),
        });
        fireEvent.change(await screen.findByLabelText(/^Rule name/), {
            target: { value: "My Rule" },
        });
        await click("Create rule");

        await vi.waitFor(() => expect(server.callsTo("POST", "/rules")).toHaveLength(1));
        expect(server.callsTo("POST", "/rules")[0].body).toMatchObject({ ruleName: "My Rule" });
    });

    it("saves the rule's grading settings with it (T-JM-63)", async () => {
        const server = renderPage("/student/rules/new", {
            "POST /rules": ({ body }) => ({
                status: 201,
                data: { data: { ...makeRules()[0], ...body, id: 7 } },
            }),
        });
        fireEvent.change(await screen.findByLabelText(/^Rule name/), {
            target: { value: "Sheet Rule" },
        });
        fireEvent.change(screen.getByLabelText("Rounding"), { target: { value: "whole" } });
        fireEvent.change(screen.getByLabelText("Passing grade"), { target: { value: "120" } });
        await click("Create rule");
        expect(await screen.findByText("Enter a passing grade from 0 to 100.")).toBeTruthy();
        expect(server.callsTo("POST", "/rules")).toHaveLength(0);

        fireEvent.change(screen.getByLabelText("Passing grade"), { target: { value: "85" } });
        await click("Create rule");
        await vi.waitFor(() => expect(server.callsTo("POST", "/rules")).toHaveLength(1));
        expect(server.callsTo("POST", "/rules")[0].body.settings).toMatchObject({
            rounding: "whole",
            passingGrade: 85,
            conversion: "none",
        });
    });

    it("saves every grading setting (T-JM-63)", async () => {
        const server = renderPage("/student/rules/new", {
            "POST /rules": ({ body }) => ({
                status: 201,
                data: { data: { ...makeRules()[0], ...body, id: 7 } },
            }),
        });
        const type = (label, value) =>
            fireEvent.change(screen.getByLabelText(label), { target: { value } });
        fireEvent.change(await screen.findByLabelText(/^Rule name/), {
            target: { value: "Every Setting" },
        });
        type("Score conversion", "linear");
        type("Base", "40");
        fireEvent.click(screen.getByRole("switch", { name: "Add up each criterion's scores" }));
        type("Empty tasks", "zero");
        type("Rounding", "whole");
        type("Passing grade", "60");
        fireEvent.click(screen.getAllByRole("button", { name: "Add row" })[0]);
        type("Shown as", "5.0");
        fireEvent.click(screen.getAllByRole("button", { name: "Add row" })[1]);
        type("Word", "No Credit");
        await click("Create rule");

        await vi.waitFor(() => expect(server.callsTo("POST", "/rules")).toHaveLength(1));
        expect(server.callsTo("POST", "/rules")[0].body.settings).toEqual({
            conversion: "linear",
            conversionBase: 40,
            conversionTable: [],
            componentTotals: true,
            emptyTasks: "zero",
            rounding: "whole",
            passingGrade: 60,
            gradeScale: [{ min: 0, value: "5.0" }],
            descriptors: [{ min: 0, label: "No Credit" }],
        });
    });

    it("duplicates through the API and opens the copy", async () => {
        const server = renderPage(undefined, {
            "POST /rules/:id/duplicate": () => ({
                status: 201,
                data: { data: { ...makeRules()[0], id: 8, ruleName: "Copy" } },
            }),
        });
        await screen.findByRole("button", { name: "Duplicate" });
        await click("Duplicate");
        await vi.waitFor(() =>
            expect(server.callsTo("POST", "/rules/1/duplicate")).toHaveLength(1),
        );
    });

    it("says why a Duplicate failed", async () => {
        renderPage(undefined, { "POST /rules/:id/duplicate": () => ({ status: 404, data: {} }) });
        await screen.findByRole("button", { name: "Duplicate" });
        await click("Duplicate");
        expect(await screen.findByText("This doesn't exist any more.")).toBeTruthy();
    });
});

it("says when a rule lists too many schools (T-JM-162)", async () => {
    const [standard] = makeRules();
    const schools = Array.from({ length: 20 }, (_, index) => `School ${index}`);
    const server = renderPage("/student/rules/1", {}, [{ ...standard, schools }]);
    await startEditing();
    fireEvent.change(screen.getByLabelText("Schools that use this rule"), {
        target: { value: "One more" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add school" }));
    fireEvent.click(screen.getByRole("button", { name: /^Save( changes)?$/ }));

    expect(await screen.findByText("Add 20 schools or fewer.")).toBeTruthy();
    expect(server.callsTo("PUT", "/rules/1")).toHaveLength(0);
});
