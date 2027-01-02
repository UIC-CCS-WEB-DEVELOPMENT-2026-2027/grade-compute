// Helpers for component tests (files that start with "@vitest-environment jsdom").
// Each test starts with the fake API (test/api.js) and the seed student
// signed in through it, and the few browser features jsdom does not have are
// stubbed.
import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { forgetCache } from "@/services/apiCache";
import { loadSession } from "@/services/auth";
import { fakeApi } from "./api.js";

// How long findBy… and waitFor wait. Their own 1 second is too short for a page that
// loads on demand while the computer is busy; a test that passes doesn't wait longer.
configure({ asyncUtilTimeout: 4_000 });

// Call once at the top of a component test file.
export function setupBrowserTests() {
    beforeEach(async () => {
        localStorage.clear();
        forgetCache();
        fakeApi();
        await loadSession({ force: true });
        window.matchMedia = (query) => ({
            matches: false,
            media: query,
            addEventListener() {},
            removeEventListener() {},
            addListener() {},
            removeListener() {},
        });
        globalThis.ResizeObserver = class {
            observe() {}
            unobserve() {}
            disconnect() {}
        };
        Element.prototype.scrollIntoView = vi.fn();
        HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
        HTMLMediaElement.prototype.pause = vi.fn();
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });
}
