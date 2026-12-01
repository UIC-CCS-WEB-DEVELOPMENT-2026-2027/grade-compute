// @vitest-environment jsdom
// The reading preferences (F21): this browser's copy applied before the first
// screen, the account's value after each sign-in, and what signing out and
// Delete my account do to the copy.
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
    DISPLAY_STORAGE_KEY,
    clearDisplayPreferences,
    setDisplayPreferences,
    startDisplayPreferences,
    useDisplayPreferences,
} from "@/features/settings/hooks/useDisplayPreferences";
import { loadSession, signOut } from "@/services/auth";
import { TEST_PROFILE, TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";

setupBrowserTests();

const root = document.documentElement;
let stop = () => {};

afterEach(() => {
    stop();
    clearDisplayPreferences();
});

function keepCopy(preferences) {
    localStorage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify(preferences));
}

function serveProfile(displayPreferences, routes = {}) {
    return fakeApi({
        "GET /profile": () => ({ data: { ...TEST_PROFILE, displayPreferences } }),
        ...routes,
    });
}

describe("before anything is read", () => {
    it("applies this browser's copy, signed out too", async () => {
        await signOut();
        keepCopy({ reading: "easier" });
        stop = startDisplayPreferences();
        expect(root.dataset.reading).toBe("easier");
    });

    it("ignores an option or value that doesn't exist", async () => {
        await signOut();
        keepCopy({ reading: "huge", theme: "dark" });
        stop = startDisplayPreferences();
        expect(root.hasAttribute("data-reading")).toBe(false);
    });

    it("leaves every screen as it is with no copy", async () => {
        await signOut();
        stop = startDisplayPreferences();
        expect(root.hasAttribute("data-reading")).toBe(false);
    });
});

describe("the account's choice", () => {
    it("replaces the copy once the account loads", async () => {
        const server = serveProfile({ reading: "easier" });
        stop = startDisplayPreferences();
        await waitFor(() => expect(root.dataset.reading).toBe("easier"));
        expect(JSON.parse(localStorage.getItem(DISPLAY_STORAGE_KEY))).toEqual({
            reading: "easier",
        });
        expect(server.callsTo("GET", "/profile")).toHaveLength(1);
    });

    it("reuses a fresh answer instead of asking again, as a reload does", async () => {
        const server = serveProfile({ reading: "easier" });
        stop = startDisplayPreferences();
        await waitFor(() => expect(root.dataset.reading).toBe("easier"));
        stop();
        stop = startDisplayPreferences();
        await waitFor(() => expect(root.dataset.reading).toBe("easier"));
        expect(server.callsTo("GET", "/profile")).toHaveLength(1);
    });

    it("turns it off when the account has it off", async () => {
        keepCopy({ reading: "easier" });
        serveProfile({});
        stop = startDisplayPreferences();
        expect(root.dataset.reading).toBe("easier");
        await waitFor(() => expect(root.hasAttribute("data-reading")).toBe(false));
        expect(localStorage.getItem(DISPLAY_STORAGE_KEY)).toBeNull();
    });

    it("keeps the copy when signing out", async () => {
        serveProfile({ reading: "easier" });
        stop = startDisplayPreferences();
        await waitFor(() => expect(root.dataset.reading).toBe("easier"));
        await signOut();
        expect(root.dataset.reading).toBe("easier");
        expect(localStorage.getItem(DISPLAY_STORAGE_KEY)).not.toBeNull();
    });

    it("is replaced by another account's choice when it signs in", async () => {
        serveProfile({ reading: "easier" });
        stop = startDisplayPreferences();
        await waitFor(() => expect(root.dataset.reading).toBe("easier"));
        await signOut();

        serveProfile({}, { "GET /user": () => ({ data: { ...TEST_STUDENT, id: 2 } }) });
        await loadSession({ force: true });
        await waitFor(() => expect(root.hasAttribute("data-reading")).toBe(false));
        expect(localStorage.getItem(DISPLAY_STORAGE_KEY)).toBeNull();
    });

    it("keeps the copy when the profile can't be read", async () => {
        keepCopy({ reading: "easier" });
        const server = fakeApi({ "GET /profile": () => ({ status: 500, data: {} }) });
        stop = startDisplayPreferences();
        await waitFor(() => expect(server.callsTo("GET", "/profile")).toHaveLength(1));
        expect(root.dataset.reading).toBe("easier");
    });
});

describe("changing it", () => {
    it("re-renders the screens that read it", () => {
        const { result } = renderHook(() => useDisplayPreferences());
        expect(result.current).toEqual({});
        act(() => setDisplayPreferences({ reading: "easier" }));
        expect(result.current).toEqual({ reading: "easier" });
        expect(root.dataset.reading).toBe("easier");
    });

    it("clears the copy and the page for Delete my account", () => {
        setDisplayPreferences({ reading: "easier" });
        clearDisplayPreferences();
        expect(localStorage.getItem(DISPLAY_STORAGE_KEY)).toBeNull();
        expect(root.hasAttribute("data-reading")).toBe(false);
    });
});
