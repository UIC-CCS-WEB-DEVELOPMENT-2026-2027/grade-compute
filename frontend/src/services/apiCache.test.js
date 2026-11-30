// The reads shared between open screens (spec/api.md §3's 60 a minute).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache, forgetCache, isFresh, loadShared, peekCached } from "./apiCache.js";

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
});
