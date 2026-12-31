// @vitest-environment jsdom
// The page a parent's or guardian's link opens (F31, T-JM-128). It works without an
// account.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { Consent } from "./Consent";

setupBrowserTests();

const OVER = "This link doesn't work any more. Ask the student to send a new one.";
const refusedLink = () => ({
    status: 422,
    data: { message: OVER, errors: { token: [OVER] } },
});

function Address() {
    const location = useLocation();
    return (
        <>
            <p data-testid="address">{`${location.pathname}${location.hash}`}</p>
            <Link to="/consent#token=def">Another link</Link>
        </>
    );
}

async function openLink({ hash = "#token=abc", agreedAt = null, routes = {} } = {}) {
    const server = fakeApi({
        "POST /consent/check": () => ({ data: { student: "Ana Lim", agreedAt } }),
        "POST /consent/agree": () => ({ status: 204 }),
        "POST /consent/refuse": () => ({ status: 204 }),
        ...routes,
    });
    render(
        <MemoryRouter initialEntries={[`/consent${hash}`]}>
            <Address />
            <Routes>
                <Route path="/consent" element={<Consent />} />
            </Routes>
        </MemoryRouter>,
    );
    await act(async () => {});
    return server;
}

const click = (name, scope = screen) =>
    act(async () => {
        fireEvent.click(scope.getByRole("button", { name }));
    });
const typeInto = (label, value) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
const tick = () => fireEvent.click(screen.getByRole("checkbox"));
const bodies = (server, url) => server.callsTo("POST", url).map(({ body }) => body);

describe("opening the link", () => {
    it("names the student, and takes the link out of the address", async () => {
        const server = await openLink();
        expect(
            screen.getByRole("heading", { level: 1, name: "A student needs your agreement" }),
        ).toBeTruthy();
        expect(screen.getByText("Ana Lim")).toBeTruthy();
        expect(screen.getByRole("list", { name: "In short" })).toBeTruthy();
        expect(screen.getByText('In this notice, "you" means the student.')).toBeTruthy();
        expect(bodies(server, "/consent/check")).toEqual([{ token: "abc" }]);
        expect(screen.getByTestId("address").textContent).toBe("/consent");
    });

    it("opens another link in the same tab", async () => {
        const server = await openLink();
        await act(async () => {
            fireEvent.click(screen.getByRole("link", { name: "Another link" }));
        });
        expect(bodies(server, "/consent/check")).toEqual([{ token: "abc" }, { token: "def" }]);
        expect(screen.getByTestId("address").textContent).toBe("/consent");
    });

    it("says that an old or used link doesn't work", async () => {
        await openLink({ routes: { "POST /consent/check": refusedLink } });
        expect(screen.getByText(OVER)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "I agree" })).toBeNull();
    });

    // The link leaves the address at once, so a reload has none; it still works.
    it("asks for the email's link when the address has none, and asks the API nothing", async () => {
        const server = await openLink({ hash: "" });
        expect(
            screen.getByText("Open the link in our email again. This page needs it."),
        ).toBeTruthy();
        expect(screen.getByRole("heading", { level: 1, name: "Open the link again" })).toBeTruthy();
        expect(screen.queryByText(OVER)).toBeNull();
        expect(server.calls.filter(({ url }) => url === "/consent/check")).toHaveLength(0);
    });

    it("can be tried again when the server can't be reached", async () => {
        const answers = [NETWORK_ERROR, { data: { student: "Ana Lim", agreedAt: null } }];
        await openLink({ routes: { "POST /consent/check": () => answers.shift() } });
        await click("Try again");
        expect(screen.getByText("Ana Lim")).toBeTruthy();
    });
});

describe("agreeing", () => {
    it("needs a name, a relationship and the box", async () => {
        const server = await openLink();
        await click("I agree");
        expect(screen.getByText("Full name is required.")).toBeTruthy();
        expect(screen.getByText("Relationship is required.")).toBeTruthy();
        expect(
            screen.getByText("Read the Privacy Notice and tick this box to continue."),
        ).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Your full name"));
        expect(bodies(server, "/consent/agree")).toEqual([]);
    });

    it("sends the answer once and says what happens next", async () => {
        const server = await openLink();
        typeInto("Your full name", " Rosa Lim ");
        typeInto("Your relationship to the student", "Mother");
        tick();
        await click("I agree");
        expect(bodies(server, "/consent/agree")).toEqual([
            { token: "abc", name: "Rosa Lim", relationship: "Mother", accepted: true },
        ]);
        const thanks = screen.getByRole("heading", { level: 1, name: "Thank you" });
        expect(document.activeElement).toBe(thanks);
        expect(screen.getByText(/Keep our email/).textContent).toBe(
            "Ana Lim can use CompUGrade now. Keep our email: its link also takes your agreement back.",
        );
    });

    it("shows the API's message under its field", async () => {
        const message = "Use 100 characters or fewer.";
        await openLink({
            routes: {
                "POST /consent/agree": () => ({
                    status: 422,
                    data: { message, errors: { name: [message] } },
                }),
            },
        });
        typeInto("Your full name", "Rosa");
        typeInto("Your relationship to the student", "Mother");
        tick();
        await click("I agree");
        expect(screen.getByText(message)).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Your full name"));
    });

    // The page's CSRF token has expired by then, and the parent may have no account.
    it("still saves the answer after the page was open for hours", async () => {
        const answers = [{ status: 419, data: {} }, { status: 204 }];
        const server = await openLink({ routes: { "POST /consent/agree": () => answers.shift() } });
        typeInto("Your full name", "Rosa Lim");
        typeInto("Your relationship to the student", "Mother");
        tick();
        await click("I agree");
        expect(bodies(server, "/consent/agree")).toHaveLength(2);
        expect(screen.queryByText(/session has ended/)).toBeNull();
        expect(screen.queryByRole("button", { name: "I agree" })).toBeNull();
    });

    it("says that the link stopped working meanwhile", async () => {
        await openLink({ routes: { "POST /consent/agree": refusedLink } });
        typeInto("Your full name", "Rosa");
        typeInto("Your relationship to the student", "Mother");
        tick();
        await click("I agree");
        expect(screen.getByText(OVER)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "I agree" })).toBeNull();
    });
});

describe("not agreeing", () => {
    it("asks once more first", async () => {
        const server = await openLink();
        await click("I don't agree");
        const dialog = screen.getByRole("alertdialog");
        expect(within(dialog).getByText(/Ana Lim/)).toBeTruthy();
        await click("Go back", within(dialog));
        expect(bodies(server, "/consent/refuse")).toEqual([]);

        await click("I don't agree");
        await click("I don't agree", within(screen.getByRole("alertdialog")));
        expect(bodies(server, "/consent/refuse")).toEqual([{ token: "abc" }]);
        const saved = await screen.findByRole("heading", {
            level: 1,
            name: "Your answer is saved",
        });
        expect(document.activeElement).toBe(saved);
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("stays open with the reason when it can't be saved", async () => {
        await openLink({ routes: { "POST /consent/refuse": () => NETWORK_ERROR } });
        await click("I don't agree");
        const dialog = screen.getByRole("alertdialog");
        await click("I don't agree", within(dialog));
        expect(within(dialog).getByText(/CompUGrade can't be reached/)).toBeTruthy();
    });
});

describe("coming back after agreeing", () => {
    const AGREED = { agreedAt: "2026-11-10T02:00:00.000000Z" };

    it("says when they agreed, and takes it back", async () => {
        const server = await openLink(AGREED);
        expect(screen.getByRole("heading", { level: 1, name: "Your agreement" })).toBeTruthy();
        expect(screen.getByText(/Nov 10, 2026/)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "I agree" })).toBeNull();
        await click("Take back my agreement");
        await click("Take it back", within(screen.getByRole("alertdialog")));
        expect(bodies(server, "/consent/refuse")).toEqual([{ token: "abc" }]);
        expect(
            await screen.findByRole("heading", { level: 1, name: "Your answer is saved" }),
        ).toBeTruthy();
    });
});
