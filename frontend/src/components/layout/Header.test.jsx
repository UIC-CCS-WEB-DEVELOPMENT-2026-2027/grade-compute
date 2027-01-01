// @vitest-environment jsdom
// The header's bell, which opens Recent Updates for a student, and the menu
// beside the name, for every role (F13, T-2).
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { NETWORK_ERROR, TEST_STUDENT, fakeApi } from "@/test/api";
import { goalRoutes, makeGoalEnrolment, makeUpdate, withTermGrades } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { RequireRole } from "@/app/RequireRole";
import { ROLES } from "@/app/roles";
import { setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { loadShared } from "@/services/apiCache";
import { loadSession } from "@/services/auth";
import { fetchEnrolments } from "@/services/enrolments";
import { AppSidebarProvider } from "./AppSidebarProvider";
import { Header } from "./Header";

setupBrowserTests();

let server;
let updates;
let unseen;

beforeEach(() => {
    updates = [
        makeUpdate({ kind: "released", at: "2026-11-10T02:00:00.000000Z" }),
        makeUpdate({ kind: "new_scores", at: "2026-11-09T02:00:00.000000Z" }),
    ];
    unseen = 2;
});

function ShowAddress() {
    const { pathname, search } = useLocation();
    return <p data-testid="address">{pathname + search}</p>;
}

async function renderHeader({ role = "student", routes } = {}) {
    server = fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, role } }),
        "GET /updates": () => ({ data: { updates, unseen } }),
        "POST /updates/seen": () => {
            unseen = 0;
            return { status: 204 };
        },
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={["/settings"]}>
            <ShowAddress />
            <Routes>
                <Route path="/" element={<p>The login page</p>} />
                <Route
                    path="*"
                    element={
                        <RequireRole roles={ROLES}>
                            <AppSidebarProvider>
                                <Header />
                            </AppSidebarProvider>
                        </RequireRole>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
    await screen.findByText(/^Welcome back/);
}

const address = () => screen.getByTestId("address").textContent;
const openBell = async (name) => {
    const bell = await screen.findByRole("button", { name });
    fireEvent.click(bell);
    return screen.findByRole("dialog", { name: "Recent Updates" });
};

describe("the bell", () => {
    it("says how many updates are new, and opens all of them", async () => {
        await renderHeader();
        const list = await openBell("Recent Updates, 2 new");

        expect(
            within(list)
                .getAllByRole("link")
                .map((link) => link.textContent),
        ).toEqual([
            "Your Midterm grade in IT101 is ready to check.Nov 10, 2026, 10:00 AM",
            "New score in IT101: Quiz 1, 18 out of 20.Nov 9, 2026, 10:00 AM",
        ]);
    });

    it("counts them as seen once it is opened", async () => {
        await renderHeader();
        await openBell("Recent Updates, 2 new");

        await waitFor(() =>
            expect(screen.getByRole("button", { name: "Recent Updates" })).toBeTruthy(),
        );
        expect(server.callsTo("POST", "/updates/seen")).toHaveLength(1);
    });

    it("looks for newer ones when it is opened with none new, and counts those as seen", async () => {
        unseen = 0;
        await renderHeader();
        const bell = await screen.findByRole("button", { name: "Recent Updates" });
        await waitFor(() => expect(server.callsTo("GET", "/updates")).toHaveLength(1));
        updates = [makeUpdate({ kind: "finalized", courseFinal: false }), ...updates];
        unseen = 1;
        fireEvent.click(bell);

        expect(await screen.findByText("Your Midterm grade in IT101 is final.")).toBeTruthy();
        await waitFor(() => expect(server.callsTo("POST", "/updates/seen")).toHaveLength(1));
    });

    it("opens the subject at the task, and closes", async () => {
        await renderHeader();
        const list = await openBell("Recent Updates, 2 new");
        fireEvent.click(within(list).getByRole("link", { name: /^New score in IT101/ }));

        expect(address()).toBe("/student/subject/101?term=midterm&task=7");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("says so when there are none", async () => {
        updates = [];
        unseen = 0;
        await renderHeader();
        const list = await openBell("Recent Updates");

        expect(within(list).getByText("No updates yet")).toBeTruthy();
        expect(
            within(list).getByText("New scores and final grades from your professors show here."),
        ).toBeTruthy();
        expect(server.callsTo("POST", "/updates/seen")).toHaveLength(0);
    });

    it("says teacher in Simple view", async () => {
        updates = [makeUpdate({ kind: "reopened" })];
        setDisplayPreferences({ view: "simple" });
        await renderHeader();
        await openBell("Recent Updates, 2 new");

        expect(
            await screen.findByText("Your teacher reopened the Midterm grades in IT101."),
        ).toBeTruthy();
    });

    it("offers Try again when they couldn't be loaded", async () => {
        let fail = true;
        await renderHeader({
            routes: {
                "GET /updates": () => (fail ? NETWORK_ERROR : { data: { updates, unseen: 0 } }),
            },
        });
        const list = await openBell("Recent Updates");
        expect(await within(list).findByText("Your updates couldn't be loaded")).toBeTruthy();

        fail = false;
        fireEvent.click(within(list).getByRole("button", { name: "Try again" }));
        expect(await within(list).findAllByRole("link")).toHaveLength(2);
    });

    it.each(["professor", "parent"])("isn't there for a %s", async (role) => {
        await renderHeader({ role });

        expect(screen.queryByRole("button", { name: /Recent Updates/ })).toBeNull();
        expect(server.callsTo("GET", "/updates")).toHaveLength(0);
    });
});

// A term became final, and the student has a goal for the course (T-JM-214).
describe("the bell with a goal for the course", () => {
    const patches = (term = "finals") =>
        server.callsTo("PATCH", `/enrolments/101/terms/${term}`).map((call) => call.body);
    const open = async (enrolment, routes) => {
        await renderHeader({ routes: goalRoutes(enrolment, routes) });
        return openBell("Recent Updates");
    };
    const link = (list) => within(list).getByRole("link", { name: /^Your Midterm grade/ });
    const button = (name) => screen.queryByRole("button", { name });
    const NEED =
        "Your Midterm grade in IT101 is final: 91.6%. To reach 88%, you now need 86% in Finals.";
    const following = (target, goalChange) => ({
        sandboxDesiredFinalGrade: target,
        followsGoal: true,
        ...(goalChange && { goalChange }),
    });
    const typed = { sandboxDesiredFinalGrade: 80 };

    it("moves a target that follows the goal before it is opened, once, and says so", async () => {
        await renderHeader({ routes: goalRoutes(makeGoalEnrolment(following(84))) });
        const goalChange = { changeId: 12, from: 84, to: 86, answer: "followed" };
        await waitFor(() => expect(patches()).toEqual([following(86, goalChange)]));

        const list = await openBell("Recent Updates");
        expect(
            await within(list).findByText(`${NEED} Your Finals target changed from 84% to 86%.`),
        ).toBeTruthy();
        expect(within(list).queryAllByRole("button")).toHaveLength(0);
        expect(patches()).toHaveLength(1);
    });

    // The sidebar read the subjects before the professor finalized Midterm.
    it("reads the subjects again for a term that just became final", async () => {
        const goal = makeGoalEnrolment(following(84));
        const before = withTermGrades(goal, { prelim: "finalized", midterm: "under_review" });
        before.grades = { ...goal.grades, midterm: goal.grades.prelim };
        let isFinal = false;
        const routes = goalRoutes(goal);
        await renderHeader({
            routes: {
                ...routes,
                "GET /enrolments": () =>
                    isFinal ? routes["GET /enrolments"]() : { data: [before] },
                "GET /updates": () =>
                    isFinal ? routes["GET /updates"]() : { data: { updates: [], unseen: 0 } },
            },
        });
        await loadShared(JSON.stringify(["enrolments", "current"]), () => fetchEnrolments())
            .promise;

        isFinal = true;
        const list = await openBell("Recent Updates");
        expect(
            await within(list).findByText(`${NEED} Your Finals target changed from 84% to 86%.`),
        ).toBeTruthy();
        expect(patches()).toHaveLength(1);
    });

    it("doesn't say that it changed when it couldn't be saved", async () => {
        const list = await open(makeGoalEnrolment(following(84)), {
            "PATCH /enrolments/:id/terms/:term": () => NETWORK_ERROR,
        });
        expect(await within(list).findByText(NEED)).toBeTruthy();
        expect(patches()).toHaveLength(1);
    });

    it("moves nothing that is saved for that term already", async () => {
        const goalChange = { changeId: 12, from: 84, to: 86, answer: "followed" };
        const list = await open(makeGoalEnrolment(following(86, goalChange)));
        expect(await within(list).findByText(/Your Finals target changed/)).toBeTruthy();
        expect(patches()).toEqual([]);
    });

    it("asks before it changes a target the student typed", async () => {
        const list = await open(makeGoalEnrolment(typed));
        expect(await within(list).findByText(NEED)).toBeTruthy();
        expect(within(list).getByText("Change your Finals target from 80% to 86%?")).toBeTruthy();
        expect(patches()).toEqual([]);

        fireEvent.click(button("Change to 86%"));
        const done = `${NEED} Your Finals target changed from 80% to 86%.`;
        expect(await within(list).findByText(done)).toBeTruthy();
        expect(patches()).toEqual([
            {
                sandboxDesiredFinalGrade: 86,
                goalChange: { changeId: 12, from: 80, to: 86, answer: "changed" },
            },
        ]);
        expect(button("Change to 86%")).toBeNull();
        expect(within(list).queryByText(/^Change your Finals target/)).toBeNull();
        // The buttons are gone, so the focus goes to what it says now.
        expect(document.activeElement).toBe(link(list));
    });

    it("keeps the typed target when the student says so", async () => {
        const list = await open(makeGoalEnrolment(typed));
        await within(list).findByText(NEED);
        expect(button("Keep 80%").getAttribute("aria-describedby")).toBe(
            within(list).getByText("Change your Finals target from 80% to 86%?").id,
        );
        fireEvent.click(button("Keep 80%"));

        expect(await within(list).findByText(`${NEED} You kept 80% for Finals.`)).toBeTruthy();
        expect(patches()).toEqual([
            { goalChange: { changeId: 12, from: 80, to: 86, answer: "kept" } },
        ]);
    });

    it("answers for two terms at once", async () => {
        const nothing = { Labs: [], Exam: [] };
        const enrolment = makeGoalEnrolment(typed, {
            courseGoal: 85,
            statuses: { midterm: "finalized" },
            grades: { prelim: nothing },
        });
        enrolment.targetGradeSandbox.terms.prelim = { sandboxDesiredFinalGrade: 70 };
        const list = await open(enrolment);
        fireEvent.click(await within(list).findByRole("button", { name: "Change both" }));

        expect(
            await within(list).findByText(
                /Your Prelim target changed from 70% to 81.7%. Your Finals target changed from 80% to 81.7%.$/,
            ),
        ).toBeTruthy();
        expect(patches("prelim")).toHaveLength(1);
        expect(patches("finals")).toHaveLength(1);
    });

    it("says when the answer wasn't saved, and takes it again", async () => {
        let isDown = true;
        const list = await open(makeGoalEnrolment(typed), {
            "PATCH /enrolments/:id/terms/:term": ({ body }) =>
                isDown ? NETWORK_ERROR : { data: body },
        });
        fireEvent.click(await within(list).findByRole("button", { name: "Change to 86%" }));
        expect((await within(list).findByRole("alert")).textContent).toMatch(
            /^Your answer wasn't saved\. /,
        );

        isDown = false;
        fireEvent.click(button("Change to 86%"));
        expect(await within(list).findByText(/changed from 80% to 86%\.$/)).toBeTruthy();
        expect(within(list).queryByRole("alert")).toBeNull();
    });

    it("says only that the grade is final without a saved goal", async () => {
        const list = await open(makeGoalEnrolment(typed, { courseGoal: null }));
        await waitFor(() => expect(server.callsTo("GET", "/enrolments")).toHaveLength(1));
        await act(async () => {});
        expect(within(list).getByText("Your Midterm grade in IT101 is final.")).toBeTruthy();
        expect(within(list).queryAllByRole("button")).toHaveLength(0);
    });

    it("reads no subjects when no term became final", async () => {
        await renderHeader();
        await openBell("Recent Updates, 2 new");
        expect(server.callsTo("GET", "/enrolments")).toHaveLength(0);
    });
});

describe("the menu beside the name", () => {
    const openMenu = async () => {
        fireEvent.click(screen.getByRole("button", { name: "Open profile menu" }));
        return screen.findByRole("menu");
    };

    it.each(["student", "professor", "parent"])("has the same entries for a %s", async (role) => {
        await renderHeader({ role });
        const menu = await openMenu();

        expect(
            within(menu)
                .getAllByRole("menuitem")
                .map((item) => item.textContent),
        ).toEqual(["Settings", "Help", "Log out"]);
    });

    it("opens Settings and Help", async () => {
        await renderHeader();
        fireEvent.click(within(await openMenu()).getByRole("menuitem", { name: "Help" }));
        expect(address()).toBe("/help");
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

        fireEvent.click(within(await openMenu()).getByRole("menuitem", { name: "Settings" }));
        expect(address()).toBe("/settings");
    });

    it("signs out", async () => {
        await renderHeader();
        const menu = await openMenu();
        await act(async () => {
            fireEvent.click(within(menu).getByRole("menuitem", { name: "Log out" }));
        });

        expect(server.callsTo("POST", "/logout")).toHaveLength(1);
        await waitFor(() => expect(address()).toBe("/"));
    });
});
