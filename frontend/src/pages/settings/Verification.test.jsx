// @vitest-environment jsdom
// A professor's verification in Settings, Account (F14, T-JM-171): the school's
// professor code, and the question before a verified professor changes their name.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_PROFILE, TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { GlobalSettings } from "./GlobalSettings";

setupBrowserTests();

const PROFESSOR = { ...TEST_STUDENT, role: "professor", isVerified: false, canVerify: true };
const WRONG = "This professor code isn't right.";

async function openAccount(user, routes = {}) {
    let profile = TEST_PROFILE;
    const server = fakeApi({
        "GET /user": () => ({ data: user }),
        "GET /profile": () => ({ data: profile }),
        "PATCH /profile": ({ body }) => {
            profile = { ...profile, ...body };
            return { data: profile };
        },
        "GET /sessions": () => ({ data: [] }),
        "GET /classes": () => ({ data: [] }),
        "GET /parent-links": () => ({ data: [] }),
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={["/settings"]}>
            <RequireRole roles={[user.role]}>
                <GlobalSettings />
            </RequireRole>
        </MemoryRouter>,
    );
    await act(async () => fireEvent.click(await screen.findByRole("tab", { name: "Account" })));
    await screen.findByLabelText("Full name");
    return server;
}

const verification = () => within(screen.getByRole("region", { name: "Verification" }));
const click = (name, scope = screen) =>
    act(async () => fireEvent.click(scope.getByRole("button", { name })));
const type = (label, value) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("Verification", () => {
    it("verifies a professor who types the code, after a wrong one", async () => {
        const server = await openAccount(PROFESSOR, {
            "POST /user/verification": ({ body }) =>
                body.professorCode === "Kape-Barako-2026"
                    ? { data: { ...PROFESSOR, isVerified: true } }
                    : { status: 422, data: { message: WRONG, errors: { professorCode: [WRONG] } } },
        });
        expect(verification().getByText("Not verified")).toBeTruthy();
        expect(
            verification().getByText('Students and parents see "Not verified" beside your name.'),
        ).toBeTruthy();

        type("Professor code", "wrong");
        await click("Verify");
        expect(verification().getByText(WRONG)).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Professor code"));

        type("Professor code", " Kape-Barako-2026 ");
        expect(verification().queryByText(WRONG)).toBeNull();
        await click("Verify");
        expect(server.callsTo("POST", "/user/verification")[1].body).toEqual({
            professorCode: "Kape-Barako-2026",
        });
        expect(verification().getByText("Verified")).toBeTruthy();
        expect(screen.queryByLabelText("Professor code")).toBeNull();
    });

    it("doesn't ask for a code that the site doesn't have", async () => {
        await openAccount({ ...PROFESSOR, canVerify: false });
        expect(verification().getByText("Not verified")).toBeTruthy();
        expect(screen.queryByLabelText("Professor code")).toBeNull();
    });

    it.each(["student", "parent"])("isn't there for a %s", async (role) => {
        await openAccount({ ...TEST_STUDENT, role });
        expect(screen.queryByRole("region", { name: "Verification" })).toBeNull();
    });
});

describe("a verified professor's new name", () => {
    const VERIFIED = { ...PROFESSOR, isVerified: true };

    it("is saved only after asking, and then has to be verified again", async () => {
        const server = await openAccount(VERIFIED);
        type("Full name", "Ysa Cruz");
        await click("Save changes");
        const dialog = within(await screen.findByRole("alertdialog"));
        expect(dialog.getByText("Change your name?")).toBeTruthy();
        expect(
            dialog.getByText(
                "You'll be shown as not verified until you type the professor code again.",
            ),
        ).toBeTruthy();
        expect(server.callsTo("PATCH", "/profile")).toHaveLength(0);

        await click("Change name", dialog);
        expect(server.callsTo("PATCH", "/profile")[0].body).toEqual({ name: "Ysa Cruz" });
        await waitFor(() => expect(verification().getByText("Not verified")).toBeTruthy());
    });

    it("goes back to the old one with Keep my name, and keeps the other changes", async () => {
        const server = await openAccount(VERIFIED);
        type("Full name", "Ysa Cruz");
        type("Short bio", "Teaches loops.");
        await click("Save changes");
        await click("Keep my name", within(await screen.findByRole("alertdialog")));
        expect(screen.getByLabelText("Full name").value).toBe("Ysa Ang");

        await click("Save changes");
        expect(server.callsTo("PATCH", "/profile")[0].body).toEqual({ bio: "Teaches loops." });
        expect(verification().getByText("Verified")).toBeTruthy();
    });

    it("isn't asked about when only something else changes, or nobody is verified", async () => {
        const server = await openAccount(VERIFIED);
        type("Full name", " Ysa Ang ");
        await click("Save changes");
        expect(server.callsTo("PATCH", "/profile")).toHaveLength(1);
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("isn't asked about for a professor who isn't verified", async () => {
        const server = await openAccount(PROFESSOR);
        type("Full name", "Ysa Cruz");
        await click("Save changes");
        expect(server.callsTo("PATCH", "/profile")).toHaveLength(1);
    });
});

describe("Confirm your email (T-JM-177)", () => {
    it("corrects the email, which the account's details then show", async () => {
        let email = TEST_PROFILE.email;
        const user = { ...TEST_STUDENT, role: "parent", emailConfirmed: false };
        await openAccount(user, {
            "GET /profile": () => ({ data: { ...TEST_PROFILE, email } }),
            "POST /user/email-code": ({ body }) => ({ data: { email: body.email } }),
            "POST /user/email-code/check": () => {
                email = "liza@home.test";
                return { data: { ...user, email, emailConfirmed: true } };
            },
        });
        await click("Wrong email?");
        type("Correct email", "liza@home.test");
        type("Your password", "Maroon#123");
        await click("Send code");
        type("Code", "123456");
        await click("Confirm");
        expect(screen.getByText("Your email is confirmed.")).toBeTruthy();
        await waitFor(() =>
            expect(screen.getByLabelText("Email address").value).toBe("liza@home.test"),
        );
    });
});
