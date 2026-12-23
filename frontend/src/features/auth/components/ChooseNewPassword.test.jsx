// @vitest-environment jsdom
// Choosing a new password after a temporary one was set for the account
// (T-JM-62): the browser's checks, the API's message, and the account opening
// once it's saved.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { getSession, loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ChooseNewPassword } from "./ChooseNewPassword";

setupBrowserTests();

function renderForm() {
    return render(
        <MemoryRouter>
            <ChooseNewPassword />
        </MemoryRouter>,
    );
}

function type(label, value) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function save() {
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
    });
}

describe("ChooseNewPassword", () => {
    it("checks the fields before it sends anything", async () => {
        const server = fakeApi({});
        renderForm();
        expect(
            screen.getByText(
                "A temporary password was set for your account. Choose a new one to continue.",
            ),
        ).toBeTruthy();
        type("New password", "short");
        type("Confirm new password", "other");
        await save();

        expect(screen.getByText("Enter your temporary password.")).toBeTruthy();
        expect(screen.getByText("Use at least 8 characters.")).toBeTruthy();
        expect(screen.getByText("Passwords do not match.")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Temporary password"));
        expect(server.callsTo("PUT", "/user/password")).toHaveLength(0);
    });

    it("shows the API's message under the temporary password", async () => {
        fakeApi({
            "PUT /user/password": () => ({
                status: 422,
                data: {
                    message: "The current password is incorrect.",
                    errors: { currentPassword: ["The current password is incorrect."] },
                },
            }),
        });
        renderForm();
        type("Temporary password", "Wrong#123");
        type("New password", "Secret#456");
        type("Confirm new password", "Secret#456");
        await save();

        expect(await screen.findByText("The current password is incorrect.")).toBeTruthy();
        expect(screen.getByLabelText("Temporary password").getAttribute("aria-invalid")).toBe(
            "true",
        );
    });

    it("saves the new password, then reads the account again", async () => {
        let mustChange = true;
        const server = fakeApi({
            "GET /user": () => ({ data: { ...TEST_STUDENT, mustChangePassword: mustChange } }),
            "PUT /user/password": () => {
                mustChange = false;
                return { status: 204 };
            },
        });
        await loadSession({ force: true });
        renderForm();
        type("Temporary password", "Temp#1234");
        type("New password", "Secret#456");
        type("Confirm new password", "Secret#456");
        await save();

        expect(server.callsTo("PUT", "/user/password")[0].body).toEqual({
            currentPassword: "Temp#1234",
            password: "Secret#456",
            passwordConfirmation: "Secret#456",
        });
        expect(getSession().user.mustChangePassword).toBe(false);
    });
});
