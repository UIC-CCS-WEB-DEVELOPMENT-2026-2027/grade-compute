// @vitest-environment jsdom
// Consent through the API (F31, T-JM-128): the account's own answer, a parent's or
// guardian's from their link, and what the tab does when consent is missing or given
// elsewhere.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/services/api";
import { getSession, loadSession, refreshUser } from "@/services/auth";
import { agreeAsParent, checkConsentLink, refuseAsParent, saveConsent } from "@/services/consent";
import { NETWORK_ERROR, TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";

setupBrowserTests();

const NEEDED = { ...TEST_STUDENT, consent: "needed" };
const GIVEN = { ...TEST_STUDENT, consent: "given" };

async function signInAs(user, routes = {}) {
    let current = user;
    const server = fakeApi({ "GET /user": () => ({ data: current }), ...routes });
    await loadSession({ force: true });
    return { server, answerWith: (next) => (current = next) };
}

describe("the account's own answer", () => {
    it("is sent, and opens the account in this tab", async () => {
        const { server } = await signInAs(NEEDED, {
            "POST /user/consent": () => ({ data: GIVEN }),
        });
        await saveConsent({ isMinor: false, privacyAccepted: true });
        expect(server.callsTo("POST", "/user/consent")[0].body).toEqual({
            isMinor: false,
            privacyAccepted: true,
        });
        expect(getSession().user.consent).toBe("given");
    });

    it("leaves nothing of the state before it", async () => {
        const waiting = { ...NEEDED, consent: "waiting", parentEmail: "rosa@example.com" };
        await signInAs(waiting, { "POST /user/consent": () => ({ data: GIVEN }) });
        await saveConsent({ isMinor: false, privacyAccepted: true });
        expect(getSession().user).toEqual(GIVEN);
    });
});

describe("a parent's or guardian's answer", () => {
    it("is sent with the link's token", async () => {
        const server = fakeApi({
            "POST /consent/check": () => ({ data: { student: "Ana Lim", agreedAt: null } }),
            "POST /consent/agree": () => ({ status: 204 }),
            "POST /consent/refuse": () => ({ status: 204 }),
        });
        await expect(checkConsentLink("abc")).resolves.toEqual({
            student: "Ana Lim",
            agreedAt: null,
        });
        const answer = { token: "abc", name: "Rosa", relationship: "Mother", accepted: true };
        await agreeAsParent(answer);
        await refuseAsParent("abc");
        expect(server.callsTo("POST", "/consent/check")[0].body).toEqual({ token: "abc" });
        expect(server.callsTo("POST", "/consent/agree")[0].body).toEqual(answer);
        expect(server.callsTo("POST", "/consent/refuse")[0].body).toEqual({ token: "abc" });
    });

    it.each([
        ["check", () => checkConsentLink("abc")],
        ["agree", () => agreeAsParent({ token: "abc" })],
        ["refuse", () => refuseAsParent("abc")],
    ])("is sent once more when only the CSRF token expired: %s", async (action, send) => {
        const answers = [{ status: 419, data: {} }, { data: {} }];
        const server = fakeApi({ [`POST /consent/${action}`]: () => answers.shift() });
        await send();
        expect(server.callsTo("POST", `/consent/${action}`)).toHaveLength(2);
    });
});

describe("refreshing the account", () => {
    beforeEach(() => vi.restoreAllMocks());

    it("shows what changed elsewhere, without a loading screen", async () => {
        const { answerWith } = await signInAs(NEEDED);
        answerWith(GIVEN);
        const refresh = refreshUser();
        expect(getSession().status).toBe("signedIn");
        await refresh;
        expect(getSession().user).toEqual(GIVEN);
    });

    it("keeps the account when the API can't be reached", async () => {
        await signInAs(NEEDED);
        fakeApi({ "GET /user": () => NETWORK_ERROR });
        await refreshUser();
        expect(getSession()).toMatchObject({ status: "signedIn", user: NEEDED });
    });

    it("signs out when the account is gone: a parent or guardian refused", async () => {
        await signInAs(NEEDED);
        fakeApi({ "GET /user": () => ({ status: 401, data: {} }) });
        await refreshUser();
        expect(getSession().status).toBe("signedOut");
    });

    it("happens once when several requests are refused for want of consent", async () => {
        const { server, answerWith } = await signInAs(GIVEN, {
            "GET /enrolments": () => ({
                status: 403,
                data: { message: "Agree to the Privacy Notice to continue." },
            }),
        });
        answerWith(NEEDED);
        await Promise.allSettled([api.get("/enrolments"), api.get("/enrolments")]);
        await vi.waitFor(() => expect(getSession().user.consent).toBe("needed"));
        // The first is loadSession's.
        expect(server.callsTo("GET", "/user")).toHaveLength(2);
    });

    it("isn't started when the screen says already that consent is missing", async () => {
        const { server } = await signInAs(NEEDED, {
            "GET /enrolments": () => ({
                status: 403,
                data: { message: "Agree to the Privacy Notice to continue." },
            }),
        });
        await expect(api.get("/enrolments")).rejects.toThrow();
        expect(server.callsTo("GET", "/user")).toHaveLength(1);
    });

    it("isn't started by any other refusal", async () => {
        const { server } = await signInAs(GIVEN, {
            "GET /enrolments": () => ({ status: 403, data: { message: "Forbidden." } }),
        });
        await expect(api.get("/enrolments")).rejects.toThrow();
        expect(server.callsTo("GET", "/user")).toHaveLength(1);
    });
});
