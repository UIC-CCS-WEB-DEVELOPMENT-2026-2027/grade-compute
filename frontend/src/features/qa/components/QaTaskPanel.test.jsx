// @vitest-environment jsdom
// The QA task panel (F25): hidden for accounts that aren't a tester's; one task
// at a time; steps only when asked; Done and Skip need words.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { QaTaskPanel } from "./QaTaskPanel";

setupBrowserTests();

const TASK = {
    key: "QA-5",
    title: "Record your Prelim scores",
    goal: "Your Prelim scores are recorded.\n\nThen find each subject's Prelim grade.",
    roles: ["student", "parent"],
    stepsShown: false,
};

// A fake API that keeps the tester's state, as the real one does.
function serve(initial) {
    let state = structuredClone(initial);
    const answer = () => ({ data: state });
    return fakeApi({
        "GET /qa/task": answer,
        "POST /qa/task/next": () => {
            state = { task: TASK, remaining: state.remaining };
            return answer();
        },
        "POST /qa/task/steps": () => {
            state = {
                ...state,
                task: { ...state.task, stepsShown: true, steps: ["Sign in.", "Add the tasks."] },
            };
            return answer();
        },
        "POST /qa/task/done": () => {
            state = { task: null, remaining: state.remaining - 1 };
            return answer();
        },
        "POST /qa/task/skip": () => {
            state = { task: null, remaining: state.remaining - 1 };
            return answer();
        },
    });
}

async function openPanel() {
    fireEvent.click(await screen.findByRole("button", { name: "QA task" }));
    return screen.findByRole("dialog");
}

describe("QaTaskPanel", () => {
    it("shows nothing for an account that isn't a QA tester's", async () => {
        const server = fakeApi({});
        const { container } = render(<QaTaskPanel />);

        await waitFor(() => expect(server.callsTo("GET", "/qa/task")).toHaveLength(1));
        expect(container.innerHTML).toBe("");
        expect(screen.queryByRole("button", { name: "QA task" })).toBeNull();
    });

    it("offers the next task, then shows its goal and roles without the steps", async () => {
        const server = serve({ task: null, remaining: 9 });
        render(<QaTaskPanel />);
        await openPanel();

        expect(screen.getByText("9 tasks left")).toBeTruthy();
        expect(screen.getByText("Ask for your next task when you're ready.")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Next task" }));

        expect(await screen.findByRole("heading", { name: TASK.title })).toBeTruthy();
        expect(screen.getByText("Your Prelim scores are recorded.")).toBeTruthy();
        expect(screen.getByText("Then find each subject's Prelim grade.")).toBeTruthy();
        expect(screen.getByText("Use your accounts: student, parent")).toBeTruthy();
        expect(screen.queryByText("Sign in.")).toBeNull();
        expect(screen.queryByRole("link")).toBeNull();
        expect(server.callsTo("POST", "/qa/task/next")).toHaveLength(1);
    });

    it("reveals the steps when asked", async () => {
        const server = serve({ task: TASK, remaining: 9 });
        render(<QaTaskPanel />);
        await openPanel();

        fireEvent.click(screen.getByRole("button", { name: "Show steps" }));

        expect(await screen.findByText("Sign in.")).toBeTruthy();
        expect(screen.getByText("Add the tasks.")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Show steps" })).toBeNull();
        expect(server.callsTo("POST", "/qa/task/steps")).toHaveLength(1);
    });

    it("needs feedback before Done sends anything", async () => {
        const server = serve({ task: TASK, remaining: 9 });
        render(<QaTaskPanel />);
        await openPanel();

        fireEvent.click(screen.getByRole("button", { name: "Done" }));
        fireEvent.click(screen.getByRole("button", { name: "Finish task" }));

        expect(
            await screen.findByText("Tell us what was hard, confusing or missing."),
        ).toBeTruthy();
        expect(server.callsTo("POST", "/qa/task/done")).toHaveLength(0);

        fireEvent.change(screen.getByLabelText("What was hard, confusing or missing?"), {
            target: { value: "  The target was hard to find.  " },
        });
        fireEvent.click(screen.getByRole("button", { name: "Finish task" }));

        expect(await screen.findByText("Ask for your next task when you're ready.")).toBeTruthy();
        expect(screen.getByText("8 tasks left")).toBeTruthy();
        expect(server.callsTo("POST", "/qa/task/done")[0].body).toEqual({
            feedback: "The target was hard to find.",
        });
    });

    it("asks why before skipping, and can be cancelled", async () => {
        const server = serve({ task: TASK, remaining: 1 });
        render(<QaTaskPanel />);
        await openPanel();

        fireEvent.click(screen.getByRole("button", { name: "Skip" }));
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(screen.queryByLabelText("Why are you skipping this task?")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Skip" }));
        fireEvent.click(screen.getByRole("button", { name: "Skip task" }));
        expect(await screen.findByText("Tell us why you're skipping this task.")).toBeTruthy();

        fireEvent.change(screen.getByLabelText("Why are you skipping this task?"), {
            target: { value: "No time today." },
        });
        fireEvent.click(screen.getByRole("button", { name: "Skip task" }));

        expect(await screen.findByText("You've finished every task. Thank you!")).toBeTruthy();
        expect(server.callsTo("POST", "/qa/task/skip")[0].body).toEqual({
            reason: "No time today.",
        });
    });

    it("says when the task couldn't be loaded, with Try again", async () => {
        fakeApi({ "GET /qa/task": () => ({ status: 500, data: { message: "Server Error" } }) });
        render(<QaTaskPanel />);
        await openPanel();

        expect(screen.getByText("Your QA task couldn't be loaded")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    });
});
