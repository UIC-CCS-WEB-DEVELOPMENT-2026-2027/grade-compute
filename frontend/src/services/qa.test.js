// @vitest-environment jsdom
// The QA task panel's calls (F25, spec/api.md §5.9).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { askNextQaTask, fetchQaTask, finishQaTask, showQaSteps, skipQaTask } from "./qa.js";

const STATE = {
    task: {
        key: "QA-5",
        title: "Record your Prelim scores",
        goal: "Your Prelim scores are recorded.",
        roles: ["student"],
        stepsShown: false,
    },
    remaining: 9,
};

describe("the QA task", () => {
    it("reads the tester's state", async () => {
        fakeApi({ "GET /qa/task": () => ({ data: STATE }) });

        await expect(fetchQaTask()).resolves.toEqual(STATE);
    });

    it("asks for the next task and for the steps", async () => {
        const server = fakeApi({
            "POST /qa/task/next": () => ({ data: STATE }),
            "POST /qa/task/steps": () => ({
                data: { ...STATE, task: { ...STATE.task, stepsShown: true, steps: ["One."] } },
            }),
        });

        await expect(askNextQaTask()).resolves.toEqual(STATE);
        await expect(showQaSteps()).resolves.toMatchObject({ task: { steps: ["One."] } });
        expect(server.callsTo("POST", "/qa/task/next")).toHaveLength(1);
    });

    it("sends Done's feedback and Skip's reason", async () => {
        const done = { task: null, remaining: 8 };
        const server = fakeApi({
            "POST /qa/task/done": () => ({ data: done }),
            "POST /qa/task/skip": () => ({ data: done }),
        });

        await expect(finishQaTask("The target was hard to find.")).resolves.toEqual(done);
        await expect(skipQaTask("No time today.")).resolves.toEqual(done);

        expect(server.callsTo("POST", "/qa/task/done")[0].body).toEqual({
            feedback: "The target was hard to find.",
        });
        expect(server.callsTo("POST", "/qa/task/skip")[0].body).toEqual({
            reason: "No time today.",
        });
    });

    it("fails with the API's answer, such as a 404 for an account that isn't a tester's", async () => {
        fakeApi({});

        await expect(fetchQaTask()).rejects.toMatchObject({ response: { status: 404 } });
    });
});
