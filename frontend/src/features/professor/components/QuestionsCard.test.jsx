// @vitest-environment jsdom
// The students' questions on the Final grades tab (spec/roles/professor.md
// §16, T-JM-123): what each one shows, acknowledging, replying, and a
// finalized class.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useApiData } from "@/hooks/useApiData";
import { fetchClassQuestions } from "@/services/questions";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { QuestionsCard } from "./QuestionsCard";

setupBrowserTests();

const CLASS = {
    id: 4,
    gradingPeriods: "prelim-midterm-finals",
    tasks: [{ id: 7, term: "prelim", title: "Quiz 1", maxScore: 20 }],
};
const NEW = {
    id: 5,
    taskId: 7,
    enrolmentId: 10,
    studentName: "Ana Cruz",
    details: "Item 4 is right.",
    includedScore: 18,
    status: "sent",
    reply: null,
    repliedAt: null,
    createdAt: "2026-11-10T02:00:00.000000Z",
    files: [{ id: 9, name: "quiz.jpg", type: "image/jpeg", size: 4 }],
};

function Card({ formerIds, schoolClass = CLASS }) {
    const read = useApiData(["class-questions", 4], (signal) => fetchClassQuestions(4, { signal }));
    return <QuestionsCard schoolClass={schoolClass} read={read} formerIds={formerIds} />;
}

async function renderCard(questions, routes = {}, props = {}) {
    let current = questions;
    const change = (id, columns) => {
        current = current.map((item) => (item.id === Number(id) ? { ...item, ...columns } : item));
        return { data: current.find((item) => item.id === Number(id)) };
    };
    const server = fakeApi({
        "GET /classes/:id/questions": () => ({ data: current }),
        "POST /score-questions/:id/acknowledge": ({ params }) =>
            change(params.id, { status: "seen" }),
        "POST /score-questions/:id/reply": ({ params, body }) =>
            change(params.id, {
                status: "answered",
                reply: body.reply,
                repliedAt: "2026-11-11T02:00:00.000000Z",
            }),
        ...routes,
    });
    render(<Card {...props} />);
    await act(async () => {});
    return server;
}

const item = (name = "Ana Cruz, Prelim · Quiz 1") => screen.getByRole("listitem", { name });
const press = (name) =>
    act(async () => {
        fireEvent.click(within(item()).getByRole("button", { name }));
    });

describe("QuestionsCard", () => {
    it("only shows the question of a student who left the class (T-JM-161)", async () => {
        const other = { ...NEW, id: 6, enrolmentId: 11, studentName: "Ben Uy" };
        await renderCard([NEW, other], {}, { formerIds: new Set([10]) });

        expect(within(item()).getByText("No longer in this class")).toBeTruthy();
        expect(within(item()).getByText("Item 4 is right.")).toBeTruthy();
        expect(within(item()).queryByRole("button", { name: "Acknowledge" })).toBeNull();
        expect(within(item()).queryByRole("button", { name: "Reply" })).toBeNull();
        const ben = item("Ben Uy, Prelim · Quiz 1");
        expect(within(ben).getByRole("button", { name: "Acknowledge" })).toBeTruthy();
        expect(within(ben).queryByText("No longer in this class")).toBeNull();
        expect(screen.getByText(/^1 question to acknowledge/)).toBeTruthy();
    });

    it("shows a hidden term's question, but not as one the grades wait for", async () => {
        const schoolClass = {
            ...CLASS,
            gradingPeriods: "whole-course",
            tasks: [{ id: 7, term: "midterm", title: "Quiz 1", maxScore: 20 }],
        };
        await renderCard([NEW], {}, { schoolClass });
        // Named after its own term, which isn't the class's one period (T-JM-219).
        expect(item("Ana Cruz, Midterm · Quiz 1")).toBeTruthy();
        expect(screen.queryByText(/to acknowledge/)).toBeNull();
        expect(
            screen.getByText(
                "What your students asked you to check. Only you and the student see it.",
            ),
        ).toBeTruthy();
    });

    it("shows what the student sent and how many wait", async () => {
        await renderCard([NEW]);
        expect(screen.getByText(/^1 question to acknowledge\./)).toBeTruthy();
        for (const text of ["Ana Cruz", "New", "Item 4 is right.", "18 / 20"]) {
            expect(within(item()).getByText(text)).toBeTruthy();
        }
        expect(within(item()).getByRole("button", { name: "Open quiz.jpg" })).toBeTruthy();
    });

    it("says nothing about a score the student didn't include", async () => {
        await renderCard([{ ...NEW, includedScore: null }]);
        expect(within(item()).queryByText("The student's own score")).toBeNull();
    });

    it("acknowledges, and keeps the focus on the question", async () => {
        const server = await renderCard([NEW]);
        await press("Acknowledge");
        expect(await within(item()).findByText("Acknowledged")).toBeTruthy();
        expect(server.callsTo("POST", "/score-questions/5/acknowledge")).toHaveLength(1);
        expect(within(item()).queryByRole("button", { name: "Acknowledge" })).toBeNull();
        expect(within(item()).getByRole("button", { name: "Reply" })).toBeTruthy();
        expect(document.activeElement).toBe(item());
    });

    it("replies, once there is something to say", async () => {
        const server = await renderCard([NEW]);
        await press("Reply");
        await press("Send reply");
        expect(within(item()).getByText("Write a reply.")).toBeTruthy();
        expect(server.callsTo("POST", "/score-questions/5/reply")).toHaveLength(0);

        fireEvent.change(within(item()).getByLabelText("Reply to Ana Cruz"), {
            target: { value: " I fixed it. " },
        });
        await press("Send reply");
        expect(server.callsTo("POST", "/score-questions/5/reply")[0].body).toEqual({
            reply: "I fixed it.",
        });
        expect(await within(item()).findByText("I fixed it.")).toBeTruthy();
        expect(within(item()).queryByRole("button", { name: "Reply" })).toBeNull();
    });

    it("keeps a reply that couldn't be sent", async () => {
        await renderCard([NEW], {
            "POST /score-questions/:id/reply": () => ({ status: 500, data: {} }),
        });
        await press("Reply");
        const box = within(item()).getByLabelText("Reply to Ana Cruz");
        fireEvent.change(box, { target: { value: "I fixed it." } });
        await press("Send reply");
        expect(within(item()).getByRole("alert").textContent).toMatch(/Something went wrong/);
        expect(box.value).toBe("I fixed it.");
    });

    it("only shows the questions of a finalized class", async () => {
        await renderCard([{ ...NEW, status: "closed", files: [] }]);
        expect(within(item()).getByText("Closed when grades were finalized")).toBeTruthy();
        expect(within(item()).queryAllByRole("button")).toHaveLength(0);
    });

    it("says how it fills, and when it can't be loaded", async () => {
        await renderCard([]);
        expect(screen.getByText("No questions")).toBeTruthy();
    });

    it("shows the reply already sent from another tab, instead of replacing it", async () => {
        const answered = {
            ...NEW,
            status: "answered",
            reply: "I'll correct it to 18.",
            repliedAt: "2026-11-11T01:00:00.000000Z",
        };
        await renderCard([NEW], {
            "POST /score-questions/:id/reply": () => ({
                status: 409,
                data: { message: "You already replied to this question.", current: answered },
            }),
        });
        await press("Reply");
        fireEvent.change(within(item()).getByRole("textbox"), {
            target: { value: "The score stands." },
        });
        await press("Send reply");

        expect(within(item()).getByRole("alert").textContent).toBe(
            "You already replied to this question.",
        );
        expect(within(item()).getByText("I'll correct it to 18.")).toBeTruthy();
        expect(within(item()).queryByRole("textbox")).toBeNull();
        expect(within(item()).queryByRole("button", { name: "Reply" })).toBeNull();
    });
});
