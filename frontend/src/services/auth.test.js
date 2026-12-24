// @vitest-environment jsdom
// Who is signed in, through the API (spec/api.md §5.1).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/services/api";
import { NETWORK_ERROR, TEST_STUDENT, fakeApi } from "@/test/api";
import { getSession, loadSession, register, removeOldStorage, signIn, signOut } from "./auth.js";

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

    it("counts the user as signed out even if the answer is lost", async () => {
        fakeApi({ "POST /logout": () => NETWORK_ERROR });
        await signOut();
        expect(getSession().status).toBe("signedOut");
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
