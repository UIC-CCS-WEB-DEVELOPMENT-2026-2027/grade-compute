// @vitest-environment jsdom
// The reads shared between open screens (spec/api.md §3's 60 a minute).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, forgetCache, isFresh, loadShared, ownCache, peekCached } from "./apiCache.js";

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

    it("keeps nothing in the tab after signing out", async () => {
        ownCache(1);
        await loadShared("k", async () => "data").promise;
        forgetCache();
        expect(sessionStorage.getItem("compugrade-api-cache")).toBeNull();
    });
});
