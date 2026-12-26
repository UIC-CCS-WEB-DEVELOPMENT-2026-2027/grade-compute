// @vitest-environment jsdom
// A class's Students tab (spec/roles/professor.md §3, T-JM-66): official grades
// and missing tasks per student and for the class, removing a student after a
// confirmation, inviting students by email, and those no longer in the class
// (T-JM-161).
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ClassStudents } from "./ClassStudents";

setupBrowserTests();

const RULE = {
    criteria: [
        { id: "labs", name: "Labs", weight: 0.6, children: [] },
        { id: "exam", name: "Exam", weight: 0.4, children: [] },
    ],
    effectiveMultipliers: { labs: 0.6, exam: 0.4 },
};
const CLASS = { id: 4, subjectCode: "QA203", programSection: "BSIT-2A", rule: RULE };

function entry(id, name, lab, exam) {
    return {
        id,
        studentId: id + 100,
        name,
        email: `${name.toLowerCase()}@student.edu`,
        programSection: "BSIT-2A",
        grades: {
            prelim: {
                labs: [{ id: 1, title: "Lab 1", maxScore: 50, officialScore: lab }],
                exam: [{ id: 2, title: "Prelim Exam", maxScore: 100, officialScore: exam }],
            },
            midterm: {},
            finals: {},
        },
    };
}

async function press(name, scope = screen) {
    await act(async () => {
        fireEvent.click(scope.getByRole("button", { name }));
    });
}

describe("ClassStudents", () => {
    it("shows each student's official grades and missing tasks, and the class's", async () => {
        fakeApi({
            "GET /classes/:id/students": () => ({
                data: [entry(1, "Ana", 42, 81), entry(2, "Ben", 40, null)],
            }),
        });
        render(<ClassStudents schoolClass={CLASS} />);

        const ana = (await screen.findByText("Ana")).closest("li");
        // The Prelim grade, and the final grade so far.
        expect(within(ana).getAllByText("82.8%")).toHaveLength(2);
        expect(within(ana).getByRole("button", { name: "0 missing tasks for Ana" }).disabled).toBe(
            true,
        );

        await press("1 missing tasks for Ben");
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Prelim · Exam · Prelim Exam")).toBeTruthy();

        expect(screen.getByText("1 student: Ben")).toBeTruthy();
    });

    it("says when the class has no students", async () => {
        fakeApi({ "GET /classes/:id/students": () => ({ data: [] }) });
        render(<ClassStudents schoolClass={CLASS} />);

        expect(await screen.findByText("No students yet")).toBeTruthy();
    });

    it("invites a pasted list, and says which emails were skipped", async () => {
        let waiting = [];
        const server = fakeApi({
            "GET /classes/:id/students": () => ({ data: [] }),
            "GET /classes/:id/invitations": () => ({ data: waiting }),
            "POST /classes/:id/invitations": () => {
                waiting = [{ id: 1, email: "ana@school.edu", sentAt: "2026-11-10T02:00:00Z" }];
                return {
                    status: 201,
                    data: {
                        data: {
                            sent: waiting,
                            skipped: [
                                { email: "ben@school.edu", reason: "in_class" },
                                { email: "cara@school.edu", reason: "invited" },
                                { email: "dan", reason: "invalid" },
                            ],
                        },
                    },
                };
            },
        });
        render(<ClassStudents schoolClass={CLASS} />);
        const field = await screen.findByLabelText("Invite students by email");

        await press("Send invitations");
        expect(screen.getByText("Enter at least one email.")).toBeTruthy();

        fireEvent.change(field, {
            target: { value: "Ana Cruz <ana@school.edu>\nben@school.edu, ANA@school.edu; dan" },
        });
        expect(screen.queryByText("Enter at least one email.")).toBeNull();
        expect(screen.getByText("3 emails")).toBeTruthy();
        await press("Send 3 invitations");

        expect(await screen.findByText("1 invitation sent.")).toBeTruthy();
        expect(server.callsTo("POST", "/classes/4/invitations")[0].body).toEqual({
            emails: ["ana@school.edu", "ben@school.edu", "dan"],
        });
        const skipped = screen.getByRole("list", { name: "Skipped emails" });
        expect(
            within(skipped)
                .getAllByRole("listitem")
                .map((item) => item.textContent),
        ).toEqual([
            "ben@school.edu: Already in this class",
            "cara@school.edu: Already invited",
            "dan: Not a valid email address",
        ]);
        // Only what can be corrected stays.
        expect(field.value).toBe("dan");
        expect(await screen.findByRole("region", { name: "Invitations waiting" })).toBeTruthy();
    });

    it("clears the last try's error when the next one works", async () => {
        const answers = [
            { status: 429, data: { message: "You can send 0 more invitations today." } },
            { status: 201, data: { data: { sent: [{ id: 1 }], skipped: [] } } },
        ];
        fakeApi({
            "GET /classes/:id/students": () => ({ data: [] }),
            "POST /classes/:id/invitations": () => answers.shift(),
        });
        render(<ClassStudents schoolClass={CLASS} />);
        const field = await screen.findByLabelText("Invite students by email");
        fireEvent.change(field, { target: { value: "ana@school.edu" } });
        await press("Send 1 invitation");
        expect(await screen.findByText("You can send 0 more invitations today.")).toBeTruthy();

        await press("Send 1 invitation");
        expect(await screen.findByText("1 invitation sent.")).toBeTruthy();
        expect(screen.queryByText("You can send 0 more invitations today.")).toBeNull();
    });

    it("refuses more than 100 emails, and shows how many are left today", async () => {
        const server = fakeApi({
            "GET /classes/:id/students": () => ({ data: [] }),
            "POST /classes/:id/invitations": () => ({
                status: 429,
                data: { message: "You can send 40 more invitations today." },
            }),
        });
        render(<ClassStudents schoolClass={CLASS} />);
        const field = await screen.findByLabelText("Invite students by email");
        const list = (count) =>
            Array.from({ length: count }, (_, index) => `s${index}@school.edu`).join(" ");

        fireEvent.change(field, { target: { value: list(101) } });
        await press("Send 101 invitations");
        expect(screen.getByText("Send 100 emails or fewer at a time.")).toBeTruthy();
        expect(server.callsTo("POST", "/classes/4/invitations")).toHaveLength(0);

        fireEvent.change(field, { target: { value: list(41) } });
        await press("Send 41 invitations");
        expect(await screen.findByText("You can send 40 more invitations today.")).toBeTruthy();
        expect(field.value).toBe(list(41));
    });

    it("lists the waiting invitations, and cancels one or all", async () => {
        let waiting = Array.from({ length: 12 }, (_, index) => ({
            id: index + 1,
            email: `s${index + 1}@school.edu`,
            sentAt: "2026-11-10T02:00:00Z",
        }));
        const server = fakeApi({
            "GET /classes/:id/students": () => ({ data: [] }),
            "GET /classes/:id/invitations": () => ({ data: waiting }),
            "DELETE /classes/:id/invitations/:invitation": ({ params }) => {
                waiting = waiting.filter(({ id }) => id !== Number(params.invitation));
                return { status: 204 };
            },
            "DELETE /classes/:id/invitations": () => {
                waiting = [];
                return { status: 204 };
            },
        });
        render(<ClassStudents schoolClass={CLASS} />);
        const region = await screen.findByRole("region", { name: "Invitations waiting" });
        expect(within(region).getByText("s1@school.edu")).toBeTruthy();
        expect(within(region).getAllByText("Waiting for the student · Nov 10, 2026")).toHaveLength(
            10,
        );
        await press("Show all 12", within(region));
        expect(within(region).getByText("s12@school.edu")).toBeTruthy();

        await press("Cancel the invitation to s1@school.edu", within(region));
        await waitFor(() => expect(within(region).queryByText("s1@school.edu")).toBeNull());
        expect(document.activeElement.textContent).toBe("Invitations waiting");

        await press("Cancel all", within(region));
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Cancel 11 invitations?")).toBeTruthy();
        await press("Cancel all", within(dialog));
        await waitFor(() =>
            expect(screen.queryByRole("region", { name: "Invitations waiting" })).toBeNull(),
        );
        expect(server.callsTo("DELETE", "/classes/4/invitations")).toHaveLength(1);
    });

    it("keeps the records of a student who is no longer in the class", async () => {
        let endedBy = "professor";
        const server = fakeApi({
            "GET /classes/:id/students": () => ({ data: [] }),
            "GET /classes/:id/former-students": () => ({
                data: {
                    students: [
                        {
                            ...entry(1, "Ana", 42, null),
                            endedAt: "2026-11-10T02:00:00Z",
                            endedBy,
                            scoreChanges: [
                                {
                                    id: 9,
                                    taskId: 1,
                                    taskTitle: "Lab 1",
                                    oldScore: 40,
                                    newScore: 42,
                                    changedBy: "Prof. Santos",
                                    changedAt: "2026-11-09T02:00:00Z",
                                    reason: "Counted twice",
                                },
                            ],
                            attendance: [{ heldOn: "2026-11-05", term: "prelim", status: "late" }],
                        },
                    ],
                    deletedAccounts: ["2026-11-10T02:00:00Z", "2026-11-02T02:00:00Z"],
                },
            }),
            "POST /classes/:id/former-students/:studentId/allow": () => {
                endedBy = "allowed";
                return { data: {} };
            },
        });
        render(<ClassStudents schoolClass={CLASS} />);

        expect(
            await screen.findByText(
                "2 students deleted their accounts: Nov 10, 2026; Nov 2, 2026.",
            ),
        ).toBeTruthy();
        expect(screen.queryByText("Ana")).toBeNull();
        await press(/No longer in this class/);
        expect(screen.getByText("Removed on Nov 10, 2026")).toBeTruthy();

        await press("See Ana's records");
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Prelim · Labs · Lab 1")).toBeTruthy();
        expect(within(dialog).getByText("42/50")).toBeTruthy();
        expect(within(dialog).getByText("Counted twice")).toBeTruthy();
        expect(within(dialog).getByText("Nov 5, 2026").nextSibling.textContent).toBe("Late");
        fireEvent.keyDown(dialog, { key: "Escape" });
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

        await press("Allow Ana to rejoin");
        expect(await screen.findByText("Ana can use the class code again.")).toBeTruthy();
        expect(server.callsTo("POST", "/classes/4/former-students/101/allow")).toHaveLength(1);
        await waitFor(() =>
            expect(screen.queryByRole("button", { name: "Allow Ana to rejoin" })).toBeNull(),
        );
        expect(screen.getByText("Removed on Nov 10, 2026")).toBeTruthy();
    });

    it("only reads a finalized class", async () => {
        fakeApi({
            "GET /classes/:id/students": () => ({ data: [] }),
            "GET /classes/:id/invitations": () => ({
                data: [{ id: 1, email: "ana@school.edu", sentAt: "2026-11-10T02:00:00Z" }],
            }),
        });
        render(<ClassStudents schoolClass={{ ...CLASS, gradeStatus: "finalized" }} />);
        await screen.findByText("This class was finalized without students.");
        expect(screen.queryByLabelText("Invite students by email")).toBeNull();
        expect(screen.queryByText("Invitations waiting")).toBeNull();
    });

    it("removes a student after the confirmation", async () => {
        let roster = [entry(1, "Ana", 42, 81)];
        const server = fakeApi({
            "GET /classes/:id/students": () => ({ data: roster }),
            "DELETE /classes/:id/students/:studentId": () => {
                roster = [];
                return { status: 204 };
            },
        });
        render(<ClassStudents schoolClass={CLASS} />);

        await screen.findByText("Ana");
        await press("Remove Ana");
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Remove Ana from QA203 BSIT-2A?")).toBeTruthy();
        expect(dialog.textContent).toContain(
            "They can't use the class code again unless you allow it.",
        );
        await press("Remove student", within(dialog));

        expect(await screen.findByText("No students yet")).toBeTruthy();
        expect(server.callsTo("DELETE", "/classes/4/students/101")).toHaveLength(1);
    });
});
