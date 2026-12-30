// @vitest-environment jsdom
// The page a reset link opens (F1, T-JM-125): what it reads from the address, the new
// password, and what an old link offers.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ResetPassword } from "./ResetPassword";

setupBrowserTests();

const LINK = "#email=ana%40student.edu&token=abc123";
const OVER = "This link has expired or was already used.";

function Address() {
    const { pathname, hash, state } = useLocation();
    return <p data-testid="address">{JSON.stringify({ pathname, hash, state })}</p>;
}
const address = () => JSON.parse(screen.getByTestId("address").textContent);

function openLink(hash = LINK, save = () => ({ status: 204 })) {
    const server = fakeApi({ "POST /reset-password": save });
    render(
        <MemoryRouter initialEntries={[`/reset-password${hash}`]}>
            <Routes>
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="*" element={<p>Log-in page</p>} />
            </Routes>
            <Address />
        </MemoryRouter>,
    );
    return server;
}

const field = (label) => screen.getByLabelText(label, { selector: "input" });

async function save(password = "Violet#456", again = password) {
    fireEvent.change(field("New password"), { target: { value: password } });
    fireEvent.change(field("Confirm new password"), { target: { value: again } });
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
    });
}

const refused = (name, message) => ({
    status: 422,
    data: { message, errors: { [name]: [message] } },
});

describe("a reset link", () => {
    it("shows whose password it is, and leaves the address", () => {
        openLink();

        expect(screen.getByRole("heading", { name: "Choose a new password" })).toBeTruthy();
        expect(field("Email").value).toBe("ana@student.edu");
        expect(field("Email").readOnly).toBe(true);
        expect(address()).toEqual({ pathname: "/reset-password", hash: "", state: null });
    });

    it("saves the new password, then goes to Log In with the email", async () => {
        const server = openLink();
        await save();

        expect(server.callsTo("POST", "/reset-password")[0].body).toEqual({
            email: "ana@student.edu",
            token: "abc123",
            password: "Violet#456",
            passwordConfirmation: "Violet#456",
        });
        expect(address()).toEqual({
            pathname: "/",
            hash: "",
            state: { passwordSaved: true, email: "ana@student.edu" },
        });
    });

    it("checks the password before it asks the API", async () => {
        const server = openLink();
        await save("violet", "violets");

        expect(screen.getByText("Use at least 8 characters.")).toBeTruthy();
        expect(screen.getByText("Passwords do not match.")).toBeTruthy();
        expect(document.activeElement).toBe(field("New password"));
        expect(server.callsTo("POST", "/reset-password")).toHaveLength(0);
    });

    it("shows the API's message about the password, and can be saved again", async () => {
        const COMMON = "This password is too common. Choose another one.";
        openLink(LINK, ({ body }) =>
            body.password === "Violet#456" ? { status: 204 } : refused("password", COMMON),
        );
        await save("Password123!");
        expect(screen.getByText(COMMON)).toBeTruthy();

        await save();
        expect(address().pathname).toBe("/");
    });

    it("keeps what was typed when the API can't be reached", async () => {
        openLink(LINK, () => NETWORK_ERROR);
        await save();

        expect(screen.getByRole("alert")).toBeTruthy();
        expect(field("New password").value).toBe("Violet#456");
    });

    it("can't be saved twice while it's on its way", async () => {
        const server = openLink(LINK, () => new Promise(() => {}));
        await save();
        const button = screen.getByRole("button", { name: "Saving…" });
        expect(button.disabled).toBe(true);
        fireEvent.submit(button.closest("form"));

        expect(server.callsTo("POST", "/reset-password")).toHaveLength(1);
    });
});

describe("a link that doesn't work", () => {
    it.each(["token", "email"])("says so, and offers a new one (%s)", async (name) => {
        openLink(LINK, () => refused(name, OVER));
        await save();

        expect(screen.getByText(OVER)).toBeTruthy();
        expect(screen.queryByLabelText("New password")).toBeNull();
        expect(document.activeElement).toBe(screen.getByRole("heading"));
        fireEvent.click(screen.getByRole("button", { name: "Send a new link" }));
        expect(address().pathname).toBe("/");
        expect(address().state).toEqual({ forgotPassword: true, email: "ana@student.edu" });
    });

    it.each(["", "#token=abc123"])("says so for one that isn't whole: %j", (hash) => {
        openLink(hash);

        expect(screen.getByText(OVER)).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Send a new link" }));
        expect(address().state).toEqual({ forgotPassword: true, email: "" });
    });
});
