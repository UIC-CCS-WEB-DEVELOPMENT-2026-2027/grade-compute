// @vitest-environment jsdom
// Simple view's setting (F29): only a student's screens follow it, and
// <html> has data-view exactly while they do.
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
    DISPLAY_STORAGE_KEY,
    clearDisplayPreferences,
    setDisplayPreferences,
    startDisplayPreferences,
} from "@/hooks/useDisplayPreferences";
import { loadSession, signOut } from "@/services/auth";
import { TEST_PROFILE, TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { useSimpleView } from "./useSimpleView";
import { useTeacherWord } from "./useTeacherWord";

setupBrowserTests();

const root = document.documentElement;
let stop = () => {};

afterEach(() => {
    stop();
    clearDisplayPreferences();
});

function keepCopy() {
    localStorage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify({ view: "simple" }));
}

// Signs in an account whose saved choices are displayPreferences.
function serve(user, displayPreferences, routes = {}) {
    return fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, ...user } }),
        "GET /profile": () => ({ data: { ...TEST_PROFILE, displayPreferences } }),
        ...routes,
    });
}

describe("useSimpleView", () => {
    it("is on for a student who chose it, and changes at once", () => {
        stop = startDisplayPreferences();
        const { result } = renderHook(() => [useSimpleView(), useTeacherWord()]);
        expect(result.current).toEqual([false, "professor"]);
        expect(root.hasAttribute("data-view")).toBe(false);

        act(() => setDisplayPreferences({ view: "simple", reading: "easier" }));
        expect(result.current).toEqual([true, "teacher"]);
        expect(root.dataset.view).toBe("simple");
        expect(root.dataset.reading).toBe("easier");

        act(() => setDisplayPreferences({ reading: "easier" }));
        expect(result.current).toEqual([false, "professor"]);
        expect(root.hasAttribute("data-view")).toBe(false);
        expect(root.dataset.reading).toBe("easier");
    });

    it.each(["professor", "parent"])(
        "stays off for a %s on a browser where a student used it",
        async (role) => {
            keepCopy();
            serve({ id: 9, role }, { view: "simple" });
            await loadSession({ force: true });
            stop = startDisplayPreferences();
            const { result } = renderHook(() => useSimpleView());
            expect(result.current).toBe(false);
            expect(root.hasAttribute("data-view")).toBe(false);
            await waitFor(() =>
                expect(localStorage.getItem(DISPLAY_STORAGE_KEY)).toContain("view"),
            );
            expect(root.hasAttribute("data-view")).toBe(false);
        },
    );

    it("goes off when the student signs out, and the copy stays", async () => {
        keepCopy();
        serve({}, { view: "simple" });
        stop = startDisplayPreferences();
        const { result } = renderHook(() => useSimpleView());
        expect(result.current).toBe(true);
        await act(() => signOut());
        expect(result.current).toBe(false);
        expect(root.hasAttribute("data-view")).toBe(false);
        expect(localStorage.getItem(DISPLAY_STORAGE_KEY)).not.toBeNull();
    });

    it("follows the copy while the session loads, so a student sees no change", async () => {
        keepCopy();
        let answer;
        serve(
            {},
            { view: "simple" },
            { "GET /user": () => new Promise((resolve) => (answer = resolve)) },
        );
        const asked = loadSession({ force: true });
        stop = startDisplayPreferences();
        const { result } = renderHook(() => useSimpleView());
        expect(result.current).toBe(true);
        expect(root.dataset.view).toBe("simple");
        await waitFor(() => expect(answer).toBeTypeOf("function"));
        await act(async () => {
            answer({ data: { ...TEST_STUDENT, id: 9, role: "professor" } });
            await asked;
        });
        expect(result.current).toBe(false);
        expect(root.hasAttribute("data-view")).toBe(false);
    });

    it("starts in Standard on a new browser until the profile arrives", async () => {
        serve({}, { view: "simple" });
        await loadSession({ force: true });
        stop = startDisplayPreferences();
        const { result } = renderHook(() => useSimpleView());
        expect(result.current).toBe(false);
        await waitFor(() => expect(result.current).toBe(true));
        expect(root.dataset.view).toBe("simple");
    });
});
