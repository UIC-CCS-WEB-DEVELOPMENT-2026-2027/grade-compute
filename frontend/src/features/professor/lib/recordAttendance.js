// Attendance on the class record's term sheets (spec/roles/professor.md §10,
// T-JM-87): a column per session of the term, each student's mark typed as P,
// L or A or as the counts the sheets use, and each student's absences and
// status for the term (the Summary sheet: the whole course). Pure functions;
// the counts come from lib/attendance.js.
//
// A session is referred to by its id once saved, or by its key while new
// ("session-4"). The record's edits add newSessions: [{ key, term, heldOn }]
// and marks: { cellKey(enrolmentId, sessionRef): text }, and deletedSessions:
// { sessionId: true }, the saved sessions deleted when the record is saved
// (T-JM-96).
import { cellKey } from "@/features/professor/lib/record";
import { getAttendanceSummary } from "@/lib/attendance";

export const NO_DATE = "Choose the date of the session.";
export const TAKEN = "This class already has a session on that date.";

export const MARK_LABELS = { present: "Present", late: "Late", absent: "Absent" };
const STATUS_LETTERS = { P: "present", L: "late", A: "absent" };

// Each saved mark: { cellKey(enrolmentId, sessionId): status }, from GET
// /api/classes/{id}/attendance.
export function getSavedMarks(sessions) {
    const marks = {};
    for (const session of sessions) {
        for (const [enrolmentId, status] of Object.entries(session.marks ?? {})) {
            marks[cellKey(enrolmentId, session.id)] = status;
        }
    }
    return marks;
}

// Every session of the record, saved (oldest first) then new: { ref, term,
// heldOn, session (the saved one, or null), deleted }.
export function getRecordSessions(sessions, edits) {
    return [
        ...[...sessions]
            .sort((a, b) => a.heldOn.localeCompare(b.heldOn) || a.id - b.id)
            .map((session) => ({
                ref: session.id,
                term: session.term,
                heldOn: session.heldOn,
                session,
                deleted: Boolean(edits.deletedSessions?.[session.id]),
            })),
        ...(edits.newSessions ?? []).map((item) => ({
            ref: item.key,
            term: item.term,
            heldOn: item.heldOn,
            session: null,
            deleted: false,
        })),
    ];
}

// A mark's count on the sheets: 0 present, the class's late and absence counts.
export function getMarkCount(status, settings) {
    return { present: 0, late: settings.lateWeight, absent: settings.absentWeight }[status];
}

// A typed mark: { status } for P, L or A (any case), or for a count the class
// uses, while its late and absence counts differ; { status: null } when it's
// empty; null when it isn't a mark.
export function parseMark(text, settings) {
    const typed = String(text ?? "").trim();
    if (typed === "") return { status: null };
    const letter = STATUS_LETTERS[typed.toUpperCase()];
    if (letter) return { status: letter };
    if (!/^\d+(\.\d+)?$/.test(typed) || settings.lateWeight === settings.absentWeight) return null;
    const count = Number(typed);
    if (count === 0) return { status: "present" };
    if (count === settings.lateWeight) return { status: "late" };
    if (count === settings.absentWeight) return { status: "absent" };
    return null;
}

export function getMarkMessage(settings) {
    return `Type P, L or A (or 0, ${settings.lateWeight} or ${settings.absentWeight}).`;
}

// What a mark cell shows: the count of a typed or saved mark ("0", "0.5"),
// what was typed when it isn't a mark, or "" when not marked.
export function getMarkText(edits, savedMarks, key, settings) {
    if (key in (edits.marks ?? {})) {
        const parsed = parseMark(edits.marks[key], settings);
        if (!parsed) return edits.marks[key];
        return parsed.status ? String(getMarkCount(parsed.status, settings)) : "";
    }
    const saved = savedMarks[key];
    return saved ? String(getMarkCount(saved, settings)) : "";
}

// A mark in effect: the typed one when it's a mark, else the saved one; null
// when not marked (or what was typed isn't a mark).
export function getMarkStatus(edits, savedMarks, key, settings) {
    if (key in (edits.marks ?? {})) return parseMark(edits.marks[key], settings)?.status ?? null;
    return savedMarks[key] ?? null;
}

// ---------------------------------------------------------------------------
// Editing
// ---------------------------------------------------------------------------

// Typing a date into a term's empty date column makes a new session there:
// returns the edits with it, and its key.
export function addNewSession(edits, term) {
    const key = `session-${edits.nextKey}`;
    return {
        edits: {
            ...edits,
            newSessions: [...(edits.newSessions ?? []), { key, term, heldOn: "" }],
            nextKey: edits.nextKey + 1,
        },
        key,
    };
}

// A new session with no date and no marks is dropped again.
function pruneNewSessions(edits) {
    const marks = edits.marks ?? {};
    const keep = (edits.newSessions ?? []).filter(
        (item) =>
            item.heldOn ||
            Object.entries(marks).some(
                ([key, text]) => key.endsWith(`:${item.key}`) && String(text).trim(),
            ),
    );
    if (keep.length === (edits.newSessions ?? []).length) return edits;
    const gone = (edits.newSessions ?? [])
        .filter((item) => !keep.includes(item))
        .map((item) => item.key);
    return {
        ...edits,
        newSessions: keep,
        marks: Object.fromEntries(
            Object.entries(marks).filter(([key]) => !gone.some((ref) => key.endsWith(`:${ref}`))),
        ),
    };
}

export function editSessionDate(edits, key, heldOn) {
    return pruneNewSessions({
        ...edits,
        newSessions: (edits.newSessions ?? []).map((item) =>
            item.key === key ? { ...item, heldOn } : item,
        ),
    });
}

export function editMark(edits, key, text) {
    return pruneNewSessions({ ...edits, marks: { ...(edits.marks ?? {}), [key]: text } });
}

// Deleting a session from its date's menu (T-JM-96): a saved session is
// marked, and goes when the record is saved; a new one is removed at once.
export function deleteSession(edits, ref) {
    if ((edits.newSessions ?? []).some((item) => item.key === ref)) {
        return dropSessionEdits(edits, ref);
    }
    return { ...edits, deletedSessions: { ...edits.deletedSessions, [ref]: true } };
}

// Restore session: a saved session marked deleted stays.
export function restoreSession(edits, ref) {
    const deletedSessions = { ...edits.deletedSessions };
    delete deletedSessions[ref];
    return { ...edits, deletedSessions };
}

// The edits without a new session's.
export function dropSessionEdits(edits, ref) {
    return {
        ...edits,
        newSessions: (edits.newSessions ?? []).filter((item) => item.key !== ref),
        marks: Object.fromEntries(
            Object.entries(edits.marks ?? {}).filter(([key]) => !key.endsWith(`:${ref}`)),
        ),
    };
}

// ---------------------------------------------------------------------------
// Absences and status
// ---------------------------------------------------------------------------

// One student's absences and status over some sessions (a term's, or all of
// them for the Summary sheet), counting what was typed and leaving out the
// sessions deleted in the record: getAttendanceSummary.
export function getStudentAttendance(enrolmentId, recordSessions, edits, savedMarks, settings) {
    return getAttendanceSummary(
        recordSessions
            .filter((item) => !item.deleted)
            .map((item) =>
                getMarkStatus(edits, savedMarks, cellKey(enrolmentId, item.ref), settings),
            ),
        settings,
    );
}

// ---------------------------------------------------------------------------
// Checking and saving
// ---------------------------------------------------------------------------

// What the browser refuses before saving: { sessions: { ref: message },
// marks: { key: message } }.
export function getAttendanceErrors(recordSessions, edits, settings) {
    const sessions = {};
    const dates = recordSessions.filter((item) => item.session).map((item) => item.heldOn);
    for (const item of recordSessions.filter((entry) => !entry.session)) {
        if (!item.heldOn) sessions[item.ref] = NO_DATE;
        else if (dates.includes(item.heldOn)) sessions[item.ref] = TAKEN;
        dates.push(item.heldOn);
    }
    const marks = {};
    const deleted = new Set(Object.keys(edits.deletedSessions ?? {}));
    for (const [key, text] of Object.entries(edits.marks ?? {})) {
        if (deleted.has(key.slice(key.indexOf(":") + 1))) continue;
        if (!parseMark(text, settings)) marks[key] = getMarkMessage(settings);
    }
    return { sessions, marks };
}

// How many refused dates and marks each term's sheet has: { term: n }.
export function countAttendanceErrorsByTerm(errors, recordSessions) {
    const termOf = Object.fromEntries(recordSessions.map((item) => [String(item.ref), item.term]));
    const counts = {};
    const add = (ref) => {
        const term = termOf[String(ref)];
        if (term) counts[term] = (counts[term] ?? 0) + 1;
    };
    Object.keys(errors.sessions).forEach(add);
    Object.keys(errors.marks).forEach((key) => add(key.slice(key.indexOf(":") + 1)));
    return counts;
}

// What the record's save sends for attendance: { sessions, deletedSessions,
// marks }, the new sessions, the deleted ones, and the marks that differ from
// the saved ones (none of a deleted session's), each with what it was (T-JM-146).
export function getAttendancePayload(recordSessions, edits, savedMarks, settings) {
    const sessions = recordSessions
        .filter((item) => !item.session && item.heldOn)
        .map((item) => ({ key: item.ref, term: item.term, heldOn: item.heldOn }));
    const deleted = recordSessions.filter((item) => item.deleted);
    const deletedRefs = new Set(deleted.map((item) => String(item.ref)));
    const marks = Object.entries(edits.marks ?? {}).flatMap(([key, text]) => {
        if (deletedRefs.has(key.slice(key.indexOf(":") + 1))) return [];
        const parsed = parseMark(text, settings);
        const was = savedMarks[key] ?? null;
        if (!parsed || parsed.status === was) return [];
        const split = key.indexOf(":");
        const ref = key.slice(split + 1);
        return [
            {
                sessionId: /^\d+$/.test(ref) ? Number(ref) : ref,
                enrolmentId: Number(key.slice(0, split)),
                status: parsed.status,
                was,
            },
        ];
    });
    return { sessions, deletedSessions: deleted.map((item) => ({ id: item.ref })), marks };
}

// The API's 422 errors on sessions and marks: { sessions: { ref: message },
// marks: { key: message } }.
export function mapAttendanceErrors(payload, fieldErrors) {
    const sessions = {};
    const marks = {};
    for (const [path, message] of Object.entries(fieldErrors ?? {})) {
        const session = path.match(/^sessions\.(\d+)\./);
        const mark = path.match(/^marks\.(\d+)\./);
        if (session && payload.sessions?.[Number(session[1])]) {
            sessions[payload.sessions[Number(session[1])].key] = message;
        } else if (mark && payload.marks?.[Number(mark[1])]) {
            const sent = payload.marks[Number(mark[1])];
            marks[cellKey(sent.enrolmentId, sent.sessionId)] = message;
        }
    }
    return { sessions, marks };
}

// A session's date as its column shows it: "Dec 2".
export function formatSessionDate(heldOn) {
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
    }).format(new Date(`${heldOn}T00:00:00Z`));
}
