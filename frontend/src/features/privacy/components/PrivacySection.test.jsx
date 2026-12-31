// @vitest-environment jsdom
// "Privacy" in Settings, Account (F14, F31, T-JM-128).
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { useSession } from "@/hooks/useSession";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { PrivacySection } from "./PrivacySection";

setupBrowserTests();

const MINOR = { ...TEST_STUDENT, consent: "given", isMinor: true };
const ADULT = { ...MINOR, isMinor: false };
const NOW_18 = "I'm 18 now";

function Section() {
    const { user } = useSession();
    return <PrivacySection user={user} />;
}

async function openSection(user) {
    const server = fakeApi({
        "GET /user": () => ({ data: user }),
        "POST /user/consent": () => ({ data: ADULT }),
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter>
            <Section />
        </MemoryRouter>,
    );
    return server;
}

const click = (name) =>
    act(async () => {
        fireEvent.click(screen.getByRole("button", { name }));
    });

describe("Privacy in Settings", () => {
    it.each(["student", "professor", "parent"])("links a %s to the notice", async (role) => {
        await openSection({ ...TEST_STUDENT, role, consent: "given" });
        expect(
            screen.getByRole("link", { name: "Read the Privacy Notice" }).getAttribute("href"),
        ).toBe("/privacy");
        expect(screen.queryByRole("button", { name: NOW_18 })).toBeNull();
    });

    it("lets a student whose parent agreed agree themselves at 18", async () => {
        const server = await openSection(MINOR);
        await click(NOW_18);
        expect(screen.getByRole("list", { name: "In short" })).toBeTruthy();
        const box = screen.getByRole("checkbox", { name: /Privacy Notice/ });
        await click("Save");
        expect(document.activeElement).toBe(box);
        expect(server.callsTo("POST", "/user/consent")).toHaveLength(0);

        fireEvent.click(box);
        await click("Save");
        expect(server.callsTo("POST", "/user/consent")[0].body).toEqual({
            isMinor: false,
            privacyAccepted: true,
        });
        expect(screen.queryByRole("button", { name: NOW_18 })).toBeNull();
        const done = screen.getByText(/You agreed to the Privacy Notice yourself/);
        expect(document.activeElement).toBe(done);
    });

    it("changes nothing on Cancel", async () => {
        const server = await openSection(MINOR);
        await click(NOW_18);
        await click("Cancel");
        expect(screen.queryByRole("checkbox")).toBeNull();
        expect(document.activeElement).toBe(screen.getByRole("button", { name: NOW_18 }));
        expect(server.callsTo("POST", "/user/consent")).toHaveLength(0);
    });
});
