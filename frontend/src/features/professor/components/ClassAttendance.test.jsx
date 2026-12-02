// @vitest-environment jsdom
// Attendance (spec/roles/professor.md §10, T-JM-69): the professor's settings
// and Attendance tab, and the student's card on Subject Detail.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AttendanceCard } from "@/features/subjects/components/AttendanceCard";
import { DEFAULT_ATTENDANCE } from "@/lib/attendance";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { AttendanceSettingsCard } from "./AttendanceSettingsCard";
import { ClassAttendance } from "./ClassAttendance";

setupBrowserTests();

const CLASS = { id: 4, attendance: DEFAULT_ATTENDANCE, updatedAt: "t1" };
const ROSTER = [
    { id: 10, name: "Ana", grades: {} },
    { id: 11, name: "Ben", grades: {} },
];

async function press(name, scope = screen) {
    await act(async () => {
        fireEvent.click(scope.getByRole("button", { name }));
    });
}

describe("AttendanceSettingsCard", () => {
    it("turns attendance on with its weights and thresholds, checked first", async () => {
        const server = fakeApi({
            "PATCH /classes/:id": ({ body }) => ({ data: { ...CLASS, ...body } }),
        });
        render(
            <AttendanceSettingsCard
                schoolClass={{ ...CLASS, attendance: null }}
                onSaved={vi.fn()}
            />,
        );

        fireEvent.click(screen.getByRole("switch", { name: "Take attendance" }));
        fireEvent.change(screen.getByLabelText("Drop after (absences)"), {
            target: { value: "2" },
        });
        await press("Save attendance");
        expect(screen.getByText("Drop must come after Consult.")).toBeTruthy();
        expect(server.callsTo("PATCH", "/classes/4")).toHaveLength(0);

        fireEvent.change(screen.getByLabelText("Drop after (absences)"), {
            target: { value: "6" },
        });
        await press("Save attendance");
        expect(server.callsTo("PATCH", "/classes/4")[0].body).toEqual({
            attendance: DEFAULT_ATTENDANCE,
            updatedAt: "t1",
        });
    });
});

describe("ClassAttendance", () => {
    it("adds a session, marks students and shows their absences and status", async () => {
        let sessions = [];
        const server = fakeApi({
            "GET /classes/:id/attendance": () => ({ data: sessions }),
            "GET /classes/:id/students": () => ({ data: ROSTER }),
            "POST /classes/:id/sessions": ({ body }) => {
                sessions = [{ id: 1, heldOn: body.heldOn, marks: {} }];
                return { status: 201, data: { data: sessions[0] } };
            },
            "PUT /class-sessions/:id/marks": ({ body }) => {
                sessions = [
                    {
                        ...sessions[0],
                        marks: Object.fromEntries(body.marks.map((m) => [m.enrolmentId, m.status])),
                    },
                ];
                return { data: sessions[0] };
            },
        });
        render(<ClassAttendance schoolClass={CLASS} />);

        expect(await screen.findByText("No sessions yet")).toBeTruthy();
        fireEvent.change(screen.getByLabelText("Session date"), {
            target: { value: "2026-11-10" },
        });
        await press("Add session");

        const marks = await screen.findByRole("list", { name: "Marks" });
        fireEvent.click(
            within(within(marks).getByText("Ana").closest("li")).getByRole("button", {
                name: "Absent",
            }),
        );
        fireEvent.click(
            within(within(marks).getByText("Ben").closest("li")).getByRole("button", {
                name: "Late",
            }),
        );
        await press("Save marks");

        expect(await screen.findByText("Marks saved.")).toBeTruthy();
        expect(server.callsTo("PUT", "/class-sessions/1/marks")[0].body.marks).toEqual([
            { enrolmentId: 10, status: "absent" },
            { enrolmentId: 11, status: "late" },
        ]);
        expect(await screen.findByText(/1 absences \(1 absent, 0 late\)/)).toBeTruthy();
    });
});

describe("AttendanceCard", () => {
    it("shows nothing when the class doesn't take attendance", async () => {
        const server = fakeApi({
            "GET /enrolments/:id/attendance": () => ({ data: { settings: null, sessions: [] } }),
        });
        const { container } = render(<AttendanceCard enrolmentId={101} />);
        await vi.waitFor(() =>
            expect(server.callsTo("GET", "/enrolments/101/attendance")).toHaveLength(1),
        );
        await vi.waitFor(() => expect(container.textContent).toBe(""));
    });

    it("shows the student's absences, status and each session's mark", async () => {
        fakeApi({
            "GET /enrolments/:id/attendance": () => ({
                data: {
                    settings: DEFAULT_ATTENDANCE,
                    sessions: [
                        { heldOn: "2026-11-10", status: "absent" },
                        { heldOn: "2026-11-12", status: "late" },
                        { heldOn: "2026-11-14", status: null },
                    ],
                },
            }),
        });
        render(<AttendanceCard enrolmentId={101} />);

        expect(await screen.findByText("1.5 absences")).toBeTruthy();
        expect(screen.getByText("Active")).toBeTruthy();
        expect(screen.getByText("Not marked")).toBeTruthy();
    });
});
