// @vitest-environment jsdom
// The sign-in page through the API (F1): the API's messages under the
// fields, each role's landing page (T-JM-62), the way back after signing in,
// and a submit that can't be sent twice.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { signOut } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { LoginRegister } from "./LoginRegister";

setupBrowserTests();

beforeEach(async () => {
    await signOut();
});

function Destination() {
    const location = useLocation();
    return <p>Opened {`${location.pathname}${location.search}`}</p>;
}

function renderPage(from) {
    return render(
        <MemoryRouter initialEntries={[{ pathname: "/", state: from ? { from } : undefined }]}>
            <Routes>
                <Route path="/" element={<LoginRegister />} />
                <Route path="*" element={<Destination />} />
            </Routes>
        </MemoryRouter>,
    );
}

function typeInto(label, value) {
    fireEvent.change(screen.getByLabelText(label, { selector: "input" }), {
        target: { value },
    });
}

async function logIn(email = "ysa@student.edu", password = "password123") {
    typeInto("Email", email);
    typeInto("Password", password);
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Log In" }));
    });
}

describe("logging in", () => {
    it("shows a demo account to try, only on Log In", () => {
        renderPage();
        expect(screen.getByText(/Demo student: ysa@student.edu/)).toBeTruthy();
        expect(screen.getByText("password123")).toBeTruthy();

        fireEvent.click(screen.getByRole("tab", { name: "Create Account" }));
        expect(screen.queryByText(/Demo student/)).toBeNull();
    });

    it("opens the Dashboard for a student", async () => {
        fakeApi({ "POST /login": () => ({ data: TEST_STUDENT }) });
        renderPage();
        await logIn();
        expect(await screen.findByText("Opened /student/dashboard")).toBeTruthy();
    });

    it("goes back to the page and query the student was sent away from", async () => {
        fakeApi({ "POST /login": () => ({ data: TEST_STUDENT }) });
        renderPage("/student/subject/3?term=midterm&task=7");
        await logIn();
        expect(
            await screen.findByText("Opened /student/subject/3?term=midterm&task=7"),
        ).toBeTruthy();
    });

    it("shows the API's message under the field", async () => {
        fakeApi({
            "POST /login": () => ({
                status: 422,
                data: {
                    message: "The email or password is incorrect.",
                    errors: { email: ["The email or password is incorrect."] },
                },
            }),
        });
        renderPage();
        await logIn("ysa@student.edu", "wrong");
        expect(await screen.findByText("The email or password is incorrect.")).toBeTruthy();
    });

    it("shows a deactivated account's message", async () => {
        fakeApi({
            "POST /login": () => ({
                status: 403,
                data: {
                    message: "This account is deactivated. Contact your school.",
                },
            }),
        });
        renderPage();
        await logIn();
        expect(
            await screen.findByText("This account is deactivated. Contact your school."),
        ).toBeTruthy();
    });

    it.each([
        ["professor", "/professor/classes"],
        ["parent", "/parent"],
    ])("opens a %s's own landing page and keeps them signed in", async (role, home) => {
        const server = fakeApi({ "POST /login": () => ({ data: { ...TEST_STUDENT, role } }) });
        renderPage();
        await logIn();
        expect(await screen.findByText(`Opened ${home}`)).toBeTruthy();
        expect(server.callsTo("POST", "/logout")).toHaveLength(0);
    });

    it("goes back to Help, which every role has", async () => {
        fakeApi({ "POST /login": () => ({ data: { ...TEST_STUDENT, role: "parent" } }) });
        renderPage("/help");
        await logIn();
        expect(await screen.findByText("Opened /help")).toBeTruthy();
    });

    it("goes back only to an address of the user's own role", async () => {
        fakeApi({ "POST /login": () => ({ data: { ...TEST_STUDENT, role: "professor" } }) });
        renderPage("/student/subject/3");
        await logIn();
        expect(await screen.findByText("Opened /professor/classes")).toBeTruthy();
    });

    it("can't be sent twice while it's on its way", async () => {
        const server = fakeApi({ "POST /login": () => new Promise(() => {}) });
        renderPage();
        await logIn();
        const button = screen.getByRole("button", { name: "Logging in…" });
        expect(button.disabled).toBe(true);

        await act(async () => {
            fireEvent.submit(button.closest("form"));
        });
        expect(server.callsTo("POST", "/login")).toHaveLength(1);
    });
});

describe("creating an account", () => {
    it("offers the three roles", () => {
        renderPage();
        fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
        for (const role of ["Student", "Professor", "Parent"]) {
            expect(screen.getByRole("radio", { name: role })).toBeTruthy();
        }
    });

    it("shows the API's message for a taken email under the email field", async () => {
        fakeApi({
            "POST /register": () => ({
                status: 422,
                data: {
                    message: "This email is already registered. Please log in.",
                    errors: { email: ["This email is already registered. Please log in."] },
                },
            }),
        });
        renderPage();
        fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
        typeInto("Full name", "Ysa Ang");
        typeInto("Email", "ysa@student.edu");
        typeInto("Password", "Secret#123");
        typeInto("Confirm password", "Secret#123");
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Create account" }));
        });

        const email = screen.getByLabelText("Email", { selector: "input" });
        expect(
            await screen.findByText("This email is already registered. Please log in."),
        ).toBeTruthy();
        expect(email.getAttribute("aria-invalid")).toBe("true");
    });

    it("opens a new professor's landing page", async () => {
        const server = fakeApi({
            "POST /register": () => ({
                status: 201,
                data: { data: { ...TEST_STUDENT, role: "professor" } },
            }),
        });
        renderPage();
        fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
        fireEvent.click(screen.getByRole("radio", { name: "Professor" }));
        typeInto("Full name", "Ana Lim");
        typeInto("Email", "ana@faculty.edu");
        typeInto("Password", "Secret#123");
        typeInto("Confirm password", "Secret#123");
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Create account" }));
        });

        expect(await screen.findByText("Opened /professor/classes")).toBeTruthy();
        expect(server.callsTo("POST", "/register")[0].body.role).toBe("professor");
    });
});
