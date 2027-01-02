// @vitest-environment jsdom
// What an account sees until someone has agreed to the Privacy Notice for it (F31,
// T-JM-128), on every address of its own.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { NETWORK_ERROR, TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";

setupBrowserTests();

// The guard loads it when it's needed, which can take a moment the first time.
beforeAll(() => import("./ConsentFirst"));

const GIVEN = { ...TEST_STUDENT, consent: "given", isMinor: false };
const NEEDED = { ...TEST_STUDENT, consent: "needed", isMinor: null };
const WAITING = {
    ...TEST_STUDENT,
    consent: "waiting",
    isMinor: true,
    parentEmail: "rosa@example.com",
    consentUntil: "2026-11-25T02:00:00.000000Z",
};
const REFUSED = {
    ...TEST_STUDENT,
    consent: "refused",
    isMinor: true,
    deletedOn: "2026-12-11T02:00:00.000000Z",
};
const PARENT_EMAIL = "Your parent's or guardian's email";

// saved: the user the API answers a consent with, and returns from then on.
async function openApp(user, { saved = GIVEN, routes = {} } = {}) {
    let current = user;
    const server = fakeApi({
        "GET /user": () => ({ data: current }),
        "POST /user/consent": () => {
            current = saved;
            return { data: saved };
        },
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={["/student/dashboard"]}>
            <Routes>
                <Route path="/" element={<p>Log In page</p>} />
                <Route
                    path="*"
                    element={
                        <RequireRole roles={["student", "professor", "parent"]}>
                            <p>The app</p>
                        </RequireRole>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
    return { server, answerWith: (next) => (current = next) };
}

const click = (name, scope = screen) =>
    act(async () => {
        fireEvent.click(scope.getByRole("button", { name }));
    });
const title = (name) => screen.findByRole("heading", { level: 1, name });
const typeInto = (label, value) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
const sent = (server) => server.callsTo("POST", "/user/consent").map(({ body }) => body);

describe("an account made before the notice", () => {
    it("asks once, then opens", async () => {
        const { server } = await openApp(NEEDED);
        await title("Before you continue");
        expect(screen.queryByText("The app")).toBeNull();
        expect(screen.getByRole("list", { name: "In short" })).toBeTruthy();

        await click("Continue");
        expect(screen.getByText("Choose one.")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByRole("radio", { name: "18 or older" }));
        expect(sent(server)).toHaveLength(0);

        fireEvent.click(screen.getByRole("radio", { name: "18 or older" }));
        fireEvent.click(screen.getByRole("checkbox", { name: /Privacy Notice/ }));
        await click("Continue");
        expect(screen.getByText("The app")).toBeTruthy();
        expect(sent(server)).toEqual([{ isMinor: false, privacyAccepted: true }]);
    });

    it("asks a professor or a parent only for the box", async () => {
        const { server } = await openApp({ ...TEST_STUDENT, role: "parent", consent: "needed" });
        await title("Before you continue");
        expect(screen.queryByText("How old are you?")).toBeNull();
        fireEvent.click(screen.getByRole("checkbox", { name: /Privacy Notice/ }));
        await click("Continue");
        expect(sent(server)).toEqual([{ privacyAccepted: true }]);
    });

    it("asks a parent or guardian for a student under 18, then waits", async () => {
        const { server } = await openApp(NEEDED, { saved: WAITING });
        await title("Before you continue");
        fireEvent.click(screen.getByRole("radio", { name: "Under 18" }));
        typeInto(PARENT_EMAIL, "ysa@student.edu");
        await click("Send the link");
        expect(
            screen.getByText("Use your parent's or guardian's own email, not yours."),
        ).toBeTruthy();

        typeInto(PARENT_EMAIL, "rosa@example.com");
        await click("Send the link");
        expect(document.activeElement).toBe(await title("Waiting for your parent or guardian"));
        expect(sent(server)).toEqual([{ isMinor: true, parentEmail: "rosa@example.com" }]);
    });

    it("shows the API's message, under the field or above the button", async () => {
        const message = "We can't send more emails today. Try again tomorrow.";
        const answers = [
            { status: 503, data: { message } },
            {
                status: 422,
                data: { message: "Invalid.", errors: { parentEmail: ["Enter a valid one."] } },
            },
        ];
        await openApp(NEEDED, { routes: { "POST /user/consent": () => answers.shift() } });
        await title("Before you continue");
        fireEvent.click(screen.getByRole("radio", { name: "Under 18" }));
        typeInto(PARENT_EMAIL, "rosa@example.com");
        await click("Send the link");
        expect(screen.getByText(message)).toBeTruthy();
        await click("Send the link");
        expect(screen.queryByText(message)).toBeNull();
        expect(document.activeElement).toBe(screen.getByLabelText(PARENT_EMAIL));
        expect(screen.getByText("Enter a valid one.")).toBeTruthy();
    });

    it("opens when another tab has answered by now", async () => {
        const { answerWith } = await openApp(NEEDED, {
            routes: {
                "POST /user/consent": () => ({
                    status: 409,
                    data: { message: "You can use CompUGrade already." },
                }),
            },
        });
        await title("Before you continue");
        answerWith(GIVEN);
        fireEvent.click(screen.getByRole("radio", { name: "18 or older" }));
        fireEvent.click(screen.getByRole("checkbox", { name: /Privacy Notice/ }));
        await click("Continue");
        expect(await screen.findByText("The app")).toBeTruthy();
    });
});

describe("while a parent or guardian is asked", () => {
    it("says where the link went and until when it works", async () => {
        await openApp(WAITING);
        await title("Waiting for your parent or guardian");
        expect(screen.getByText("rosa@example.com")).toBeTruthy();
        expect(screen.getByText(/works until Nov 25, 2026/)).toBeTruthy();
    });

    it("sends another link to the same email", async () => {
        const { server } = await openApp(WAITING, { saved: WAITING });
        await title("Waiting for your parent or guardian");
        await click("Send again");
        expect(sent(server)).toEqual([{ isMinor: true, parentEmail: "rosa@example.com" }]);
        expect(
            screen.getByText("We sent a new link. The old one doesn't work any more."),
        ).toBeTruthy();
    });

    it("sends it to another email instead", async () => {
        const other = { ...WAITING, parentEmail: "ben@example.com" };
        const { server } = await openApp(WAITING, { saved: other });
        await title("Waiting for your parent or guardian");
        await click("Use another email");
        expect(document.activeElement).toBe(screen.getByLabelText(PARENT_EMAIL));
        await click("Send the link");
        expect(screen.getByText("Email is required.")).toBeTruthy();

        typeInto(PARENT_EMAIL, "ben@example.com");
        await click("Send the link");
        expect(sent(server)).toEqual([{ isMinor: true, parentEmail: "ben@example.com" }]);
        expect(await screen.findByText("ben@example.com")).toBeTruthy();
        expect(screen.queryByLabelText(PARENT_EMAIL)).toBeNull();
    });

    it("says when the account is deleted, if it is", async () => {
        await openApp({ ...WAITING, deletedOn: "2026-12-01T02:00:00.000000Z" });
        await title("Waiting for your parent or guardian");
        expect(
            screen.getByText(
                "This account is deleted on Dec 1, 2026, unless your parent or guardian agrees.",
            ),
        ).toBeTruthy();
    });

    it("says nothing of that for an account that stays", async () => {
        await openApp(WAITING);
        await title("Waiting for your parent or guardian");
        expect(screen.queryByText(/is deleted on/)).toBeNull();
    });

    it("says that the link has ended", async () => {
        await openApp({ ...WAITING, consentUntil: "2026-11-01T02:00:00.000000Z" });
        await title("Waiting for your parent or guardian");
        expect(screen.getByText(/stopped working on Nov 1, 2026/)).toBeTruthy();
        expect(screen.queryByText(/works until/)).toBeNull();
    });

    it("says why no link was sent", async () => {
        await openApp(WAITING, { routes: { "POST /user/consent": () => NETWORK_ERROR } });
        await title("Waiting for your parent or guardian");
        await click("Send again");
        expect(screen.getByText(/CompUGrade can't be reached/)).toBeTruthy();
    });

    describe("and the answer comes", () => {
        afterEach(() => vi.useRealTimers());

        it("opens by itself", async () => {
            const { answerWith } = await openApp(WAITING);
            await title("Waiting for your parent or guardian");
            answerWith(GIVEN);
            expect(screen.queryByText("The app")).toBeNull();
            // Back on this tab, for example from the parent's email.
            fireEvent.focus(window);
            expect(await screen.findByText("The app")).toBeTruthy();
        });

        it("opens without a touch, within half a minute", async () => {
            vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
            const { answerWith, server } = await openApp(WAITING);
            await title("Waiting for your parent or guardian");
            answerWith(GIVEN);
            const asked = server.callsTo("GET", "/user").length;
            await act(() => vi.advanceTimersByTimeAsync(30_000));
            expect(server.callsTo("GET", "/user")).toHaveLength(asked + 1);
            expect(await screen.findByText("The app")).toBeTruthy();
            await act(() => vi.advanceTimersByTimeAsync(60_000));
            expect(server.callsTo("GET", "/user")).toHaveLength(asked + 1);
        });
    });
});

describe("after a refusal", () => {
    it("says when the account is deleted, and asks again", async () => {
        const { server } = await openApp(REFUSED, { saved: WAITING });
        await title("Your parent or guardian didn't agree");
        expect(screen.getByText(/Dec 11, 2026/)).toBeTruthy();
        typeInto(PARENT_EMAIL, "rosa@example.com");
        await click("Ask again");
        expect(sent(server)).toEqual([{ isMinor: true, parentEmail: "rosa@example.com" }]);
        await title("Waiting for your parent or guardian");
    });
});

describe("what every such account can still do", () => {
    it("is to download its data, delete it and log out", async () => {
        const { server } = await openApp(WAITING, {
            routes: { "DELETE /user": () => ({ status: 204 }) },
        });
        await title("Waiting for your parent or guardian");
        const account = screen.getByRole("region", { name: "Your account" });
        expect(within(account).getByRole("button", { name: "Download" })).toBeTruthy();
        expect(within(account).queryByText("Download your grades")).toBeNull();
        expect(within(account).getByRole("button", { name: "Log Out" })).toBeTruthy();

        await click("Delete", within(account));
        typeInto("Type your password to delete your account", "password123");
        await click("Delete my account", within(account));
        expect(server.callsTo("DELETE", "/user")[0].body).toEqual({ password: "password123" });
        expect(await screen.findByText("Log In page")).toBeTruthy();
    });

    it("isn't deleting it for a professor, as in Settings", async () => {
        await openApp({ ...TEST_STUDENT, role: "professor", consent: "needed" });
        await title("Before you continue");
        expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
        expect(screen.getByRole("button", { name: "Download" })).toBeTruthy();
    });
});
