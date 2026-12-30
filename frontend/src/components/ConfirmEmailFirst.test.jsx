// @vitest-environment jsdom
// "Confirm your email" (SPEC.md §6, T-JM-177): in place of what waits for it, for
// each role, and what shows once the email is confirmed.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppSidebarProvider } from "@/components/layout/AppSidebarProvider";
import { LinkStudentForm } from "@/features/parent/components/LinkStudentForm";
import { InviteStudentsCard } from "@/features/professor/components/InviteStudentsCard";
import { JoinCodeCard } from "@/features/professor/components/JoinCodeCard";
import { GuardiansSection } from "@/features/settings/components/GuardiansSection";
import { VerificationSection } from "@/features/settings/components/VerificationSection";
import { ClassInvitations } from "@/features/subjects/components/ClassInvitations";
import { JoinClassForm } from "@/features/subjects/components/JoinClassForm";
import { ProfessorClasses } from "@/pages/professor/ProfessorClasses";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ConfirmEmailFirst } from "./ConfirmEmailFirst";

setupBrowserTests();

const USER = { ...TEST_STUDENT, emailConfirmed: false };
const TITLE = "Confirm your email";
const refused = (field, message) => ({
    status: 422,
    data: { message, errors: { [field]: [message] } },
});

async function show(ui, { user = {}, routes = {} } = {}) {
    let account = { ...USER, ...user };
    const server = fakeApi({
        "GET /user": () => ({ data: account }),
        "POST /user/email-code": ({ body }) => ({
            data: { email: body?.email ?? account.email, confirmed: false },
        }),
        "POST /user/email-code/check": ({ body }) => {
            if (body.code !== "123456") return refused("code", "This code isn't right.");
            account = { ...account, emailConfirmed: true };
            return { data: account };
        },
        ...routes,
    });
    await loadSession({ force: true });
    await act(async () => {
        render(<MemoryRouter>{ui}</MemoryRouter>);
    });
    return server;
}

const click = (name) =>
    act(async () => {
        fireEvent.click(screen.getByRole("button", { name }));
    });
const type = (label, value) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
const notice = () => screen.queryByRole("region", { name: TITLE });

describe("ConfirmEmailFirst", () => {
    it("shows what waits once the code is right", async () => {
        const server = await show(
            <ConfirmEmailFirst>
                <p>The form</p>
            </ConfirmEmailFirst>,
        );
        expect(screen.queryByText("The form")).toBeNull();
        expect(screen.getByText("ysa@student.edu")).toBeTruthy();
        await click("Send code");
        expect(server.callsTo("POST", "/user/email-code")[0].body ?? {}).toEqual({});

        await click("Confirm");
        expect(screen.getByText("Enter the 6 digits from the email.")).toBeTruthy();
        type("Code", "000000");
        await click("Confirm");
        expect(screen.getByText("This code isn't right.")).toBeTruthy();
        type("Code", "123456");
        await click("Confirm");

        expect(screen.getByText("The form")).toBeTruthy();
        expect(notice()).toBeNull();
        expect(document.activeElement).toBe(screen.getByText("Your email is confirmed."));
    });

    it("corrects a wrong email with the password", async () => {
        const server = await show(<ConfirmEmailFirst />, {
            routes: {
                "POST /user/email-code": ({ body }) =>
                    body.currentPassword === "Maroon#123"
                        ? { data: { email: body.email, confirmed: false } }
                        : refused("currentPassword", "The current password is incorrect."),
            },
        });
        await click("Wrong email?");
        type("Correct email", "ana@student.edu");
        type("Your password", "nope");
        await click("Send code");
        expect(screen.getByText("The current password is incorrect.")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Your password"));
        type("Your password", "Maroon#123");
        await click("Send code");
        expect(screen.getByText("ana@student.edu")).toBeTruthy();
        await click("Send again");
        expect(server.callsTo("POST", "/user/email-code").at(-1).body).toEqual({
            email: "ana@student.edu",
            currentPassword: "Maroon#123",
        });
    });

    it("says why a code couldn't be sent", async () => {
        const message = "The email couldn't be sent. Try again in a few minutes.";
        await show(<ConfirmEmailFirst />, {
            routes: { "POST /user/email-code": () => ({ status: 503, data: { message } }) },
        });
        await click("Send code");
        expect(screen.getByRole("alert").textContent).toBe(message);
    });

    it.each([
        ["confirmed", true],
        ["from an API that doesn't say", undefined],
    ])("shows nothing for an account that is %s", async (_, emailConfirmed) => {
        await show(
            <ConfirmEmailFirst>
                <p>The form</p>
            </ConfirmEmailFirst>,
            { user: { emailConfirmed } },
        );
        expect(screen.getByText("The form")).toBeTruthy();
        expect(notice()).toBeNull();
    });
});

describe("what waits", () => {
    const CLASS = { id: 7, joinCode: "ABCD2345", gradeStatus: "open" };

    it("is a student's class invitations, which aren't read until then", async () => {
        const server = await show(<ClassInvitations />);
        expect(notice()).toBeTruthy();
        expect(server.callsTo("GET", "/invitations")).toHaveLength(0);
        await click("Send code");
        type("Code", "123456");
        await click("Confirm");
        expect(server.callsTo("GET", "/invitations").length).toBeGreaterThan(0);
    });

    it.each([
        ["joining a class", {}, <JoinClassForm key="1" onCancel={() => {}} />, "Class code"],
        ["linking a student", { role: "parent" }, <LinkStudentForm key="2" />, "Relationship"],
        [
            "inviting students",
            { role: "professor" },
            <InviteStudentsCard key="3" classId={7} />,
            "Invite students by email",
        ],
    ])("is %s", async (_, user, ui, label) => {
        await show(ui, { user });
        expect(notice()).toBeTruthy();
        expect(screen.queryByLabelText(label)).toBeNull();
        await click("Send code");
        type("Code", "123456");
        await click("Confirm");
        expect(screen.getByLabelText(label)).toBeTruthy();
    });

    it("is a new class", async () => {
        const page = (
            <AppSidebarProvider>
                <ProfessorClasses />
            </AppSidebarProvider>
        );
        await show(page, {
            user: { role: "professor" },
            routes: {
                "GET /semesters/current": () => ({
                    data: { semester: "first", academicYear: "2026-2027" },
                }),
                "GET /classes": () => ({ data: [] }),
                "GET /rules": () => ({ data: [] }),
            },
        });
        expect(notice()).toBeTruthy();
        await act(async () => {
            fireEvent.click(screen.getAllByRole("button", { name: "New class" })[0]);
        });
        expect(screen.getByRole("dialog", { name: "New class" }).textContent).toContain(TITLE);
        expect(screen.queryByLabelText("Subject code")).toBeNull();
    });

    it("is a new class code, but not copying or turning off the one there is", async () => {
        await show(<JoinCodeCard schoolClass={CLASS} onChanged={() => {}} />, {
            user: { role: "professor" },
        });
        const isDisabled = (name) => screen.getByRole("button", { name }).disabled;
        expect(["New code", "Copy", "Turn off"].map(isDisabled)).toEqual([true, false, false]);
    });

    it("is letting a parent in, but not declining", async () => {
        await show(<GuardiansSection />, {
            routes: {
                "GET /guardians": () => ({ data: [] }),
                "GET /parent-links": () => ({
                    data: [
                        {
                            id: 1,
                            relationship: "Mother",
                            status: "waiting_for_student",
                            note: null,
                            parent: { name: "Liza Ang", email: "liza@home.test" },
                        },
                    ],
                }),
            },
        });
        const isDisabled = (name) => screen.getByRole("button", { name }).disabled;
        expect(["Allow", "Create a link code", "Decline"].map(isDisabled)).toEqual([
            true,
            true,
            false,
        ]);
    });

    it("is the professor code", async () => {
        const user = { ...USER, role: "professor", isVerified: false, canVerify: true };
        await show(<VerificationSection user={user} />, { user });
        expect(screen.queryByLabelText("Professor code")).toBeNull();
        expect(screen.getByText(/confirm your email first/)).toBeTruthy();
    });
});
