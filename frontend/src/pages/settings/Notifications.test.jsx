// @vitest-environment jsdom
// Settings, Notifications (F14, spec/roles/parent.md §8, T-JM-196): a parent's switch
// for the weekly email, and which linked students haven't agreed to it. Nobody else has
// the section, and neither does a parent where the site can't send emails.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_PROFILE, TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { GlobalSettings } from "./GlobalSettings";

setupBrowserTests();

const TITLE = "Weekly email about new scores";

const link = (id, name, weeklyEmail) => ({
    id,
    relationship: "Mother",
    status: "approved",
    note: null,
    weeklyEmail,
    student: { id: 100 + id, name, programSection: "BSIT-2A" },
});
const WAITING = {
    id: 9,
    relationship: "Mother",
    status: "waiting_for_student",
    note: null,
    typedStudentNumber: "2026-00009",
};

async function openSettings({ role = "parent", emailCode = true, links = [], routes = {} } = {}) {
    let profile = TEST_PROFILE;
    const server = fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, role } }),
        "GET /sessions": () => ({ data: [] }),
        "GET /classes": () => ({ data: [] }),
        "GET /guardians": () => ({ data: [] }),
        "GET /parent-links": () => ({ data: links }),
        "GET /register/options": () => ({ data: { professorCode: false, emailCode } }),
        "GET /profile": () => ({ data: profile }),
        "PATCH /profile": ({ body }) => {
            profile = { ...profile, ...body };
            return { data: profile };
        },
        ...routes,
    });
    await loadSession({ force: true });
    await act(async () => {
        render(
            <MemoryRouter initialEntries={["/settings"]}>
                <RequireRole roles={[role]}>
                    <GlobalSettings />
                </RequireRole>
            </MemoryRouter>,
        );
    });
    return server;
}

async function openNotifications(options) {
    const server = await openSettings(options);
    await act(async () => {
        fireEvent.click(screen.getByRole("tab", { name: "Notifications" }));
    });
    return server;
}

const weekly = () => screen.getByRole("switch", { name: TITLE });
const isOn = () => weekly().getAttribute("aria-checked");

describe("a parent's Notifications", () => {
    it("has the weekly email on until the parent turns it off", async () => {
        const server = await openNotifications();
        expect(isOn()).toBe("true");
        await act(async () => {
            fireEvent.click(weekly());
        });
        expect(server.callsTo("PATCH", "/profile")[0].body).toEqual({ gradeNotifications: false });
        expect(isOn()).toBe("false");
        await act(async () => {
            fireEvent.click(weekly());
        });
        expect(server.callsTo("PATCH", "/profile")[1].body).toEqual({ gradeNotifications: true });
        expect(isOn()).toBe("true");
    });

    it("stays as it was when it isn't saved, and says why", async () => {
        await openNotifications({
            routes: { "PATCH /profile": () => ({ status: 500, data: {} }) },
        });
        await act(async () => {
            fireEvent.click(weekly());
        });
        expect(isOn()).toBe("true");
        expect(screen.getByRole("status").textContent).not.toBe("");
    });

    it("says that nothing comes until the parent confirms their email", async () => {
        const user = { ...TEST_STUDENT, role: "parent", emailConfirmed: false };
        await openNotifications({ routes: { "GET /user": () => ({ data: user }) } });
        expect(
            screen.getByText("To get these emails, confirm your email first, under Account."),
        ).toBeTruthy();
    });

    it("doesn't ask a parent with a confirmed email to confirm it", async () => {
        await openNotifications();
        expect(screen.queryByText(/confirm your email/)).toBeNull();
    });

    it("names the linked students who haven't agreed", async () => {
        await openNotifications({
            links: [
                link(1, "Ana Lim", false),
                link(2, "Ben Lim", true),
                link(3, "Carla Lim", false),
                WAITING,
            ],
        });
        expect(
            screen.getByText(/^Ana Lim and Carla Lim haven't agreed to this email\./),
        ).toBeTruthy();
    });

    it("says it of one student", async () => {
        await openNotifications({ links: [link(1, "Ana Lim", false), link(2, "Ben Lim", true)] });
        expect(screen.getByText(/^Ana Lim hasn't agreed to this email\./)).toBeTruthy();
    });

    it("says when it can't tell who agreed, and reads it again", async () => {
        let answer = { status: 500, data: {} };
        await openNotifications({ routes: { "GET /parent-links": () => answer } });
        // Not only in the sidebar, which is closed on a phone.
        const panel = within(screen.getByRole("tabpanel"));
        expect(panel.getByText("Your students couldn't be loaded")).toBeTruthy();
        expect(isOn()).toBe("true");
        answer = { data: [link(1, "Ana Lim", false)] };
        await act(async () => {
            fireEvent.click(panel.getByRole("button", { name: "Try again" }));
        });
        expect(panel.getByText(/^Ana Lim hasn't agreed to this email\./)).toBeTruthy();
        expect(panel.queryByText("Your students couldn't be loaded")).toBeNull();
    });

    it("says nothing when every linked student agreed", async () => {
        await openNotifications({ links: [link(2, "Ben Lim", true), WAITING] });
        expect(screen.queryByText(/agreed to this email/)).toBeNull();
    });
});

describe("the section", () => {
    it.each([
        ["a student", { role: "student" }],
        ["a professor", { role: "professor" }],
        ["a parent where the site can't send emails", { emailCode: false }],
    ])("isn't there for %s", async (_, options) => {
        await openSettings(options);
        expect(screen.getByRole("tab", { name: "Display" })).toBeTruthy();
        expect(screen.queryByRole("tab", { name: "Notifications" })).toBeNull();
    });
});
