// @vitest-environment jsdom
// The sign-in page through the API (F1): the API's messages under the
// fields, each role's landing page (T-JM-62), the way back after signing in,
// and a submit that can't be sent twice.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { StudentView } from "@/app/StudentView";
import { clearDisplayPreferences, setDisplayPreferences } from "@/hooks/useDisplayPreferences";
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

    describe("with a professor code (T-JM-171)", () => {
        const CODE = "Professor code (optional)";
        const WRONG = "This professor code isn't right. Check it, or leave it empty.";

        async function register({ hasCode, code }) {
            const server = fakeApi({
                "GET /register/options": () => ({ data: { professorCode: hasCode } }),
                "POST /register": ({ body }) =>
                    body.professorCode === "wrong"
                        ? {
                              status: 422,
                              data: { message: WRONG, errors: { professorCode: [WRONG] } },
                          }
                        : { status: 201, data: { data: { ...TEST_STUDENT, role: "professor" } } },
            });
            renderPage();
            fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
            expect(screen.queryByLabelText(CODE)).toBeNull();
            await act(async () => {
                fireEvent.click(screen.getByRole("radio", { name: "Professor" }));
            });
            typeInto("Full name", "Ana Lim");
            typeInto("Email", "ana@faculty.edu");
            typeInto("Password", "Maroon#123");
            typeInto("Confirm password", "Maroon#123");
            if (code !== undefined) typeInto(CODE, code);
            await act(async () => {
                fireEvent.click(screen.getByRole("button", { name: "Create account" }));
            });
            return server.callsTo("POST", "/register").map(({ body }) => body);
        }

        it("sends the code a professor typed", async () => {
            const [body] = await register({ hasCode: true, code: " Kape-Barako-2026 " });
            expect(body.professorCode).toBe("Kape-Barako-2026");
            expect(await screen.findByText("Opened /professor/classes")).toBeTruthy();
        });

        it("goes on without one", async () => {
            const [body] = await register({ hasCode: true });
            expect(body).not.toHaveProperty("professorCode");
            expect(await screen.findByText("Opened /professor/classes")).toBeTruthy();
        });

        it("shows a wrong one under the field and stays", async () => {
            await register({ hasCode: true, code: "wrong" });
            expect(screen.getByText(WRONG)).toBeTruthy();
            expect(document.activeElement).toBe(screen.getByLabelText(CODE));
        });

        it("doesn't ask when the site has no code", async () => {
            await register({ hasCode: false });
            expect(screen.queryByLabelText(CODE)).toBeNull();
        });
    });
});

describe("how a student's screens look", () => {
    afterEach(() => clearDisplayPreferences());

    const question = () =>
        screen.queryByRole("radiogroup", { name: "How should your screens look?" });
    const pick = (name) => fireEvent.click(screen.getByRole("radio", { name }));

    // The Dashboard's address, noting every view it draws.
    async function createAccount({ role = "student", choose = () => {} } = {}) {
        const drawn = [];
        const View = ({ name }) => {
            drawn.push(name);
            return <p>{name}</p>;
        };
        const server = fakeApi({
            "POST /register": () => ({
                status: 201,
                data: { data: { ...TEST_STUDENT, role } },
            }),
        });
        render(
            <MemoryRouter>
                <Routes>
                    <Route path="/" element={<LoginRegister />} />
                    <Route
                        path="*"
                        element={
                            <StudentView
                                standard={<View name="Standard screen" />}
                                simple={<View name="Simple screen" />}
                            />
                        }
                    />
                </Routes>
            </MemoryRouter>,
        );
        fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
        choose();
        typeInto("Full name", "Ana Lim");
        typeInto("Email", "ana@student.edu");
        typeInto("Password", "Secret#123");
        typeInto("Confirm password", "Secret#123");
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Create account" }));
        });
        await screen.findByText(/screen$/);
        return { drawn, body: server.callsTo("POST", "/register")[0].body };
    }

    it("asks a student only, with Standard chosen", () => {
        renderPage();
        expect(question()).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
        expect(question()).toBeTruthy();
        expect(screen.getByRole("radio", { name: "Standard" }).ariaChecked).toBe("true");
        expect(screen.getByRole("radio", { name: "Simple" }).ariaChecked).toBe("false");
        expect(screen.getByText("You can change this anytime in Settings.")).toBeTruthy();
        for (const role of ["Professor", "Parent"]) {
            pick(role);
            expect(question()).toBeNull();
        }
    });

    it("opens Simple view at once for a student who chose it", async () => {
        const { drawn, body } = await createAccount({ choose: () => pick("Simple") });
        expect(body.displayPreferences).toEqual({ view: "simple" });
        expect(new Set(drawn)).toEqual(new Set(["Simple screen"]));
    });

    it("opens Standard for a new student on a browser that remembers Simple view", async () => {
        setDisplayPreferences({ view: "simple" });
        const { drawn, body } = await createAccount();
        expect(body).not.toHaveProperty("displayPreferences");
        expect(new Set(drawn)).toEqual(new Set(["Standard screen"]));
    });

    it("sends no choice for a professor, even one who chose Simple first", async () => {
        const { body } = await createAccount({
            role: "professor",
            choose: () => {
                pick("Simple");
                pick("Professor");
            },
        });
        expect(body.role).toBe("professor");
        expect(body).not.toHaveProperty("displayPreferences");
    });
});
