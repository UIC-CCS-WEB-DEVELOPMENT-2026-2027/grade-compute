// @vitest-environment jsdom
// The page a student's link opens (spec/roles/parent.md §2, T-JM-195): on to
// registration, Log In or "Link a student", with the code kept in the tab.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { getKeptLinkCode, keepLinkCode } from "@/lib/dom/keptLinkCode";
import { loadSession } from "@/services/auth";
import { NETWORK_ERROR, TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { OpenParentLink } from "./OpenParentLink";

setupBrowserTests();

afterEach(() => sessionStorage.clear());

function Destination() {
    const { pathname, hash, state } = useLocation();
    return <p>Opened {JSON.stringify({ pathname, hash, state })}</p>;
}

async function openLink(user, hash = "#code=K7M2QX9P") {
    fakeApi({
        "GET /user": user,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={[`/link${hash}`]}>
            <Routes>
                <Route path="/link" element={<OpenParentLink />} />
                <Route path="*" element={<Destination />} />
            </Routes>
        </MemoryRouter>,
    );
}

const signedInAs = (role) => () => ({ data: { ...TEST_STUDENT, role } });
const signedOut = () => ({ status: 401, data: { message: "Unauthenticated." } });
const opened = async () =>
    JSON.parse((await screen.findByText(/^Opened/)).textContent.replace("Opened ", ""));

describe("OpenParentLink", () => {
    it("sends someone signed out to register as a parent, and back here after logging in", async () => {
        await openLink(signedOut);
        expect(await opened()).toEqual({
            pathname: "/",
            hash: "",
            state: { from: "/link", registerAs: "parent" },
        });
        expect(getKeptLinkCode()).toBe("K7M2QX9P");
    });

    it("sends a parent straight to their students", async () => {
        await openLink(signedInAs("parent"));
        expect(await opened()).toEqual({ pathname: "/parent", hash: "", state: null });
        expect(getKeptLinkCode()).toBe("K7M2QX9P");
    });

    it("keeps the code from before when the parent comes back from logging in", async () => {
        keepLinkCode("K7M2QX9P");
        await openLink(signedInAs("parent"), "");
        expect((await opened()).pathname).toBe("/parent");
        expect(getKeptLinkCode()).toBe("K7M2QX9P");
    });

    it("goes on without a code when the link is damaged", async () => {
        await openLink(signedInAs("parent"), "#code=K7M2");
        expect((await opened()).pathname).toBe("/parent");
        expect(getKeptLinkCode()).toBe("");
    });

    it.each([
        ["student", "/student/dashboard"],
        ["professor", "/professor/classes"],
    ])("tells a %s it's for a parent's account, and keeps no code", async (role, home) => {
        keepLinkCode("K7M2QX9P");
        await openLink(signedInAs(role));
        expect(
            await screen.findByRole("heading", { name: "This link is for a parent's account." }),
        ).toBeTruthy();
        expect(screen.getByText("Log out, then open it again.")).toBeTruthy();
        expect(screen.getByRole("link").getAttribute("href")).toBe(home);
        await waitFor(() => expect(getKeptLinkCode()).toBe(""));
    });

    it("can try again when the API doesn't answer", async () => {
        await openLink(() => NETWORK_ERROR);
        const retry = await screen.findByRole("button", { name: "Try again" });
        fakeApi({ "GET /user": signedInAs("parent") });
        fireEvent.click(retry);
        expect((await opened()).pathname).toBe("/parent");
        expect(getKeptLinkCode()).toBe("K7M2QX9P");
    });
});
