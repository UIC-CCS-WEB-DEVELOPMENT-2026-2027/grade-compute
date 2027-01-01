// Attendance on the class record's term sheets (spec/roles/professor.md §10,
// T-JM-87): marks typed as letters or counts, new sessions by date, each
// student's absences and status for a term, and what the save sends.
import { describe, expect, it } from "vitest";
import { EMPTY_EDITS, cellKey } from "./record.js";
import {
    NO_DATE,
    TAKEN,
    addNewSession,
    countAttendanceErrorsByTerm,
    deleteSession,
    dropSessionEdits,
    editMark,
    editSessionDate,
    formatSessionDate,
    getAttendanceErrors,
    getAttendancePayload,
    getMarkMessage,
    getMarkStatus,
    getMarkText,
    getRecordSessions,
    getSavedMarks,
    getStudentAttendance,
    mapAttendanceErrors,
    parseMark,
    restoreSession,
} from "./recordAttendance.js";

const SETTINGS = { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 };
const SESSIONS = [
    { id: 8, term: "prelim", heldOn: "2026-08-20", marks: { 10: "late" } },
    { id: 7, term: "prelim", heldOn: "2026-08-18", marks: { 10: "present", 11: "absent" } },
    { id: 9, term: "midterm", heldOn: "2026-10-06", marks: {} },
];
const SAVED = getSavedMarks(SESSIONS);

describe("marks", () => {
    it("takes P, L and A in any case, and the class's counts while late and absence differ", () => {
        expect(parseMark("p", SETTINGS)).toEqual({ status: "present" });
        expect(parseMark(" L ", SETTINGS)).toEqual({ status: "late" });
        expect(parseMark("A", SETTINGS)).toEqual({ status: "absent" });
        expect(parseMark("0", SETTINGS)).toEqual({ status: "present" });
        expect(parseMark("0.5", SETTINGS)).toEqual({ status: "late" });
        expect(parseMark("1", SETTINGS)).toEqual({ status: "absent" });
        expect(parseMark("", SETTINGS)).toEqual({ status: null });
        expect(parseMark("2", SETTINGS)).toBeNull();
        expect(parseMark("x", SETTINGS)).toBeNull();
        // The same count for a late and an absence: numbers aren't taken.
        expect(parseMark("1", { ...SETTINGS, lateWeight: 1 })).toBeNull();
        expect(parseMark("L", { ...SETTINGS, lateWeight: 1 })).toEqual({ status: "late" });
        expect(getMarkMessage(SETTINGS)).toBe("Type P, L or A (or 0, 0.5 or 1).");
    });

    it("shows a mark as its count, what was typed when it isn't a mark, and nothing when unmarked", () => {
        expect(getMarkText(EMPTY_EDITS, SAVED, cellKey(10, 8), SETTINGS)).toBe("0.5");
        expect(getMarkText(EMPTY_EDITS, SAVED, cellKey(10, 7), SETTINGS)).toBe("0");
        expect(getMarkText(EMPTY_EDITS, SAVED, cellKey(11, 8), SETTINGS)).toBe("");
        const typed = editMark(editMark(EMPTY_EDITS, cellKey(11, 8), "a"), cellKey(10, 8), "late!");
        expect(getMarkText(typed, SAVED, cellKey(11, 8), SETTINGS)).toBe("1");
        expect(getMarkText(typed, SAVED, cellKey(10, 8), SETTINGS)).toBe("late!");
        expect(getMarkStatus(typed, SAVED, cellKey(10, 8), SETTINGS)).toBeNull();
        expect(getMarkStatus(typed, SAVED, cellKey(11, 8), SETTINGS)).toBe("absent");
    });
});

describe("sessions", () => {
    it("lists the saved sessions oldest first, then the new ones", () => {
        const { edits, key } = addNewSession(EMPTY_EDITS, "prelim");
        const dated = editSessionDate(edits, key, "2026-08-25");
        expect(
            getRecordSessions(SESSIONS, dated).map((item) => [item.ref, item.term, item.heldOn]),
        ).toEqual([
            [7, "prelim", "2026-08-18"],
            [8, "prelim", "2026-08-20"],
            [9, "midterm", "2026-10-06"],
            ["session-1", "prelim", "2026-08-25"],
        ]);
    });

    it("drops a new session again when its date and marks are emptied, and forgets a deleted one's marks", () => {
        const { edits, key } = addNewSession(EMPTY_EDITS, "prelim");
        let typed = editMark(edits, cellKey(10, key), "P");
        expect(typed.newSessions).toHaveLength(1);
        typed = editMark(typed, cellKey(10, key), "");
        expect(typed.newSessions).toEqual([]);
        const marked = editMark(EMPTY_EDITS, cellKey(10, 7), "A");
        expect(dropSessionEdits(marked, 7).marks).toEqual({});
    });

    it("shows a date as its column does", () => {
        expect(formatSessionDate("2026-12-02")).toBe("Dec 2");
    });
});

describe("absences and status", () => {
    it("counts a term's sessions with what was typed, and the whole course's", () => {
        const recordSessions = getRecordSessions(SESSIONS, EMPTY_EDITS);
        const prelim = recordSessions.filter((item) => item.term === "prelim");
        expect(getStudentAttendance(11, prelim, EMPTY_EDITS, SAVED, SETTINGS)).toMatchObject({
            absences: 1,
            status: "Active",
        });
        const typed = editMark(editMark(EMPTY_EDITS, cellKey(11, 8), "A"), cellKey(11, 9), "A");
        expect(getStudentAttendance(11, prelim, typed, SAVED, SETTINGS).absences).toBe(2);
        expect(getStudentAttendance(11, recordSessions, typed, SAVED, SETTINGS).absences).toBe(3);
        const more = editMark(typed, cellKey(11, 7), "A");
        const all = [
            ...recordSessions,
            { ref: "x", term: "finals", heldOn: "2026-12-01", session: null },
        ];
        expect(
            getStudentAttendance(11, all, editMark(more, cellKey(11, "x"), "L"), SAVED, SETTINGS),
        ).toMatchObject({
            absences: 3.5,
            status: "Consult",
        });
    });
});

describe("checking and saving", () => {
    it("asks for a new session's date, refuses a date the class has, and marks that aren't marks", () => {
        let { edits, key } = addNewSession(EMPTY_EDITS, "prelim");
        edits = editMark(edits, cellKey(10, key), "P");
        const second = addNewSession(edits, "prelim");
        edits = editSessionDate(second.edits, second.key, "2026-08-18");
        edits = editMark(edits, cellKey(11, 8), "9");
        const errors = getAttendanceErrors(getRecordSessions(SESSIONS, edits), edits, SETTINGS);
        expect(errors).toEqual({
            sessions: { [key]: NO_DATE, [second.key]: TAKEN },
            marks: { [cellKey(11, 8)]: "Type P, L or A (or 0, 0.5 or 1)." },
        });
        expect(countAttendanceErrorsByTerm(errors, getRecordSessions(SESSIONS, edits))).toEqual({
            prelim: 3,
        });
    });

    it("sends the new sessions and the marks that changed, a new session's by its key", () => {
        let { edits, key } = addNewSession(EMPTY_EDITS, "midterm");
        edits = editSessionDate(edits, key, "2026-10-08");
        edits = editMark(edits, cellKey(10, key), "L");
        edits = editMark(edits, cellKey(10, 8), "0.5"); // already late: no change
        edits = editMark(edits, cellKey(11, 7), ""); // clears an absence
        const payload = getAttendancePayload(
            getRecordSessions(SESSIONS, edits),
            edits,
            SAVED,
            SETTINGS,
        );
        expect(payload).toEqual({
            sessions: [{ key, term: "midterm", heldOn: "2026-10-08" }],
            deletedSessions: [],
            marks: [
                { sessionId: key, enrolmentId: 10, status: "late", was: null },
                { sessionId: 7, enrolmentId: 11, status: null, was: "absent" },
            ],
        });
        expect(
            mapAttendanceErrors(payload, {
                "sessions.0.heldOn": "This class already has a session on that date.",
                "marks.1.status": "Choose present, late or absent.",
                "scores.0.officialScore": "Enter a score between 0 and 10.",
            }),
        ).toEqual({
            sessions: { [key]: "This class already has a session on that date." },
            marks: { [cellKey(11, 7)]: "Choose present, late or absent." },
        });
    });
});

describe("deleted sessions wait for Save (T-JM-96)", () => {
    it("marks a saved session deleted and restores it; removes a new one at once", () => {
        const deleted = deleteSession(EMPTY_EDITS, 7);
        expect(getRecordSessions(SESSIONS, deleted).find((item) => item.ref === 7).deleted).toBe(
            true,
        );
        expect(restoreSession(deleted, 7).deletedSessions).toEqual({});
        const { edits, key } = addNewSession(EMPTY_EDITS, "prelim");
        expect(deleteSession(editSessionDate(edits, key, "2026-08-25"), key).newSessions).toEqual(
            [],
        );
    });

    it("sends the deletion, not its marks, and leaves it out of the absences", () => {
        let edits = editMark(EMPTY_EDITS, cellKey(11, 7), "x"); // refused, but deleted
        edits = deleteSession(edits, 7);
        const sessions = getRecordSessions(SESSIONS, edits);
        const payload = getAttendancePayload(sessions, edits, SAVED, SETTINGS);
        expect(payload).toEqual({ sessions: [], deletedSessions: [{ id: 7 }], marks: [] });
        expect(getAttendanceErrors(sessions, edits, SETTINGS).marks).toEqual({});
        const prelim = sessions.filter((item) => item.term === "prelim");
        // Ben's absence was on the deleted session.
        expect(getStudentAttendance(11, prelim, edits, SAVED, SETTINGS).absences).toBe(0);
    });
});
