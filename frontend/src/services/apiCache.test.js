// @vitest-environment jsdom
// The reads shared between open screens (spec/api.md §3's 60 a minute).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    clearCache,
    finishWrite,
    forgetCache,
    isFresh,
    loadShared,
    ownCache,
    peekCached,
    startWrite,
} from "./apiCache.js";

beforeEach(() => {
    forgetCache();
});

describe("apiCache", () => {
    it("keeps an answer, fresh for 30 seconds", async () => {
        const { promise } = loadShared("k", async () => "data");
        await promise;
        expect(peekCached("k")).toBe("data");
        expect(isFresh("k")).toBe(true);
        expect(isFresh("k", Date.now() + 30_001)).toBe(false);
    });

    it("keeps the answer to show after a write, but not as fresh", async () => {
        await loadShared("k", async () => "data").promise;
        clearCache();
        expect(peekCached("k")).toBe("data");
        expect(isFresh("k")).toBe(false);
    });

    it("doesn't keep an answer to a request sent before a write", async () => {
        let answer;
        const { promise } = loadShared("k", () => new Promise((done) => (answer = done)));
        await vi.waitFor(() => expect(answer).toBeTypeOf("function"));
        clearCache();
        answer("old");
        await promise;
        expect(peekCached("k")).toBeUndefined();
    });

    it("clears only the reads a write names", async () => {
        const keys = [["enrolment", 1], ["enrolment", 2], ["enrolments", "current"], ["profile"]];
        const [one, two, list, profile] = keys.map((key) => JSON.stringify(key));
        for (const key of [one, two, list, profile]) await loadShared(key, async () => "x").promise;

        clearCache([["enrolment", 1], ["enrolments"]]);
        expect([one, two, list, profile].map((key) => isFresh(key))).toEqual([
            false,
            true,
            false,
            true,
        ]);
    });

    it("keeps the answer to a read on its way that the write didn't change", async () => {
        const key = JSON.stringify(["profile"]);
        let answer;
        const { promise } = loadShared(key, () => new Promise((done) => (answer = done)));
        await vi.waitFor(() => expect(answer).toBeTypeOf("function"));
        clearCache([["enrolments"]]);
        answer("mine");
        await promise;
        expect(isFresh(key)).toBe(true);
    });

    it("forgets everything on sign-in or sign-out", async () => {
        await loadShared("k", async () => "data").promise;
        forgetCache();
        expect(peekCached("k")).toBeUndefined();
    });

    it("cancels a request once no screen needs it", async () => {
        let signal;
        const { release } = loadShared("k", (given) => {
            signal = given;
            return new Promise(() => {});
        });
        await vi.waitFor(() => expect(signal).toBeDefined());
        release();
        await vi.waitFor(() => expect(signal.aborted).toBe(true));
    });

    it("keeps it for a screen that joins again at once", async () => {
        let signal;
        const load = (given) => {
            signal = given;
            return new Promise(() => {});
        };
        const first = loadShared("k", load);
        await vi.waitFor(() => expect(signal).toBeDefined());
        first.release();
        loadShared("k", load);
        await new Promise((done) => setTimeout(done, 5));
        expect(signal.aborted).toBe(false);
    });

    it("keeps fresh answers for a reload of the same account", async () => {
        ownCache(1);
        await loadShared("k", async () => "data").promise;

        vi.resetModules();
        const reloaded = await import("./apiCache.js");
        expect(reloaded.peekCached("k")).toBe("data");
        expect(reloaded.isFresh("k")).toBe(true);
        reloaded.ownCache(1);
        expect(reloaded.peekCached("k")).toBe("data");
    });

    it("forgets a reload's answers when another account signs in", async () => {
        ownCache(1);
        await loadShared("k", async () => "data").promise;

        vi.resetModules();
        const reloaded = await import("./apiCache.js");
        reloaded.ownCache(2);
        expect(reloaded.peekCached("k")).toBeUndefined();
        expect(sessionStorage.getItem("compugrade-api-cache")).toBeNull();
    });

    it("doesn't count a reload's answers as fresh while a write was on its way", async () => {
        ownCache(1);
        await loadShared("k", async () => "old").promise;
        startWrite();
        startWrite();
        finishWrite();

        vi.resetModules();
        const reloaded = await import("./apiCache.js");
        expect(reloaded.wasWriteCutOff()).toBe(true);
        expect(reloaded.peekCached("k")).toBe("old");
        expect(reloaded.isFresh("k")).toBe(false);

        // Until it has been read again after a moment, in case the server was
        // still saving at the first read.
        vi.resetModules();
        expect((await import("./apiCache.js")).wasWriteCutOff()).toBe(true);
        reloaded.forgetCutOffWrite();
        vi.resetModules();
        expect((await import("./apiCache.js")).wasWriteCutOff()).toBe(false);
        finishWrite();
    });

    it("counts them as fresh once the write has its answer", async () => {
        ownCache(1);
        await loadShared("k", async () => "data").promise;
        startWrite();
        finishWrite();

        vi.resetModules();
        const reloaded = await import("./apiCache.js");
        expect(reloaded.wasWriteCutOff()).toBe(false);
        expect(reloaded.isFresh("k")).toBe(true);
    });

    // T-JM-166: nobody opening the tab later finds them there.
    describe("the tab's own copy", () => {
        const kept = () =>
            Object.keys(JSON.parse(sessionStorage.getItem("compugrade-api-cache"))?.entries ?? {});
        beforeEach(() => vi.useFakeTimers());
        afterEach(() => vi.useRealTimers());

        it("is deleted after 30 seconds, each answer in its time", async () => {
            ownCache(1);
            await loadShared("one", async () => 1).promise;
            await vi.advanceTimersByTimeAsync(20_000);
            await loadShared("two", async () => 2).promise;
            expect(kept()).toEqual(["one", "two"]);
            await vi.advanceTimersByTimeAsync(10_000);
            expect(kept()).toEqual(["two"]);
            await vi.advanceTimersByTimeAsync(20_000);
            expect(sessionStorage.getItem("compugrade-api-cache")).toBeNull();
            // The open screens still have theirs, to show while a newer one loads.
            expect(peekCached("one")).toBe(1);
        });

        it("loses what a write changed at once", async () => {
            ownCache(1);
            await loadShared('["profile"]', async () => 1).promise;
            await loadShared('["rules"]', async () => 2).promise;
            clearCache([["profile"]]);
            expect(kept()).toEqual(['["rules"]']);
        });

        it("isn't used, and goes, when the tab opens again later", async () => {
            ownCache(1);
            await loadShared("k", async () => "data").promise;
            vi.clearAllTimers();
            vi.setSystemTime(Date.now() + 30_000);

            vi.resetModules();
            const reopened = await import("./apiCache.js");
            expect(reopened.peekCached("k")).toBeUndefined();
            expect(sessionStorage.getItem("compugrade-api-cache")).toBeNull();
        });
    });

    it("keeps nothing in the tab after signing out", async () => {
        ownCache(1);
        await loadShared("k", async () => "data").promise;
        forgetCache();
        expect(sessionStorage.getItem("compugrade-api-cache")).toBeNull();
    });
});
