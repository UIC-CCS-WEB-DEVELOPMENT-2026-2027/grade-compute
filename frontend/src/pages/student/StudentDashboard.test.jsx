// @vitest-environment jsdom
// The Dashboard through the API: the current semester, the subjects with
// their loading and couldn't-load states, its empty states (F23, F2a;
// T-JM-20), and adding a subject.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import {
    UNREADABLE_CRITERIA,
    goalRoutes,
    inOnePeriod,
    makeApiEnrolments,
    makeGoalEnrolment,
    makeUpdate,
    studentRoutes,
    withCriteria,
    withGradeStatus,
    withTermGrades,
} from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { RequireStudent } from "@/app/RequireStudent";
import { StudentDashboard } from "./StudentDashboard";

setupBrowserTests();

function ShowAddress() {
    const { pathname, search } = useLocation();
    return <p data-testid="address">{pathname + search}</p>;
}

function renderPage(routes = studentRoutes()) {
    const server = fakeApi(routes);
    render(
        <MemoryRouter>
            <RequireStudent>
                <StudentDashboard />
                <ShowAddress />
            </RequireStudent>
        </MemoryRouter>,
    );
    return server;
}

describe("the current semester's subjects", () => {
    it("shows the semester the API works out", async () => {
        renderPage();
        expect(await screen.findByText("First Semester")).toBeTruthy();
        expect(screen.getByText("2026–2027")).toBeTruthy();
    });

    it("lists each subject with its grades and a link to it", async () => {
        renderPage();
        const link = await screen.findByRole("link", { name: "Open IT101" });
        expect(link.getAttribute("href")).toBe("/student/subject/101");
        expect(screen.getAllByText(/^90/).length).toBeGreaterThan(0);
    });

    it.each(Object.entries(UNREADABLE_CRITERIA))(
        "keeps the other subjects when one has %s (T-JM-162)",
        async (_, criteria) => {
            const [good] = makeApiEnrolments();
            const bad = {
                ...good,
                id: 102,
                class: { ...good.class, id: 102, subjectCode: "IT102" },
            };
            bad.grades = { ...good.grades, prelim: { constructor: good.grades.prelim.AT } };
            renderPage(studentRoutes({ enrolments: [good, withCriteria(bad, criteria)] }));

            const broken = (await screen.findByRole("link", { name: "Open IT102" })).closest("tr");
            expect(within(broken).getByText("Grading rule can't be read")).toBeTruthy();
            expect(within(broken).getAllByText("Can't be worked out")).toHaveLength(2);
            const fine = screen.getByRole("link", { name: "Open IT101" }).closest("tr");
            expect(within(fine).getAllByText(/^90/).length).toBeGreaterThan(0);
        },
    );

    it("shows the table's shape while the subjects load", () => {
        renderPage({
            ...studentRoutes(),
            "GET /enrolments": () => new Promise(() => {}),
        });
        expect(screen.getByText("Loading your subjects…")).toBeTruthy();
    });

    it("offers Try again when they couldn't be loaded", async () => {
        let fail = true;
        renderPage({
            ...studentRoutes(),
            "GET /enrolments": () => (fail ? NETWORK_ERROR : { data: makeApiEnrolments() }),
        });
        expect(await screen.findByText("Your subjects couldn't be loaded")).toBeTruthy();

        fail = false;
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(await screen.findByRole("link", { name: "Open IT101" })).toBeTruthy();
    });
});

// One card above the grade history, with one thing to do (F2, T-JM-190).
describe("your next step", () => {
    const card = () => screen.findByRole("region", { name: "Your next step" });
    const show = (enrolments) => renderPage(studentRoutes({ enrolments }));
    // Every prelim task of the subject at this official score out of its maximum.
    const scored = (enrolment, share) => {
        for (const task of Object.values(enrolment.grades.prelim).flat()) {
            task.officialScore = task.maxScore * share;
        }
        return enrolment;
    };
    const unscored = (enrolment) => ({
        ...enrolment,
        grades: { prelim: {}, midterm: {}, finals: {} },
    });

    it("adds a first subject, in the table's form", async () => {
        show([]);
        const step = await card();
        expect(step.textContent).toContain("Add your first subject.");
        fireEvent.click(within(step).getByRole("button", { name: "Add subject" }));
        expect(document.activeElement).toBe(screen.getByLabelText("Subject code"));
    });

    it("checks a term's grade under review, on that term", async () => {
        const [first, ...rest] = makeApiEnrolments();
        show([withTermGrades(first, { prelim: "finalized", midterm: "under_review" }), ...rest]);
        const step = await card();
        expect(step.textContent).toContain("Check your Midterm grade in IT101.");
        expect(within(step).getByRole("link", { name: "Open IT101" }).getAttribute("href")).toBe(
            "/student/subject/101?term=midterm",
        );
    });

    it("checks a one-period class's final grade under review", async () => {
        const [first, ...rest] = makeApiEnrolments();
        show([withGradeStatus(inOnePeriod(first), "under_review"), ...rest]);
        const step = await card();
        expect(step.textContent).toContain("Check your final grade in IT101.");
        expect(within(step).getByRole("link", { name: "Open IT101" }).getAttribute("href")).toBe(
            "/student/subject/101",
        );
    });

    it("opens the sandbox of the subject below passing", async () => {
        show([scored(makeApiEnrolments()[0], 0.6)]);
        const step = await card();
        expect(step.textContent).toContain("IT101 is below passing. See what you need.");
        expect(
            within(step).getByRole("link", { name: "Open the sandbox" }).getAttribute("href"),
        ).toBe("/student/subject/101/sandbox");
    });

    it("adds a first score", async () => {
        show(makeApiEnrolments().map(unscored));
        const step = await card();
        expect(step.textContent).toContain("Add your first score.");
        expect(within(step).getByRole("link", { name: "Open IT101" })).toBeTruthy();
    });

    it("says so when every subject is closed", async () => {
        show(makeApiEnrolments().map((item) => withGradeStatus(item, "finalized")));
        const step = await card();
        expect(step.textContent).toContain("Every subject this semester is closed.");
        expect(within(step).getByRole("link", { name: "My Subjects" }).getAttribute("href")).toBe(
            "/student/subject",
        );
    });

    it("otherwise plans a grade: the button asks which subject", async () => {
        show([scored(makeApiEnrolments()[0], 0.9)]);
        const step = await card();
        expect(step.textContent).toContain("Plan the grade you want.");
        fireEvent.click(within(step).getByRole("button", { name: "Target Grade Sandbox" }));

        const picker = await screen.findByRole("dialog");
        expect(picker.textContent).toContain("Which subject do you want to plan?");
        expect(within(picker).getByRole("link").getAttribute("href")).toBe(
            "/student/subject/101/sandbox",
        );
        fireEvent.click(within(picker).getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("sits above the grade history, once the subjects are read", async () => {
        renderPage();
        expect(screen.queryByRole("region", { name: "Your next step" })).toBeNull();
        const step = await card();
        const history = screen.getByRole("region", { name: "Prelim Grade History" });
        expect(
            step.compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it("isn't there when the subjects can't be read", async () => {
        renderPage({
            ...studentRoutes(),
            "GET /enrolments": () => ({ status: 500, data: { message: "Server Error" } }),
        });
        expect(await screen.findByRole("button", { name: "Try again" })).toBeTruthy();
        expect(screen.queryByRole("region", { name: "Your next step" })).toBeNull();
    });
});

describe("the grade history chart", () => {
    it("shows the same data as a table, whose tasks open", async () => {
        renderPage();
        fireEvent.click(await screen.findByRole("button", { name: "Show as a table" }));
        const table = await screen.findByRole("table", { name: /^IT101 Computer Systems/ });
        fireEvent.click(within(table).getAllByRole("button", { name: "Open task" })[0]);
        expect(screen.getByTestId("address").textContent).toMatch(
            /^\/student\/subject\/101\?term=prelim&task=/,
        );
    });

    it("shows and hides each subject with its chip, and all at once", async () => {
        renderPage();
        const chips = await screen.findByRole("group", { name: "Subjects shown in the chart" });
        const chip = within(chips).getByRole("button", { name: /^IT101/ });
        expect(chip.getAttribute("aria-pressed")).toBe("true");
        fireEvent.click(chip);
        expect(chip.getAttribute("aria-pressed")).toBe("false");
        fireEvent.click(within(chips).getByRole("button", { name: "Show all" }));
        expect(chip.getAttribute("aria-pressed")).toBe("true");
        fireEvent.click(within(chips).getByRole("button", { name: "Hide all" }));
        expect(chip.getAttribute("aria-pressed")).toBe("false");
    });

    it("switches the term", async () => {
        renderPage();
        const terms = await screen.findByRole("group", { name: "Term shown" });
        fireEvent.click(within(terms).getByRole("button", { name: "Finals" }));
        expect(screen.getByRole("heading", { name: "Finals Grade History" })).toBeTruthy();
    });
});

describe("Recent Updates (F2a)", () => {
    const section = () => screen.findByRole("region", { name: "Recent Updates" });
    const withUpdates = (answer) => ({ ...studentRoutes(), "GET /updates": answer });

    it("says so when there are none", async () => {
        renderPage();

        expect(await within(await section()).findByText("No updates yet")).toBeTruthy();
        expect(
            screen.getByText("New scores and final grades from your professors show here."),
        ).toBeTruthy();
    });

    it("shows the newest five, each with its subject's page", async () => {
        const updates = Array.from({ length: 6 }, (_, index) =>
            makeUpdate({ tasks: [{ id: index, title: `Quiz ${index}`, score: 18, maxScore: 20 }] }),
        );
        renderPage(withUpdates(() => ({ data: { updates, unseen: 6 } })));

        const links = await within(await section()).findAllByRole("link");
        expect(links).toHaveLength(5);
        expect(links[0].textContent).toContain("New score in IT101: Quiz 0, 18 out of 20.");
        expect(links[0].getAttribute("href")).toBe("/student/subject/101?term=midterm&task=0");
    });

    it("leaves them new: only the bell counts them as seen", async () => {
        const server = renderPage(
            withUpdates(() => ({ data: { updates: [makeUpdate()], unseen: 1 } })),
        );
        await within(await section()).findByRole("link");

        expect(screen.getByRole("button", { name: "Recent Updates, 1 new" })).toBeTruthy();
        expect(server.callsTo("POST", "/updates/seen")).toHaveLength(0);
    });

    it("offers Try again when they couldn't be loaded", async () => {
        let fail = true;
        renderPage(
            withUpdates(() =>
                fail ? NETWORK_ERROR : { data: { updates: [makeUpdate()], unseen: 0 } },
            ),
        );
        const updates = await section();
        expect(await within(updates).findByText("Your updates couldn't be loaded")).toBeTruthy();

        fail = false;
        fireEvent.click(within(updates).getByRole("button", { name: "Try again" }));
        expect(await within(updates).findByRole("link")).toBeTruthy();
    });

    it("asks about a typed target that is too low for the goal (T-JM-214)", async () => {
        const server = renderPage(goalRoutes(makeGoalEnrolment({ sandboxDesiredFinalGrade: 80 })));
        const updates = await section();
        fireEvent.click(await within(updates).findByRole("button", { name: "Change to 86%" }));

        expect(
            await within(updates).findByText(/Your Finals target changed from 80% to 86%\.$/),
        ).toBeTruthy();
        expect(server.callsTo("PATCH", "/enrolments/101/terms/finals")).toHaveLength(1);
    });
});

describe("grade history for a new student", () => {
    const newStudent = () => studentRoutes({ enrolments: [] });

    it("says there is no history yet, for the term shown", async () => {
        renderPage(newStudent());

        expect(await screen.findByText("No grade history yet")).toBeTruthy();
        expect(
            screen.getByText("Each subject's Prelim grade shows here after its first scored task."),
        ).toBeTruthy();
    });

    it("opens the add-subject form with focus on its first field", async () => {
        renderPage(newStudent());
        await screen.findByText("No grade history yet");
        expect(screen.queryByText("New subject")).toBeNull();

        const history = screen.getByRole("region", { name: "Prelim Grade History" });
        fireEvent.click(within(history).getByRole("button", { name: "Add subject" }));

        expect(screen.getByText("New subject")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Subject code"));
    });

    it("keeps the table's own button from moving focus", async () => {
        renderPage(newStudent());
        await screen.findByText("No grade history yet");

        fireEvent.click(screen.getByRole("button", { name: "+ Add subject" }));

        expect(screen.getByText("New subject")).toBeTruthy();
        expect(document.activeElement).not.toBe(screen.getByLabelText("Subject code"));
    });
});

describe("adding a subject (F4)", () => {
    function fill(label, value) {
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }

    async function openForm(routes) {
        const server = renderPage({ ...studentRoutes(), ...routes });
        await screen.findByRole("link", { name: "Open IT101" });
        fireEvent.click(screen.getByRole("button", { name: "+ Add subject" }));
        await screen.findByRole("option", { name: "Standard IT Rule (70/30)" });
        fill("Subject code", "it102");
        fill("Subject name", "Data Structures");
        fill("Professor", "Prof. Maria Santos");
        return server;
    }

    it("sends it to the API with the student's section and the chosen rule", async () => {
        const server = await openForm({
            "POST /enrolments": () => ({ status: 201, data: { data: makeApiEnrolments()[0] } }),
        });
        expect(screen.getByLabelText("Program / section").value).toBe("BSIT-2A");
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Add Subject" }));
        });

        expect(server.callsTo("POST", "/enrolments")[0].body).toEqual({
            subjectCode: "IT102",
            subjectName: "Data Structures",
            professorName: "Prof. Maria Santos",
            programSection: "BSIT-2A",
            computationRuleId: 1,
        });
        expect(screen.queryByText("New subject")).toBeNull();
    });

    it("asks a student who hasn't used a rule yet to choose one", async () => {
        const server = renderPage({
            ...studentRoutes({ enrolments: [] }),
            "POST /enrolments": () => ({ status: 201, data: { data: makeApiEnrolments()[0] } }),
        });
        await screen.findByText("No subjects yet");
        fireEvent.click(screen.getByRole("button", { name: "+ Add subject" }));
        await screen.findByRole("option", { name: "Standard IT Rule (70/30)" });
        fill("Subject code", "it102");
        fill("Subject name", "Data Structures");
        fill("Professor", "Prof. Maria Santos");
        const picker = screen.getByLabelText("Grading rule");
        expect(picker.selectedOptions[0].textContent).toBe("Choose a rule");
        expect(picker.getAttribute("aria-describedby")).toBeNull();

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Add Subject" }));
        });
        expect(screen.getByText("Please choose a grading rule.")).toBeTruthy();
        expect(document.activeElement).toBe(picker);
        expect(server.callsTo("POST", "/enrolments")).toHaveLength(0);

        fireEvent.change(picker, { target: { value: "1" } });
        expect(screen.queryByText("Please choose a grading rule.")).toBeNull();
        expect(within(picker).queryByText("Choose a rule")).toBeNull();
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Add Subject" }));
        });
        expect(server.callsTo("POST", "/enrolments")[0].body.computationRuleId).toBe(1);
    });

    it("shows the API's message under its field", async () => {
        await openForm({
            "POST /enrolments": () => ({
                status: 422,
                data: {
                    message: "You already have a subject with that code this semester.",
                    errors: {
                        subjectCode: ["You already have a subject with that code this semester."],
                    },
                },
            }),
        });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Add Subject" }));
        });

        expect(
            await screen.findByText("You already have a subject with that code this semester."),
        ).toBeTruthy();
        expect(screen.getByLabelText("Subject code").getAttribute("aria-invalid")).toBe("true");
    });

    it("keeps what was typed when the API can't be reached", async () => {
        await openForm({ "POST /enrolments": () => NETWORK_ERROR });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Add Subject" }));
        });

        expect(
            await screen.findByText(
                "CompUGrade can't be reached. Check your connection and try again.",
            ),
        ).toBeTruthy();
        expect(screen.getByLabelText("Subject name").value).toBe("Data Structures");
    });
});
