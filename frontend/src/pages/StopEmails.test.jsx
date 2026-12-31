// @vitest-environment jsdom
// "Stop these emails" (spec/roles/parent.md §8, T-JM-196): asks once, works without
// signing in, and keeps the link's key out of the address.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { StopEmails } from "./StopEmails";

setupBrowserTests();

const STOPPED = "You won't get these emails any more. You can turn them on again in Settings.";

function Address() {
    const { pathname, hash } = useLocation();
    return <span data-testid="address">{pathname + hash}</span>;
}

function openLink({ hash = "#token=5-abc", answer = () => ({ status: 204 }) } = {}) {
    const server = fakeApi({
        "POST /parent-emails/stop": answer,
        "GET /user": () => ({ status: 401, data: {} }),
    });
    render(
        <MemoryRouter initialEntries={[`/stop-emails${hash}`]}>
            <Routes>
                <Route path="/stop-emails" element={<StopEmails />} />
            </Routes>
            <Link to="/stop-emails#token=6-def">Another link</Link>
            <Address />
        </MemoryRouter>,
    );
    return server;
}

const stops = (server) => server.callsTo("POST", "/parent-emails/stop").map(({ body }) => body);

async function click(name) {
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name }));
    });
}

describe("Stop these emails", () => {
    it("asks first, with the key out of the address", async () => {
        const server = openLink();
        expect(
            screen.getByRole("heading", { level: 1, name: "Stop the weekly emails?" }),
        ).toBeTruthy();
        expect(screen.getByTestId("address").textContent).toBe("/stop-emails");
        expect(stops(server)).toEqual([]);
    });

    it("stops them and says how to get them back", async () => {
        const server = openLink();
        await click("Stop them");
        expect(stops(server)).toEqual([{ token: "5-abc" }]);
        expect(screen.getByText(STOPPED)).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
        expect(screen.queryByRole("button", { name: "Stop them" })).toBeNull();
    });

    it("says when the link doesn't work", async () => {
        const message = "This link doesn't work. Turn the emails off in Settings.";
        openLink({
            answer: () => ({ status: 422, data: { message, errors: { token: [message] } } }),
        });
        await click("Stop them");
        expect(screen.getByRole("alert").textContent).toBe(message);
        expect(screen.queryByText(STOPPED)).toBeNull();
        // Trying the same link again can't help.
        expect(screen.queryByRole("button", { name: "Stop them" })).toBeNull();
    });

    it("can be tried again when the server can't be reached", async () => {
        const answers = [NETWORK_ERROR, { status: 204 }];
        openLink({ answer: () => answers.shift() });
        await click("Stop them");
        expect(screen.getByRole("alert").textContent).toMatch(/can't be reached/);
        await click("Stop them");
        expect(screen.getByText(STOPPED)).toBeTruthy();
    });

    it("still stops them after being open for hours", async () => {
        // The page's CSRF token has expired by then.
        const answers = [{ status: 419, data: {} }, { status: 204 }];
        const server = openLink({ answer: () => answers.shift() });
        await click("Stop them");
        expect(screen.getByText(STOPPED)).toBeTruthy();
        expect(stops(server)).toEqual([{ token: "5-abc" }, { token: "5-abc" }]);
    });

    it("asks for the email's link after a reload", () => {
        openLink({ hash: "" });
        expect(screen.getByText(/Open the link in our email again/)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Stop them" })).toBeNull();
    });

    it("asks again for another link opened in the same tab", async () => {
        const server = openLink();
        await click("Stop them");
        await act(async () => {
            fireEvent.click(screen.getByRole("link", { name: "Another link" }));
        });
        await click("Stop them");
        expect(stops(server)).toEqual([{ token: "5-abc" }, { token: "6-def" }]);
    });
});
