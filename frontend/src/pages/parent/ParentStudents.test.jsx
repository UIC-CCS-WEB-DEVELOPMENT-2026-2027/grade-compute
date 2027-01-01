// @vitest-environment jsdom
// The parent's landing page (spec/roles/parent.md §2, §3, T-JM-76, T-JM-77):
// "Link a student" in one of two ways, where each request stands,
// and a card per linked student with their official subjects.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { getKeptLinkCode, keepLinkCode } from "@/lib/dom/keptLinkCode";
import { loadSession } from "@/services/auth";
import { TEST_PROFILE, TEST_STUDENT, fakeApi } from "@/test/api";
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
        ...(status === "approved"
            ? { student: { id: 100 + id, name: `Student ${id}`, programSection: "BSIT-2A" } }
            : { typedStudentNumber: `2026-0000${id}` }),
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

const HIDDEN = "This student's account is deactivated, so their grades aren't shown.";

async function renderPage(routes = {}) {
    const server = fakeApi({
        "GET /user": () => ({ data: PARENT }),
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

const field = (label) => screen.getByRole("textbox", { name: label });

function type(label, value) {
    fireEvent.change(field(label), { target: { value } });
}

function choose(way) {
    fireEvent.click(screen.getByRole("radio", { name: way }));
}

async function send(button = "Send request") {
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: button }));
    });
}

afterEach(() => sessionStorage.clear());

describe("ParentStudents (T-JM-76, T-JM-77)", () => {
    describe("from a student's link (T-JM-195)", () => {
        const INVALID = "This code isn't valid. Ask the student for a new one.";

        it("has the code filled in and starts at the relationship", async () => {
            keepLinkCode("K7M2QX9P");
            await renderPage();
            expect(field("Link code").value).toBe("K7M2QX9P");
            await waitFor(() => expect(document.activeElement).toBe(field("Relationship")));
        });

        it("sends the code and then forgets it", async () => {
            keepLinkCode("K7M2QX9P");
            const server = await renderPage({
                "POST /parent-links": () => ({ status: 201, data: { data: link(5, "approved") } }),
            });
            type("Relationship", "Mother");
            await send("Link student");
            expect(await screen.findByText(/^Linked\./)).toBeTruthy();
            expect(server.callsTo("POST", "/parent-links")[0].body).toEqual({
                method: "code",
                relationship: "Mother",
                code: "K7M2QX9P",
            });
            expect(field("Link code").value).toBe("");
            expect(getKeptLinkCode()).toBe("");
        });

        it("doesn't bring back a code the API refused", async () => {
            keepLinkCode("K7M2QX9P");
            await renderPage({
                "POST /parent-links": () => ({
                    status: 422,
                    data: { message: INVALID, errors: { code: [INVALID] } },
                }),
            });
            type("Relationship", "Mother");
            await send("Link student");
            expect(await screen.findByText(INVALID)).toBeTruthy();
            expect(getKeptLinkCode()).toBe("");
        });

        it("keeps the code when the API doesn't answer", async () => {
            keepLinkCode("K7M2QX9P");
            await renderPage({ "POST /parent-links": () => ({ status: 500, data: {} }) });
            type("Relationship", "Mother");
            await send("Link student");
            expect(await screen.findByRole("alert")).toBeTruthy();
            expect(getKeptLinkCode()).toBe("K7M2QX9P");
        });

        it("forgets the code once the parent types another", async () => {
            keepLinkCode("K7M2QX9P");
            await renderPage();
            type("Link code", "ABCD2345");
            expect(getKeptLinkCode()).toBe("");
        });

        it("leaves the keyboard where it was without a link", async () => {
            await renderPage();
            await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
            expect(document.activeElement).toBe(document.body);
        });
    });

    it("starts with a link code, and links at once with it", async () => {
        const server = await renderPage({
            "POST /parent-links": () => ({ status: 201, data: { data: link(4, "approved") } }),
        });
        const ways = screen.getByRole("radiogroup", { name: "How do you want to link?" });
        expect(within(ways).getAllByRole("radio")).toHaveLength(2);
        expect(screen.getByRole("radio", { name: "Link code" }).getAttribute("aria-checked")).toBe(
            "true",
        );
        expect(
            screen.getByText(
                "Ask the student to create a link in their CompUGrade settings. Open it, or type its code here.",
            ),
        ).toBeTruthy();
        expect(screen.queryByLabelText("Student number")).toBeNull();

        await send("Link student");
        expect(screen.getByText("Relationship is required.")).toBeTruthy();
        expect(screen.getByText("Enter the link code.")).toBeTruthy();
        expect(server.callsTo("POST", "/parent-links")).toHaveLength(0);

        type("Relationship", " Mother ");
        type("Link code", "abcd2345");
        await send("Link student");
        expect(server.callsTo("POST", "/parent-links")[0].body).toEqual({
            method: "code",
            relationship: "Mother",
            code: "abcd2345",
        });
        expect(
            screen.getByText("Linked. You can now follow this student's official grades."),
        ).toBeTruthy();
        expect(field("Link code").value).toBe("");
    });

    describe("the weekly email (T-JM-196)", () => {
        const EMAILS =
            "We'll email you once a week when there are new scores. You can turn this off in Settings.";

        async function linkWith(weeklyEmail, routes = {}) {
            await renderPage({
                "POST /parent-links": () => ({
                    status: 201,
                    data: { data: link(4, "approved", { weeklyEmail }) },
                }),
                ...routes,
            });
            type("Relationship", "Mother");
            type("Link code", "ABCD2345");
            await send("Link student");
            expect(await screen.findByText(/^Linked\./)).toBeTruthy();
        }

        it("is told when the student chose it", async () => {
            await linkWith(true);
            expect(screen.getByText(/^Linked\./).textContent).toContain(EMAILS);
        });

        it("isn't when the student chose grades only", async () => {
            await linkWith(false);
            expect(screen.queryByText(/once a week/)).toBeNull();
        });

        it("isn't when the parent has turned these emails off", async () => {
            await linkWith(true, {
                "GET /profile": () => ({ data: { ...TEST_PROFILE, gradeNotifications: false } }),
            });
            expect(screen.queryByText(/once a week/)).toBeNull();
        });
    });

    it("keeps the relationship and clears the errors when the way changes", async () => {
        await renderPage();
        type("Relationship", "Mother");
        await send("Link student");
        expect(screen.getByText("Enter the link code.")).toBeTruthy();

        choose("Guardian details");
        expect(screen.queryByText("Enter the link code.")).toBeNull();
        expect(screen.queryByRole("textbox", { name: "Link code" })).toBeNull();
        expect(screen.getByLabelText("Relationship").value).toBe("Mother");
        expect(screen.getByLabelText("Your full name")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Send request" })).toBeTruthy();
    });

    it("shows the code's refusal under its field", async () => {
        await renderPage({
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
        await send("Link student");
        expect(
            screen.getByText("This code isn't valid. Ask the student for a new one."),
        ).toBeTruthy();
        expect(field("Link code").getAttribute("aria-invalid")).toBe("true");
    });

    it("asks for the guardian details and shows a mismatch under the form", async () => {
        const server = await renderPage({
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
        choose("Guardian details");
        type("Relationship", "Mother");
        type("Student number", "2026-00123");
        type("Your full name", "Rosa Reyes");
        type("Your email", "rosa");
        await send();
        expect(screen.getByText("Enter a valid email address.")).toBeTruthy();

        type("Your email", "rosa@mail.com");
        await send();
        expect(server.callsTo("POST", "/parent-links")[0].body).toEqual({
            method: "details",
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

    it("sends the guardian details, and says a declined request needs a link code", async () => {
        const DECLINED = "This student didn't approve your request. Ask them for a link code.";
        let answer = { status: 201, data: { data: link(1, "waiting_for_student") } };
        await renderPage({ "POST /parent-links": () => answer });
        const fill = () => {
            type("Relationship", "Mother");
            type("Student number", "2026-00001");
            type("Your full name", "Rosa Reyes");
            type("Your email", "rosa@mail.com");
        };
        choose("Guardian details");
        fill();
        await send();
        expect(screen.getByText("Request sent. The student will check it.")).toBeTruthy();

        answer = { status: 409, data: { message: DECLINED } };
        fill();
        await send();
        expect(screen.getByText(DECLINED)).toBeTruthy();
    });

    it("shows the API's words for a request that exists, and the limit's", async () => {
        let status = 409;
        await renderPage({
            "POST /parent-links": () => ({
                status,
                data: {
                    message:
                        status === 409
                            ? "You're already linked to this student, or waiting for them to confirm."
                            : "Too Many Attempts.",
                },
            }),
        });
        type("Relationship", "Mother");
        type("Link code", "ABCD2345");
        await send("Link student");
        expect(
            screen.getByText(
                "You're already linked to this student, or waiting for them to confirm.",
            ),
        ).toBeTruthy();

        status = 429;
        await send("Link student");
        expect(screen.getByText("Too many attempts. Try again in a minute.")).toBeTruthy();
    });

    it("lists each request that isn't approved with where it stands", async () => {
        await renderPage({
            "GET /parent-links": () => ({
                data: [
                    link(1, "waiting_for_student"),
                    link(3, "rejected", { note: "Ask the student for a new link." }),
                    link(4, "waiting_for_student", { typedStudentNumber: null }),
                    link(5, "approved"),
                ],
            }),
        });

        const requests = (await screen.findByRole("heading", { name: "Requests" })).closest(
            "[data-slot=card]",
        );
        const items = within(requests).getAllByRole("listitem");
        expect(items.map((item) => item.textContent)).toEqual([
            "Student number 2026-00001as MotherWaiting for the student to confirm",
            "Student number 2026-00003as MotherNot approvedThis request wasn't approved. Note: Ask the student for a new link.",
            "A studentas MotherWaiting for the student to confirm",
        ]);
    });

    it("shows a card per linked student with this semester's official subjects", async () => {
        const server = await renderPage({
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

    it("says beside a subject's grade whether it is under review or final", async () => {
        const withStatus = (id, subjectCode, gradeStatus) => ({
            ...SUBJECT,
            id,
            class: { ...SUBJECT.class, subjectCode, gradeStatus },
        });
        await renderPage({
            "GET /parent-links": () => ({ data: [link(5, "approved")] }),
            "GET /parent/students/:id/enrolments": () => ({
                data: [
                    withStatus(7, "QA203", "entering"),
                    withStatus(8, "QA204", "under_review"),
                    withStatus(9, "QA205", "finalized"),
                ],
            }),
        });

        const row = (code) => screen.getByText(code).closest("li");
        await screen.findByText("QA203");
        expect(within(row("QA204")).getByText("Under review")).toBeTruthy();
        expect(within(row("QA205")).getByText("Finalized")).toBeTruthy();
        expect(within(row("QA203")).queryByText(/^(Under review|Finalized)$/)).toBeNull();
    });

    it("marks a subject only once every term is released (F27)", async () => {
        const released = {
            ...SUBJECT,
            class: {
                ...SUBJECT.class,
                gradeStatus: "entering",
                termGrades: {
                    prelim: { gradeStatus: "finalized" },
                    midterm: { gradeStatus: "under_review" },
                    finals: { gradeStatus: "entering" },
                },
            },
        };
        await renderPage({
            "GET /parent-links": () => ({ data: [link(1, "approved")] }),
            "GET /parent/students/:id/enrolments": () => ({ data: [released] }),
        });

        const row = within((await screen.findByText("Web Development")).closest("li"));
        expect(row.getByText("Grade so far")).toBeTruthy();
        expect(row.queryByText(/^(Under review|Finalized)$/)).toBeNull();
    });

    describe("the card's subjects and new scores (T-JM-194)", () => {
        // QA203 with Quiz 1's score entered at this time (now is 2026-11-11).
        const scoredAt = (officialScoredAt) => ({
            ...SUBJECT,
            grades: {
                ...SUBJECT.grades,
                prelim: { labs: [{ ...SUBJECT.grades.prelim.labs[0], officialScoredAt }] },
            },
        });

        async function renderCard(...subjects) {
            await renderPage({
                "GET /parent-links": () => ({ data: [link(5, "approved")] }),
                "GET /parent/students/:id/enrolments": () => ({ data: subjects }),
            });
            const heading = await screen.findByRole("heading", { name: "Student 5" });
            const card = within(heading.closest("[data-slot=card]"));
            await card.findByText("QA203");
            return card;
        }

        it("opens a subject, and says its grade is the one so far", async () => {
            const card = await renderCard(SUBJECT);
            const subject = card.getByRole("link", { name: /QA203 Web Development/ });
            expect(subject.getAttribute("href")).toBe("/parent/students/105?subject=7");
            expect(within(subject).getByText("Grade so far")).toBeTruthy();
        });

        it("says a subject's rule can't be read, with no name for its grade, and still opens it", async () => {
            const rule = { ...SUBJECT.rule, criteria: { a: { id: "labs", name: "Labs" } } };
            const card = await renderCard({ ...SUBJECT, rule });
            const subject = card.getByRole("link", { name: /QA203 Web Development/ });
            expect(subject.getAttribute("href")).toBe("/parent/students/105?subject=7");
            expect(within(subject).getByText("Grading rule can't be read")).toBeTruthy();
            expect(within(subject).queryByText("No grades yet")).toBeNull();
            expect(within(subject).queryByText("Grade so far")).toBeNull();
        });

        it("lists a new score, which opens its subject at its term", async () => {
            const card = await renderCard(scoredAt("2026-11-10T02:00:00.000000Z"));
            expect(card.getByRole("heading", { name: "New scores" })).toBeTruthy();
            const score = card.getByRole("link", { name: /QA203 · Quiz 1/ });
            expect(score.getAttribute("href")).toBe("/parent/students/105?subject=7&term=prelim");
            expect(within(score).getByText("18 / 20")).toBeTruthy();
            expect(within(score).getByText("Nov 10, 2026")).toBeTruthy();
        });

        it("shows no list when every score is older than 14 days", async () => {
            const card = await renderCard(scoredAt("2026-10-20T02:00:00.000000Z"));
            expect(card.queryByText("New scores")).toBeNull();
        });
    });

    it("says why a deactivated student's grades aren't shown, and keeps the link (T-JM-161)", async () => {
        await renderPage({
            "GET /parent-links": () => ({ data: [link(1, "approved")] }),
            "GET /parent/students/:id/enrolments": () => ({
                status: 403,
                data: { message: HIDDEN },
            }),
        });
        expect(await screen.findByText(HIDDEN)).toBeTruthy();
        expect(screen.getAllByText("Student 1").length).toBeGreaterThan(0);
        expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    });

    it("says when a linked student has no official subjects this semester", async () => {
        await renderPage({
            "GET /parent-links": () => ({ data: [link(5, "approved")] }),
        });
        expect(await screen.findByText("No official subjects this semester")).toBeTruthy();
    });

    it("removes a link after asking", async () => {
        let links = [link(5, "approved")];
        const server = await renderPage({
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
        await renderPage();
        expect(await screen.findByText("No linked students yet")).toBeTruthy();
        expect(screen.queryByRole("heading", { name: "Requests" })).toBeNull();
    });
});
