// @vitest-environment jsdom
// A professor's rule pages (spec/roles/professor.md §4, T-JM-70): the same list
// and editor at /professor/rules, with the professor's own rules and the
// templates, no student reads, and an impact warning that names their classes
// with each one's students.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { makeApiRules } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { GradeRules } from "./GradeRules";
import { RuleDetailPage } from "./RuleDetailPage";

setupBrowserTests();

function makeRules() {
    const [standard] = makeApiRules();
    return [
        {
            ...standard,
            id: 1,
            ruleName: "Web Lab Rule",
            usage: [
                {
                    classId: 4,
                    subjectCode: "QA203",
                    subjectName: "Web Development",
                    programSection: "BSIT-2A",
                    studentCount: 2,
                },
            ],
        },
        { ...standard, id: 2, ruleName: "School Template", isTemplate: true, canEdit: false },
        { ...standard, id: 3, ruleName: "Locked Rule", isLocked: true },
    ];
}

async function renderAt(url) {
    const server = fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, role: "professor" } }),
        "GET /rules": () => ({ data: makeRules() }),
        "GET /classes": () => ({ data: [] }),
    });
    await loadSession({ force: true });
    const guarded = (page) => <RequireRole roles={["professor"]}>{page}</RequireRole>;
    render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route path="/professor/rules" element={guarded(<GradeRules />)} />
                <Route path="/professor/rules/:ruleId" element={guarded(<RuleDetailPage />)} />
            </Routes>
        </MemoryRouter>,
    );
    return server;
}

describe("a professor's rule pages", () => {
    it("lists the professor's rules and the templates, each opening under /professor/rules", async () => {
        const server = await renderAt("/professor/rules");

        const link = await screen.findByRole("link", { name: /Web Lab Rule/ });
        expect(link.getAttribute("href")).toBe("/professor/rules/1");
        expect(screen.getAllByRole("link", { name: /New rule/ })[0].getAttribute("href")).toBe(
            "/professor/rules/new",
        );
        expect(server.callsTo("GET", "/enrolments")).toHaveLength(0);
    });

    it("warns before changing a rule, naming each class and its students", async () => {
        await renderAt("/professor/rules/1");
        fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
        fireEvent.change(screen.getByLabelText(/^Rule name/), {
            target: { value: "Web Lab Rule 2" },
        });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
        });

        expect(screen.getByText("Update this rule for every class?")).toBeTruthy();
        expect(
            screen.getByText(
                "This rule is used by 1 of your classes. Updating it recalculates their students' grades using the new rule:",
            ),
        ).toBeTruthy();
        expect(screen.getByText("2 students")).toBeTruthy();
    });

    it("only duplicates a rule a finalized class uses (T-JM-120)", async () => {
        await renderAt("/professor/rules/3");
        expect(
            await screen.findByText(
                "A finalized class uses this rule. Duplicate it to make changes.",
            ),
        ).toBeTruthy();
        expect(screen.getByRole("button", { name: "Duplicate" })).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
        expect(screen.queryByRole("button", { name: /delete/i })).toBeNull();
    });
});
