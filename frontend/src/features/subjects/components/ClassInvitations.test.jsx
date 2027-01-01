// @vitest-environment jsdom
// The invitations a student got from professors (F4, T-JM-161): reviewed as a
// class code's class is, then joined or declined, in both views.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearDisplayPreferences, setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ClassInvitations } from "./ClassInvitations";

setupBrowserTests();
afterEach(() => clearDisplayPreferences());

const INVITATION = {
    id: 5,
    subjectCode: "IT102",
    subjectName: "Data Structures",
    professorName: "Prof. Maria Santos",
    professorEmail: "maria@faculty.edu",
    professorVerified: false,
    programSection: "BSIT-2A",
    semester: "first",
    academicYear: "2026-2027",
    sentAt: "2026-11-10T02:00:00Z",
};
const NOT_CONFIRMED =
    "CompUGrade hasn't confirmed that this person is a professor. If you don't know this email, ask your school.";
const PREVIEW = {
    ...INVITATION,
    classId: 7,
    ruleName: "Lecture rule",
    semesterEnded: false,
    wasInClass: false,
    tasks: [{ id: 91, term: "prelim", title: "Quiz 1", criterionName: "Quizzes", maxScore: 20 }],
    ownSubjects: [],
};
const OWN = {
    enrolmentId: 101,
    subjectCode: "IT102",
    subjectName: "Data Structures",
    reason: "code",
    ruleFrom: "My rule",
    draftScoresDropped: false,
    tasks: [
        {
            id: 1,
            term: "prelim",
            title: "Quiz 1",
            score: 18,
            maxScore: 20,
            matchId: 91,
            countsIfKept: true,
        },
    ],
};

function renderInvitations(routes = {}, preview = PREVIEW) {
    let waiting = [INVITATION];
    const answered = (answer) => () => {
        waiting = [];
        return answer;
    };
    const server = fakeApi({
        "GET /invitations": () => ({ data: waiting }),
        "GET /invitations/:id": () => ({ data: preview }),
        "POST /invitations/:id/accept": answered({ status: 201, data: { data: { id: 55 } } }),
        "POST /invitations/:id/decline": answered({ status: 204 }),
        ...routes,
    });
    const onJoined = vi.fn();
    render(<ClassInvitations onJoined={onJoined} />);
    return { server, onJoined };
}

const press = async (name) => fireEvent.click(await screen.findByRole("button", { name }));

describe("ClassInvitations", () => {
    it("says who invited the student to which class, and joins after a review", async () => {
        const { server, onJoined } = renderInvitations();
        expect(
            await screen.findByRole("heading", {
                name: "Prof. Maria Santos invited you to IT102 Data Structures",
            }),
        ).toBeTruthy();
        expect(screen.getByText("BSIT-2A · First Semester 2026–2027")).toBeTruthy();
        expect(screen.getByText("maria@faculty.edu")).toBeTruthy();
        expect(screen.getByText("Not verified")).toBeTruthy();
        expect(screen.getByText(NOT_CONFIRMED)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Join class" })).toBeNull();

        await press("Review");
        expect(await screen.findByText("Lecture rule")).toBeTruthy();
        // The focus moves once the class is drawn.
        await waitFor(() => expect(document.activeElement.textContent).toBe("Data Structures"));
        // On the invitation and on its class, explained once.
        expect(screen.getAllByText("Not verified")).toHaveLength(2);
        expect(screen.getAllByText(NOT_CONFIRMED)).toHaveLength(1);
        await press("Join class");

        await waitFor(() => expect(onJoined).toHaveBeenCalledWith({ id: 55 }));
        expect(server.callsTo("POST", "/invitations/5/accept")[0].body).toEqual({});
        const message = await screen.findByText("You joined Data Structures.");
        await waitFor(() => expect(document.activeElement).toBe(message));
        expect(screen.queryByRole("heading")).toBeNull();
    });

    it("links the student's own subject, as joining with a code does", async () => {
        const { server, onJoined } = renderInvitations({}, { ...PREVIEW, ownSubjects: [OWN] });
        await press("Review");
        await press("Link and join");
        await waitFor(() => expect(onJoined).toHaveBeenCalled());
        expect(server.callsTo("POST", "/invitations/5/accept")[0].body).toEqual({
            linkEnrolmentId: 101,
            outcomes: [{ ownTaskId: 1, action: "pair", taskId: 91 }],
        });
    });

    it("declines after asking", async () => {
        const { server, onJoined } = renderInvitations();
        await press("Review");
        await press("Decline");
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Decline this invitation?")).toBeTruthy();
        expect(
            within(dialog).getByText(
                "Your professor isn't told. If you change your mind, use the class code or ask your professor.",
            ),
        ).toBeTruthy();
        fireEvent.click(within(dialog).getByRole("button", { name: "Decline" }));

        const message = await screen.findByText("Invitation declined.");
        await waitFor(() => expect(document.activeElement).toBe(message));
        expect(server.callsTo("POST", "/invitations/5/decline")).toHaveLength(1);
        expect(onJoined).not.toHaveBeenCalled();
    });

    it("says what joining means for a past semester, or a class the student was in", async () => {
        renderInvitations({}, { ...PREVIEW, semesterEnded: true, wasInClass: true });
        await press("Review");
        expect(
            await screen.findByText(
                "This semester has ended, so you can't leave this class after you join.",
            ),
        ).toBeTruthy();
        expect(
            screen.getByText("You were in this class before. Everything you had in it comes back."),
        ).toBeTruthy();

        await press("Join class");
        expect(
            await screen.findByText(
                "You joined Data Structures. It's in My Subjects, under First Semester 2026–2027.",
            ),
        ).toBeTruthy();
    });

    it("says when the invitation is gone, or the class is finalized", async () => {
        const finalized = "The grades of this class are finalized, so it can't be joined.";
        let answer = { status: 403, data: { message: finalized } };
        renderInvitations({ "GET /invitations/:id": () => answer });
        await press("Review");
        expect(await screen.findByText(finalized)).toBeTruthy();

        answer = { status: 404, data: { message: "Not Found" } };
        await press("Review");
        expect(await screen.findByText("This invitation isn't there any more.")).toBeTruthy();
    });

    it("has Simple view's words", async () => {
        setDisplayPreferences({ view: "simple" });
        renderInvitations();
        expect(
            await screen.findByText("Your teacher invited you to Data Structures."),
        ).toBeTruthy();
        await press("Look at it");
        expect(await screen.findByRole("button", { name: "Join" })).toBeTruthy();
    });

    it("shows nothing without invitations", async () => {
        const { server } = renderInvitations({ "GET /invitations": () => ({ data: [] }) });
        await waitFor(() => expect(server.callsTo("GET", "/invitations")).toHaveLength(1));
        expect(screen.queryByRole("list")).toBeNull();
    });
});
