// @vitest-environment jsdom
// Logging out on screen (T-JM-166, F13): the account's page goes at once, a log
// out that failed says so with Try again, and a refused save is explained.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { api } from "@/services/api";
import { ACCOUNT_CHANGED } from "@/services/apiErrors";
import { signOut } from "@/services/auth";
import { NETWORK_ERROR, TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { SignOutGate } from "./SignOutGate";

setupBrowserTests();

function Page() {
    return <p>Grades at {useLocation().pathname}</p>;
}

function renderGate() {
    render(
        <MemoryRouter initialEntries={["/student/dashboard"]}>
            <SignOutGate>
                <Page />
            </SignOutGate>
        </MemoryRouter>,
    );
}

const FAILED = "You may still be signed in on this device. Try again before you leave it.";

describe("logging out", () => {
    it("hides the page at once, and shows it no more", async () => {
        let answer;
        fakeApi({ "POST /logout": () => new Promise((done) => (answer = done)) });
        renderGate();
        let done;
        act(() => {
            done = signOut();
        });
        expect(screen.queryByText(/Grades at/)).toBeNull();
        expect(screen.getByText("Logging you out…").getAttribute("role")).toBe("status");
        await waitFor(() => expect(answer).toBeTypeOf("function"));
        await act(async () => {
            answer({ status: 204 });
            await done;
        });
        expect(screen.queryByText("Logging you out…")).toBeNull();
    });

    it("says when it failed, and Try again leads to the sign-in page", async () => {
        let isDown = true;
        const server = fakeApi({
            "POST /logout": () => (isDown ? NETWORK_ERROR : { status: 204 }),
        });
        renderGate();
        await act(() => signOut());
        expect(screen.getByRole("alert").textContent).toBe(FAILED);
        expect(screen.queryByText(/Grades at/)).toBeNull();

        const tryAgain = () => fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        await act(async () => tryAgain());
        expect(await screen.findByText(FAILED)).toBeTruthy();
        isDown = false;
        await act(async () => tryAgain());
        expect(await screen.findByText("Grades at /")).toBeTruthy();
        expect(server.callsTo("POST", "/logout")).toHaveLength(3);
    });
});

it("says that nothing was saved when another account is signed in", async () => {
    fakeApi({
        "PATCH /profile": () => ({ status: 409, data: { message: ACCOUNT_CHANGED } }),
        "GET /user": () => ({ data: { ...TEST_STUDENT, id: 99 } }),
    });
    renderGate();
    await act(() => api.patch("/profile", {}).catch(() => {}));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain(ACCOUNT_CHANGED);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "OK" })));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(screen.getByText(/Grades at/)).toBeTruthy();
});
