// @vitest-environment jsdom
// The Settings hook through the API (F14): the photo (T-26; resizePhoto is
// mocked, its own tests cover the resizing), the account form, the
// notification switches, the password change, sessions and deleting the
// account.
import { createElement } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resizePhoto } from "@/features/settings/resizePhoto";
import {
    DISPLAY_STORAGE_KEY,
    clearDisplayPreferences,
    setDisplayPreferences,
} from "@/hooks/useDisplayPreferences";
import { useGlobalSettings } from "@/features/settings/hooks/useGlobalSettings";
import { NETWORK_ERROR, TEST_PROFILE, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";

vi.mock("@/features/settings/resizePhoto", () => ({ resizePhoto: vi.fn() }));

setupBrowserTests();

const SESSIONS = [
    {
        id: "a1",
        browser: "Chrome",
        device: "Windows",
        lastActiveAt: "2026-11-11T02:00:00.000000Z",
        current: true,
    },
    {
        id: "b2",
        browser: "Safari",
        device: "iPhone",
        lastActiveAt: "2026-11-10T02:00:00.000000Z",
        current: false,
    },
];

// The profile is kept, so the read after a save returns what was saved.
function serve(routes = {}) {
    let profile = { ...TEST_PROFILE };
    return fakeApi({
        "GET /profile": () => ({ data: profile }),
        "PATCH /profile": ({ body }) => {
            profile = { ...profile, ...body };
            return { data: profile };
        },
        "GET /sessions": () => ({ data: SESSIONS }),
        "PUT /profile/photo": () => ({ data: TEST_PROFILE }),
        ...routes,
    });
}

async function renderSettings(routes) {
    const server = serve(routes);
    const rendered = renderHook(() => useGlobalSettings(), {
        wrapper: ({ children }) => createElement(MemoryRouter, null, children),
    });
    await waitFor(() => expect(rendered.result.current.loading).toBe(false));
    return { server, result: rendered.result };
}

async function choose(result, outcome, file = new File(["x"], "photo.png", { type: "image/png" })) {
    resizePhoto.mockResolvedValue(outcome);
    await act(() => result.current.handleImageSelect({ target: { files: [file] } }));
}

afterEach(() => {
    vi.clearAllMocks();
});

describe("choosing a photo", () => {
    it("keeps the resized photo, and Save photo saves it through the API", async () => {
        const { server, result } = await renderSettings();
        await choose(result, { ok: true, dataUrl: "data:image/jpeg;base64,AAAA" });
        expect(result.current.selectedImage).toBe("data:image/jpeg;base64,AAAA");

        await act(() => result.current.saveProfilePicture());

        expect(server.callsTo("PUT", "/profile/photo")[0].body).toEqual({
            photo: "data:image/jpeg;base64,AAAA",
        });
        expect(result.current.profile.profilePicture).toBe("data:image/jpeg;base64,AAAA");
        expect(result.current.statusMessage).toBe("Profile picture saved.");
    });

    it("says when the image couldn't be read", async () => {
        const { result } = await renderSettings();
        await choose(result, { ok: false, reason: "unreadable" });
        expect(result.current.statusMessage).toBe("That image couldn't be read. Try another file.");
        expect(result.current.selectedImage).toBe("");
    });

    it("refuses a photo that is still too large", async () => {
        const { result } = await renderSettings();
        await choose(result, { ok: false, reason: "too-large" });
        expect(result.current.statusMessage).toBe("This photo is too large.");
    });

    it("drops the earlier choice when a later one fails", async () => {
        const { server, result } = await renderSettings();
        await choose(result, { ok: true, dataUrl: "data:image/jpeg;base64,AAAA" });
        await choose(result, { ok: false, reason: "unreadable" });
        await act(() => result.current.saveProfilePicture());

        expect(result.current.statusMessage).toBe("Choose an image first.");
        expect(server.callsTo("PUT", "/profile/photo")).toHaveLength(0);
    });

    it("still refuses other file types before resizing", async () => {
        const { result } = await renderSettings();
        const gif = new File(["x"], "photo.gif", { type: "image/gif" });
        await choose(result, { ok: true, dataUrl: "unused" }, gif);
        expect(resizePhoto).not.toHaveBeenCalled();
        expect(result.current.statusMessage).toBe("Please choose a JPG, JPEG, or PNG image.");
    });

    it("shows the API's message when the photo can't be saved", async () => {
        const { result } = await renderSettings({
            "PUT /profile/photo": () => NETWORK_ERROR,
        });
        await choose(result, { ok: true, dataUrl: "data:image/jpeg;base64,AAAA" });
        await act(() => result.current.saveProfilePicture());
        expect(result.current.statusMessage).toBe(
            "CompUGrade can't be reached. Check your connection and try again.",
        );
    });
});

describe("the account", () => {
    it("shows the signed-in user's profile", async () => {
        const { result } = await renderSettings();
        expect(result.current.profile).toMatchObject({
            fullName: "Ysa Ang",
            email: "ysa@student.edu",
        });
    });

    it("saves only what changed, with the API's field names", async () => {
        const { server, result } = await renderSettings();
        act(() =>
            result.current.handleAccountInput({ target: { name: "program", value: "BSIT" } }),
        );
        await act(() => result.current.saveAccountChanges());

        expect(server.callsTo("PATCH", "/profile")[0].body).toEqual({ program: "BSIT" });
        expect(result.current.profile.program).toBe("BSIT");
        expect(result.current.statusMessage).toBe("Account details updated.");
    });

    it("saves a notification switch at once", async () => {
        const { server, result } = await renderSettings();
        await act(() => result.current.toggleNotification("assignments"));
        expect(server.callsTo("PATCH", "/profile")[0].body).toEqual({ gradeNotifications: false });
        expect(result.current.notifications.assignments).toBe(false);
    });
});

describe("Easier reading (F21)", () => {
    afterEach(() => clearDisplayPreferences());

    it("saves it on the account and applies it to every screen", async () => {
        const { server, result } = await renderSettings();
        expect(result.current.easierReading).toBe(false);

        await act(() => result.current.toggleEasierReading());
        expect(server.callsTo("PATCH", "/profile")[0].body).toEqual({
            displayPreferences: { reading: "easier" },
        });
        expect(result.current.easierReading).toBe(true);
        expect(document.documentElement.dataset.reading).toBe("easier");
        expect(JSON.parse(localStorage.getItem(DISPLAY_STORAGE_KEY))).toEqual({
            reading: "easier",
        });
    });

    it("turns it off with null", async () => {
        setDisplayPreferences({ reading: "easier" });
        const { server, result } = await renderSettings();

        await act(() => result.current.toggleEasierReading());
        expect(server.callsTo("PATCH", "/profile")[0].body).toEqual({
            displayPreferences: { reading: null },
        });
        expect(result.current.easierReading).toBe(false);
        expect(document.documentElement.hasAttribute("data-reading")).toBe(false);
    });

    it("stays as it was when the save fails, with the API's message", async () => {
        const { result } = await renderSettings({ "PATCH /profile": () => NETWORK_ERROR });

        await act(() => result.current.toggleEasierReading());
        expect(result.current.easierReading).toBe(false);
        expect(document.documentElement.hasAttribute("data-reading")).toBe(false);
        expect(result.current.statusMessage).not.toBe("");
    });
});

describe("Simple view (F29)", () => {
    afterEach(() => clearDisplayPreferences());

    it("saves only the view, so Easier reading keeps its value", async () => {
        setDisplayPreferences({ reading: "easier" });
        const { server, result } = await renderSettings({
            "PATCH /profile": ({ body }) => ({
                data: {
                    ...TEST_PROFILE,
                    displayPreferences: { reading: "easier", ...body.displayPreferences },
                },
            }),
        });
        expect(result.current.simpleView).toBe(false);

        await act(() => result.current.toggleSimpleView());
        expect(server.callsTo("PATCH", "/profile")[0].body).toEqual({
            displayPreferences: { view: "simple" },
        });
        expect(result.current.simpleView).toBe(true);
        expect(result.current.easierReading).toBe(true);
    });

    it("turns it off with null", async () => {
        setDisplayPreferences({ view: "simple" });
        const { server, result } = await renderSettings();
        await act(() => result.current.toggleSimpleView());
        expect(server.callsTo("PATCH", "/profile")[0].body).toEqual({
            displayPreferences: { view: null },
        });
        expect(result.current.simpleView).toBe(false);
    });

    it("stays as it was when the save fails, with the API's message", async () => {
        const { result } = await renderSettings({ "PATCH /profile": () => NETWORK_ERROR });
        await act(() => result.current.toggleSimpleView());
        expect(result.current.simpleView).toBe(false);
        expect(result.current.statusMessage).not.toBe("");
    });
});

describe("security", () => {
    function typePassword(result, current, next, confirm) {
        act(() => result.current.security.setPasswordForm({ current, next, confirm }));
    }

    it("changes the password through the API, with no verification code", async () => {
        const { server, result } = await renderSettings({
            "PUT /user/password": () => ({ status: 204 }),
        });
        act(() => result.current.security.beginPasswordFlow());
        typePassword(result, "password123", "Secret#123", "Secret#123");
        await act(() => result.current.security.continuePasswordChange({ preventDefault() {} }));

        expect(server.callsTo("PUT", "/user/password")[0].body).toEqual({
            currentPassword: "password123",
            password: "Secret#123",
            passwordConfirmation: "Secret#123",
        });
        expect(result.current.security.passwordStep).toBe("success");
    });

    it("shows the API's message for a wrong current password", async () => {
        const { result } = await renderSettings({
            "PUT /user/password": () => ({
                status: 422,
                data: {
                    message: "The current password is incorrect.",
                    errors: { currentPassword: ["The current password is incorrect."] },
                },
            }),
        });
        act(() => result.current.security.beginPasswordFlow());
        typePassword(result, "wrong", "Secret#123", "Secret#123");
        await act(() => result.current.security.continuePasswordChange({ preventDefault() {} }));
        expect(result.current.security.securityError).toBe("The current password is incorrect.");
    });

    it("lists the real sessions, the current one first named so", async () => {
        const { result } = await renderSettings();
        await waitFor(() => expect(result.current.profile.loginSessions).toHaveLength(2));
        expect(result.current.profile.loginSessions[0]).toMatchObject({
            id: "a1",
            browser: "Chrome",
            isCurrent: true,
            lastActive: "Active now",
        });
    });

    it("signs out another session, or all of them", async () => {
        const { server, result } = await renderSettings({
            "DELETE /sessions/:id": () => ({ status: 204 }),
            "DELETE /sessions": () => ({ status: 204 }),
        });
        await waitFor(() => expect(result.current.profile.loginSessions).toHaveLength(2));
        await act(() =>
            result.current.security.logoutSession(result.current.profile.loginSessions[1]),
        );
        await act(() => result.current.security.logoutAllOtherSessions());
        expect(server.callsTo("DELETE", "/sessions/b2")).toHaveLength(1);
        expect(server.callsTo("DELETE", "/sessions")).toHaveLength(1);
    });
});

describe("deleting the account", () => {
    it("needs the password", async () => {
        const { server, result } = await renderSettings();
        await act(() => result.current.confirmDeleteAccount());
        expect(result.current.deleteError).toBe("Enter your password to delete your account.");
        expect(server.callsTo("DELETE", "/user")).toHaveLength(0);
    });

    it("shows the API's message for a wrong password", async () => {
        const { result } = await renderSettings({
            "DELETE /user": () => ({
                status: 422,
                data: {
                    message: "The current password is incorrect.",
                    errors: { password: ["The current password is incorrect."] },
                },
            }),
        });
        act(() => result.current.setDeletePassword("wrong"));
        await act(() => result.current.confirmDeleteAccount());
        expect(result.current.deleteError).toBe("The current password is incorrect.");
    });

    it("deletes it through the API and signs out", async () => {
        const { server, result } = await renderSettings({
            "DELETE /user": () => ({ status: 204 }),
        });
        act(() => result.current.setDeletePassword("password123"));
        await act(() => result.current.confirmDeleteAccount());
        expect(server.callsTo("DELETE", "/user")[0].body).toEqual({ password: "password123" });
        expect(server.callsTo("POST", "/logout")).toHaveLength(1);
    });

    it("removes this browser's copy of the display preferences", async () => {
        setDisplayPreferences({ reading: "easier" });
        const { result } = await renderSettings({ "DELETE /user": () => ({ status: 204 }) });
        act(() => result.current.setDeletePassword("password123"));
        await act(() => result.current.confirmDeleteAccount());
        expect(localStorage.getItem(DISPLAY_STORAGE_KEY)).toBeNull();
        expect(document.documentElement.hasAttribute("data-reading")).toBe(false);
    });
});

describe("logging out", () => {
    it("signs out through the API once confirmed (AUDIT B1)", async () => {
        const { server, result } = await renderSettings();
        await act(() => result.current.confirmLogout());
        expect(server.callsTo("POST", "/logout")).toHaveLength(1);
    });
});
