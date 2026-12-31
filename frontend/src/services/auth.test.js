// @vitest-environment jsdom
// Who is signed in, through the API (spec/api.md §5.1).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getKeptLinkCode, keepLinkCode } from "@/lib/dom/keptLinkCode";
import { api } from "@/services/api";
import { NETWORK_ERROR, TEST_STUDENT, fakeApi } from "@/test/api";
import { loadShared, peekCached } from "./apiCache.js";
import { ACCOUNT_CHANGED } from "./apiErrors.js";
import {
    dismissRefusal,
    getSession,
    loadSession,
    register,
    removeOldStorage,
    signIn,
    signOut,
} from "./auth.js";

const shownAccount = (call) => call.config.headers.get("X-Account-Id") ?? undefined;

beforeEach(async () => {
    fakeApi();
    await loadSession({ force: true });
});

describe("loadSession", () => {
    it("asks the API who is signed in", async () => {
        expect(getSession()).toMatchObject({ status: "signedIn", user: TEST_STUDENT });
    });

    it("counts a 401 as nobody signed in", async () => {
        fakeApi({ "GET /user": () => ({ status: 401, data: { message: "Unauthenticated." } }) });
        await loadSession({ force: true });
        expect(getSession()).toMatchObject({ status: "signedOut", user: null });
    });

    it("keeps the error when the API can't be asked", async () => {
        fakeApi({ "GET /user": () => NETWORK_ERROR });
        await loadSession({ force: true });
        expect(getSession().status).toBe("error");
        expect(getSession().error.code).toBe("ERR_NETWORK");
    });

    it("asks once unless forced", async () => {
        const server = fakeApi();
        await loadSession();
        expect(server.callsTo("GET", "/user")).toHaveLength(0);
    });
});

describe("signing in and out", () => {
    it("forgets the code of a student's link, for the next person on this computer", async () => {
        keepLinkCode("K7M2QX9P");
        await signOut();
        expect(getKeptLinkCode()).toBe("");
    });

    it("signs in with the email and password", async () => {
        const server = fakeApi({ "POST /login": () => ({ data: TEST_STUDENT }) });
        await signOut();
        await expect(signIn({ email: "ysa@student.edu", password: "pw" })).resolves.toEqual(
            TEST_STUDENT,
        );
        expect(server.callsTo("POST", "/login")[0].body).toEqual({
            email: "ysa@student.edu",
            password: "pw",
        });
        expect(getSession().status).toBe("signedIn");
    });

    it("registers with the API's field names", async () => {
        const server = fakeApi({
            "POST /register": () => ({ status: 201, data: { data: TEST_STUDENT } }),
        });
        await register({
            name: "Ysa Ang",
            email: "ysa@student.edu",
            password: "Secret#123",
            passwordConfirmation: "Secret#123",
            role: "student",
        });
        expect(server.callsTo("POST", "/register")[0].body).toEqual({
            name: "Ysa Ang",
            email: "ysa@student.edu",
            password: "Secret#123",
            passwordConfirmation: "Secret#123",
            role: "student",
        });
    });

    it("registers with a display choice, when there is one", async () => {
        const server = fakeApi({
            "POST /register": () => ({ status: 201, data: { data: TEST_STUDENT } }),
        });
        await register({ role: "student", displayPreferences: { view: "simple" } });
        expect(server.callsTo("POST", "/register")[0].body).toEqual({
            role: "student",
            displayPreferences: { view: "simple" },
        });
    });

    it("forgets the account's data while logging out, then resolves to true", async () => {
        let answer;
        fakeApi({ "POST /logout": () => new Promise((done) => (answer = done)) });
        await loadShared("k", async () => "data").promise;
        const done = signOut();
        expect(getSession()).toMatchObject({ status: "signingOut", user: null });
        expect(peekCached("k")).toBeUndefined();
        await vi.waitFor(() => expect(answer).toBeTypeOf("function"));
        answer({ status: 204 });
        await expect(done).resolves.toBe(true);
        expect(getSession().status).toBe("signedOut");
    });

    it.each([
        ["no answer comes", NETWORK_ERROR],
        ["the API fails", { status: 500, data: {} }],
        ["the limit is reached", { status: 429, data: {} }],
    ])("says logging out failed when %s, and works on the next try", async (_, failure) => {
        fakeApi({ "POST /logout": () => failure });
        await expect(signOut()).resolves.toBe(false);
        expect(getSession()).toMatchObject({ status: "signOutFailed", user: null });
        const server = fakeApi();
        await expect(signOut()).resolves.toBe(true);
        expect(getSession().status).toBe("signedOut");
        // Still for the account it was about.
        expect(shownAccount(server.callsTo("POST", "/logout")[0])).toBe("1");
    });

    it("counts a 401 as logged out, since nobody is signed in", async () => {
        fakeApi({ "POST /logout": () => ({ status: 401, data: {} }) });
        await expect(signOut()).resolves.toBe(true);
        expect(getSession().status).toBe("signedOut");
    });

    it("tries once more with a new CSRF token after a 419", async () => {
        const answers = [{ status: 419, data: {} }, { status: 204 }];
        const server = fakeApi({ "POST /logout": () => answers.shift() });
        await expect(signOut()).resolves.toBe(true);
        expect(server.callsTo("POST", "/logout")).toHaveLength(2);
    });

    it("shows the other account when another one is signed in by now", async () => {
        const other = { ...TEST_STUDENT, id: 99 };
        fakeApi({
            "POST /logout": () => ({ status: 409, data: { message: ACCOUNT_CHANGED } }),
            "GET /user": () => ({ data: other }),
        });
        await expect(signOut()).resolves.toBe(false);
        await vi.waitFor(() =>
            expect(getSession()).toMatchObject({
                status: "signedIn",
                user: other,
                wasRefused: true,
            }),
        );
    });
});

describe("an answer that arrives late", () => {
    it("about who is signed in never replaces a newer sign-in", async () => {
        let answer;
        const newer = { ...TEST_STUDENT, id: 2, name: "Ben Cruz" };
        fakeApi({
            // Answers even though the check was cancelled meanwhile.
            "GET /user": () => new Promise((done) => (answer = done)),
            "POST /login": () => ({ data: newer }),
        });
        loadSession({ force: true });
        await vi.waitFor(() => expect(answer).toBeTypeOf("function"));
        await signIn({ email: "ben@student.edu", password: "pw" });
        answer({ data: TEST_STUDENT });
        await new Promise((done) => setTimeout(done, 5));
        expect(getSession()).toMatchObject({ status: "signedIn", user: newer });
    });

    it("saying the old session ended doesn't end the new one", async () => {
        let answer;
        fakeApi({
            "GET /enrolments": () => new Promise((done) => (answer = done)),
            "POST /login": () => ({ data: TEST_STUDENT }),
        });
        const old = api.get("/enrolments").catch((error) => error.response.status);
        await vi.waitFor(() => expect(answer).toBeTypeOf("function"));
        await signOut();
        await signIn({ email: "ysa@student.edu", password: "pw" });
        answer({ status: 401, data: {} });
        await expect(old).resolves.toBe(401);
        expect(getSession().status).toBe("signedIn");
    });
});

// The API answers 409 when the tab names another account than the one signed in.
describe("a tab that shows another account", () => {
    const other = { ...TEST_STUDENT, id: 99, name: "Ben Cruz" };
    const refusal = () => ({ status: 409, data: { message: ACCOUNT_CHANGED } });

    it("names its account with every request, and none once signed out", async () => {
        const server = fakeApi({ "GET /rules": () => ({ data: [] }) });
        await api.get("/rules");
        await signOut();
        await api.get("/rules");
        expect(server.callsTo("GET", "/rules").map(shownAccount)).toEqual(["1", undefined]);
    });

    it("shows the signed-in one after a refused save, and says so once", async () => {
        fakeApi({ "PATCH /profile": refusal, "GET /user": () => ({ data: other }) });
        await expect(api.patch("/profile", {})).rejects.toThrow();
        await vi.waitFor(() =>
            expect(getSession()).toMatchObject({ user: other, wasRefused: true }),
        );
        dismissRefusal();
        expect(getSession()).toMatchObject({ user: other, wasRefused: false });
    });

    it("says so too when the refusal comes after the other account shows", async () => {
        let answer;
        fakeApi({
            "GET /user": () => ({ data: other }),
            "GET /rules": refusal,
            "PATCH /profile": () => new Promise((done) => (answer = () => done(refusal()))),
        });
        const save = api.patch("/profile", {});
        await vi.waitFor(() => expect(answer).toBeTruthy());
        await expect(api.get("/rules")).rejects.toThrow();
        await vi.waitFor(() =>
            expect(getSession()).toMatchObject({ user: other, wasRefused: false }),
        );

        answer();
        await expect(save).rejects.toThrow();
        expect(getSession()).toMatchObject({ user: other, wasRefused: true });
    });

    it("says nothing after a refused read", async () => {
        fakeApi({ "GET /rules": refusal, "GET /user": () => ({ data: other }) });
        await expect(api.get("/rules")).rejects.toThrow();
        await vi.waitFor(() =>
            expect(getSession()).toMatchObject({ user: other, wasRefused: false }),
        );
    });

    it("asks once who is signed in when several requests are refused", async () => {
        const server = fakeApi({
            "GET /rules": refusal,
            "GET /enrolments": refusal,
            "GET /user": () => ({ data: other }),
        });
        await Promise.allSettled([api.get("/rules"), api.get("/enrolments")]);
        await vi.waitFor(() => expect(getSession().user).toEqual(other));
        expect(server.callsTo("GET", "/user")).toHaveLength(1);
    });

    it("keeps its account after any other 409", async () => {
        const server = fakeApi({
            "PATCH /profile": () => ({ status: 409, data: { message: "This was changed." } }),
        });
        await expect(api.patch("/profile", {})).rejects.toThrow();
        expect(server.callsTo("GET", "/user")).toHaveLength(0);
        expect(getSession().user).toEqual(TEST_STUDENT);
    });
});

describe("an expired session", () => {
    it("signs the user out on another request's 401", async () => {
        fakeApi({ "GET /enrolments": () => ({ status: 401, data: {} }) });
        await expect(api.get("/enrolments")).rejects.toThrow();
        expect(getSession().status).toBe("signedOut");
    });
});

describe("removeOldStorage", () => {
    it("deletes the browser database's old keys and keeps the display choices", () => {
        localStorage.setItem("compugrade_db", "{}");
        localStorage.setItem("activeUserId", "U1");
        localStorage.setItem("compugrade-account", "{}");
        localStorage.setItem("compugrade-sidebar-minimized", "1");
        removeOldStorage();
        expect(localStorage.getItem("compugrade_db")).toBeNull();
        expect(localStorage.getItem("activeUserId")).toBeNull();
        expect(localStorage.getItem("compugrade-account")).toBeNull();
        expect(localStorage.getItem("compugrade-sidebar-minimized")).toBe("1");
    });
});

// The tabs of a browser share the sign-in cookie, so a tab still showing one
// account would save into the other's.
describe("another tab", () => {
    let otherTab;
    beforeEach(() => (otherTab = new BroadcastChannel("compugrade-account")));
    afterEach(() => otherTab.close());

    it("that signs in with another account changes this one too", async () => {
        const other = { ...TEST_STUDENT, id: 99, name: "Ben Cruz" };
        fakeApi({ "GET /user": () => ({ data: other }) });
        otherTab.postMessage({ userId: 99 });
        await vi.waitFor(() =>
            expect(getSession()).toMatchObject({ status: "signedIn", user: other }),
        );
    });

    it("that signs in changes nothing here while nobody is signed in", async () => {
        const server = fakeApi({ "POST /logout": () => ({ status: 204 }) });
        await signOut();
        otherTab.postMessage({ userId: 99 });
        await new Promise((done) => setTimeout(done, 50));
        expect(server.callsTo("GET", "/user")).toHaveLength(0);
    });

    it("with the same account changes nothing", async () => {
        const server = fakeApi();
        otherTab.postMessage({ userId: TEST_STUDENT.id });
        await new Promise((done) => setTimeout(done, 50));
        expect(server.callsTo("GET", "/user")).toHaveLength(0);
    });

    it("hears about signing in here", async () => {
        const heard = [];
        otherTab.onmessage = ({ data }) => heard.push(data.userId);
        fakeApi({ "POST /login": () => ({ data: TEST_STUDENT }) });
        await signIn({ email: "ysa@student.edu", password: "pw" });
        await vi.waitFor(() => expect(heard).toEqual([TEST_STUDENT.id]));
    });
});
