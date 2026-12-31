// @vitest-environment jsdom
// The sign-in page through the API (F1): the API's messages under the
// fields, each role's landing page (T-JM-62), the way back after signing in,
// and a submit that can't be sent twice.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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

function renderPage(from, state = from ? { from } : undefined) {
    return render(
        <MemoryRouter initialEntries={[{ pathname: "/", state }]}>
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

// Create Account, once the API said whether the site sends codes: without them,
// the whole form shows at once.
async function openRegister() {
    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    await screen.findByLabelText("Full name");
}

// The Privacy Notice's box, and a student's age before it (F31).
function agree() {
    const adult = screen.queryByRole("radio", { name: "18 or older" });
    if (adult) fireEvent.click(adult);
    fireEvent.click(screen.getByRole("checkbox", { name: /Privacy Notice/ }));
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
    it("offers the three roles", async () => {
        fakeApi();
        renderPage();
        await openRegister();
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
        await openRegister();
        typeInto("Full name", "Ysa Ang");
        typeInto("Email", "ysa@student.edu");
        typeInto("Password", "Secret#123");
        typeInto("Confirm password", "Secret#123");
        agree();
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
        await openRegister();
        fireEvent.click(screen.getByRole("radio", { name: "Professor" }));
        typeInto("Full name", "Ana Lim");
        typeInto("Email", "ana@faculty.edu");
        typeInto("Password", "Secret#123");
        typeInto("Confirm password", "Secret#123");
        agree();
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
            await openRegister();
            expect(screen.queryByLabelText(CODE)).toBeNull();
            await act(async () => {
                fireEvent.click(screen.getByRole("radio", { name: "Professor" }));
            });
            typeInto("Full name", "Ana Lim");
            typeInto("Email", "ana@faculty.edu");
            typeInto("Password", "Maroon#123");
            typeInto("Confirm password", "Maroon#123");
            if (code !== undefined) typeInto(CODE, code);
            agree();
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

describe("consent to the Privacy Notice (T-JM-128)", () => {
    const TICK = "Read the Privacy Notice and tick this box to continue.";
    const PARENT_EMAIL = "Your parent's or guardian's email";
    const pick = (name) => fireEvent.click(screen.getByRole("radio", { name }));

    async function openForm(routes = {}) {
        const server = fakeApi({
            "POST /register": ({ body }) => ({
                status: 201,
                data: { data: { ...TEST_STUDENT, role: body.role } },
            }),
            ...routes,
        });
        renderPage();
        await openRegister();
        typeInto("Full name", "Ana Lim");
        typeInto("Email", "ana@student.edu");
        typeInto("Password", "Secret#123");
        typeInto("Confirm password", "Secret#123");
        return server;
    }

    const create = () =>
        act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Create account" }));
        });
    const sent = (server) => server.callsTo("POST", "/register").map(({ body }) => body);

    it("sends nothing before a student says their age and agrees", async () => {
        const server = await openForm();
        await create();
        expect(screen.getByText("Choose one.")).toBeTruthy();
        expect(screen.getByText(TICK)).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByRole("radio", { name: "18 or older" }));

        pick("18 or older");
        expect(screen.queryByText("Choose one.")).toBeNull();
        await create();
        expect(document.activeElement).toBe(
            screen.getByRole("checkbox", { name: /Privacy Notice/ }),
        );
        expect(sent(server)).toHaveLength(0);
    });

    it("sends a student's own agreement at 18", async () => {
        const server = await openForm();
        agree();
        await create();
        expect(await screen.findByText("Opened /student/dashboard")).toBeTruthy();
        expect(sent(server)[0]).toMatchObject({ isMinor: false, privacyAccepted: true });
        expect(sent(server)[0]).not.toHaveProperty("parentEmail");
    });

    it("sends a parent's email, and no agreement, under 18", async () => {
        const server = await openForm();
        pick("Under 18");
        await create();
        expect(screen.getByText("Email is required.")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText(PARENT_EMAIL));

        typeInto(PARENT_EMAIL, "ANA@student.edu");
        await create();
        expect(
            screen.getByText("Use your parent's or guardian's own email, not yours."),
        ).toBeTruthy();
        expect(sent(server)).toHaveLength(0);

        typeInto(PARENT_EMAIL, "rosa@example.com");
        await create();
        expect(await screen.findByText("Opened /student/dashboard")).toBeTruthy();
        expect(sent(server)[0]).toMatchObject({ isMinor: true, parentEmail: "rosa@example.com" });
        expect(sent(server)[0]).not.toHaveProperty("privacyAccepted");
    });

    it("asks a parent only for the box", async () => {
        const server = await openForm();
        pick("Parent");
        expect(screen.queryByText("How old are you?")).toBeNull();
        await create();
        expect(screen.getByText(TICK)).toBeTruthy();
        agree();
        await create();
        expect(await screen.findByText("Opened /parent")).toBeTruthy();
        expect(sent(server)[0]).not.toHaveProperty("isMinor");
    });

    it("shows the API's message under the parent's email", async () => {
        const message = "Enter a valid email address.";
        await openForm({
            "POST /register": () => ({
                status: 422,
                data: { message, errors: { parentEmail: [message] } },
            }),
        });
        pick("Under 18");
        typeInto(PARENT_EMAIL, "rosa@example.c");
        await create();
        expect(screen.getByText(message)).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText(PARENT_EMAIL));
    });

    it("says at once where no parent can be asked", async () => {
        await openForm({
            "GET /register/options": () => ({ data: { professorCode: false, emailCode: false } }),
        });
        pick("Under 18");
        expect(screen.getByText(/This site can't send emails/)).toBeTruthy();
    });

    it("asks again after a look at Log In", async () => {
        await openForm();
        agree();
        fireEvent.click(screen.getByRole("button", { name: "Log in" }));
        await openRegister();
        const isChecked = (role, name) =>
            screen.getByRole(role, { name }).getAttribute("aria-checked");
        expect(isChecked("radio", "18 or older")).toBe("false");
        expect(isChecked("checkbox", /Privacy Notice/)).toBe("false");
    });

    it("links to the notice from the foot of the page", () => {
        renderPage();
        expect(screen.getByRole("link", { name: "Privacy Notice" }).getAttribute("href")).toBe(
            "/privacy",
        );
    });
});

// From the page a student's link opens (OpenParentLink).
describe("from a student's link (T-JM-195)", () => {
    const FROM_LINK = { from: "/link", registerAs: "parent" };

    it("starts on Create Account with Parent chosen, also after a look at Log In", async () => {
        const server = fakeApi({
            "POST /register": ({ body }) => ({
                status: 201,
                data: { data: { ...TEST_STUDENT, role: body.role } },
            }),
        });
        renderPage(null, FROM_LINK);
        await screen.findByLabelText("Full name");
        const isParent = () =>
            screen.getByRole("radio", { name: "Parent" }).getAttribute("aria-checked");
        expect(isParent()).toBe("true");

        fireEvent.click(screen.getByRole("tab", { name: "Log In" }));
        fireEvent.click(screen.getByRole("tab", { name: "Create Account" }));
        await screen.findByLabelText("Full name");
        expect(isParent()).toBe("true");

        typeInto("Full name", "Rosa Ang");
        typeInto("Email", "rosa@example.com");
        typeInto("Password", "Maroon#123");
        typeInto("Confirm password", "Maroon#123");
        agree();
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Create account" }));
        });
        expect(await screen.findByText("Opened /parent")).toBeTruthy();
        expect(server.callsTo("POST", "/register")[0].body.role).toBe("parent");
    });

    it.each(["parent", "student"])("goes back to the link after a %s logs in", async (role) => {
        fakeApi({ "POST /login": () => ({ data: { ...TEST_STUDENT, role } }) });
        renderPage(null, FROM_LINK);
        fireEvent.click(await screen.findByRole("tab", { name: "Log In" }));
        await logIn();
        expect(await screen.findByText("Opened /link")).toBeTruthy();
    });
});

describe("confirming the email first (T-JM-177)", () => {
    const click = (name) =>
        act(async () => {
            fireEvent.click(screen.getByRole("button", { name }));
        });
    const refused = (field, message) => ({
        status: 422,
        data: { message, errors: { [field]: [message] } },
    });
    const TAKEN = "This email is already registered. Please log in.";
    const WRONG = "This code isn't right. Check it and try again.";

    // The code is 123456; an email at qa.test needs none.
    function openForm(routes = {}, options = {}) {
        const server = fakeApi({
            "GET /register/options": () => ({
                data: { professorCode: true, emailCode: true, ...options },
            }),
            "POST /register/email-code": ({ body }) =>
                body.email === "ysa@student.edu"
                    ? refused("email", TAKEN)
                    : { data: { email: body.email, confirmed: body.email.endsWith("@qa.test") } },
            "POST /register/email-code/check": ({ body }) =>
                body.code === "123456"
                    ? { data: { email: "ana@student.edu", confirmed: true } }
                    : refused("code", WRONG),
            "POST /register": ({ body }) => ({
                status: 201,
                data: { data: { ...TEST_STUDENT, role: body.role } },
            }),
            ...routes,
        });
        renderPage();
        fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
        return server;
    }

    async function sendCode(email = "ana@student.edu") {
        typeInto("Email", email);
        await click("Send code");
    }

    async function createAccount() {
        typeInto("Full name", "Ana Lim");
        typeInto("Password", "Secret#123");
        typeInto("Confirm password", "Secret#123");
        agree();
        await click("Create account");
    }

    it("goes from the email to the code to the rest of the account", async () => {
        const server = openForm();
        expect(screen.queryByLabelText("Full name")).toBeNull();
        await sendCode(" ana@student.edu ");
        expect(screen.getByRole("heading", { name: "Check your email." })).toBeTruthy();
        const code = screen.getByLabelText("Code");
        expect(document.activeElement).toBe(code);

        typeInto("Code", "654321");
        await click("Confirm");
        expect(screen.getByText(WRONG)).toBeTruthy();
        typeInto("Code", "123 456");
        await click("Confirm");
        const email = screen.getByLabelText("Email", { selector: "input" });
        expect(email.readOnly).toBe(true);
        expect(screen.getByText("✓ Confirmed")).toBeTruthy();
        expect(document.activeElement.id).toBe("auth-title");

        await createAccount();
        expect(await screen.findByText("Opened /student/dashboard")).toBeTruthy();
        expect(server.callsTo("POST", "/register")[0].body.email).toBe("ana@student.edu");
        expect(
            server.callsTo("POST", "/register/email-code/check").map(({ body }) => body.code),
        ).toEqual(["654321", "123456"]);
    });

    it("can be skipped, before and after the code was sent", async () => {
        const server = openForm();
        await click("Skip for now");
        typeInto("Email", "ana@student.edu");
        await createAccount();
        expect(await screen.findByText("Opened /student/dashboard")).toBeTruthy();
        expect(server.callsTo("POST", "/register/email-code")).toHaveLength(0);

        cleanup();
        openForm();
        await sendCode();
        await click("Skip for now");
        const email = screen.getByLabelText("Email", { selector: "input" });
        expect([email.value, email.readOnly]).toEqual(["ana@student.edu", false]);
    });

    it("says under the email what's wrong with it", async () => {
        const server = openForm();
        await click("Send code");
        expect(screen.getByText("Email is required.")).toBeTruthy();
        await sendCode("ana");
        expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
        expect(server.callsTo("POST", "/register/email-code")).toHaveLength(0);
        await sendCode("ysa@student.edu");
        expect(screen.getByText(TAKEN)).toBeTruthy();
        expect(screen.queryByLabelText("Code")).toBeNull();
    });

    it("says when no more emails can be sent today", async () => {
        const message = "We can't send more emails today. Try again tomorrow.";
        openForm({ "POST /register/email-code": () => ({ status: 503, data: { message } }) });
        await sendCode();
        expect(screen.getByText(message)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Skip for now" })).toBeTruthy();
    });

    it("sends another code, or goes back to the email", async () => {
        const server = openForm();
        await sendCode();
        await click("Send again");
        expect(
            screen.getByText("We sent a new code. The old one doesn't work any more."),
        ).toBeTruthy();
        expect(server.callsTo("POST", "/register/email-code")).toHaveLength(2);
        await click("Use another email");
        expect(screen.getByLabelText("Email", { selector: "input" }).value).toBe("ana@student.edu");
    });

    it("skips the code for an email that needs none", async () => {
        openForm();
        await sendCode("manla.student@qa.test");
        expect(screen.getByText("✓ Confirmed")).toBeTruthy();
    });

    it("asks for the professor code only once the email is confirmed", async () => {
        const CODE = "Professor code (optional)";
        openForm();
        await click("Skip for now");
        fireEvent.click(screen.getByRole("radio", { name: "Professor" }));
        expect(screen.queryByLabelText(CODE)).toBeNull();
        expect(screen.getByText(/then add the code in Settings/)).toBeTruthy();

        cleanup();
        openForm();
        await sendCode("manla.professor@qa.test");
        fireEvent.click(screen.getByRole("radio", { name: "Professor" }));
        expect(screen.getByLabelText(CODE)).toBeTruthy();
    });

    it("starts over after a look at Log In", async () => {
        openForm();
        await sendCode();
        fireEvent.click(screen.getByRole("button", { name: "Log in" }));
        fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
        expect(screen.getByRole("button", { name: "Send code" })).toBeTruthy();
        expect(screen.getByLabelText("Email", { selector: "input" }).value).toBe("");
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
        await openRegister();
        choose();
        typeInto("Full name", "Ana Lim");
        typeInto("Email", "ana@student.edu");
        typeInto("Password", "Secret#123");
        typeInto("Confirm password", "Secret#123");
        agree();
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Create account" }));
        });
        await screen.findByText(/screen$/);
        return { drawn, body: server.callsTo("POST", "/register")[0].body };
    }

    it("asks a student only, with Standard chosen", async () => {
        fakeApi();
        renderPage();
        expect(question()).toBeNull();
        await openRegister();
        expect(question()).toBeTruthy();
        expect(screen.getByRole("radio", { name: "Standard" }).ariaChecked).toBe("true");
        expect(screen.getByRole("radio", { name: "Simple" }).ariaChecked).toBe("false");
        expect(screen.getByText("You can change this anytime in Settings.")).toBeTruthy();
        for (const role of ["Professor", "Parent"]) {
            pick(role);
            expect(question()).toBeNull();
        }
    });

    it("says what each choice looks like, to screen readers too", async () => {
        fakeApi();
        renderPage();
        await openRegister();
        for (const [name, line] of [
            ["Standard", "Charts and every detail"],
            ["Simple", "Bigger text, one thing at a time"],
        ]) {
            const radio = screen.getByRole("radio", { name });
            const description = document.getElementById(radio.getAttribute("aria-describedby"));
            expect(description.textContent).toBe(line);
        }
    });

    // Below 1024 pixels the choices have their own pictures, so there the large
    // preview is hidden and the try-it card stays (both are CSS).
    it("shows a preview that follows the choice, in place of the try-it card", async () => {
        fakeApi();
        renderPage();
        const tryIt = () => screen.getByText("Try it").closest(".lg\\:hidden");
        expect(tryIt()).toBeNull();
        fireEvent.change(screen.getByLabelText("Target grade (%)"), { target: { value: "95" } });

        await openRegister();
        expect(tryIt()).toBeTruthy();
        expect(screen.getByText("Student Overview")).toBeTruthy();
        pick("Simple");
        expect(screen.getByText("Hi, Ana!")).toBeTruthy();
        expect(screen.queryByText("Student Overview")).toBeNull();

        for (const role of ["Professor", "Parent"]) {
            pick(role);
            expect(tryIt()).toBeNull();
            expect(screen.queryByText("Hi, Ana!")).toBeNull();
        }
        // What was typed in the card is still there.
        expect(screen.getByLabelText("Target grade (%)").value).toBe("95");
    });

    it("keeps the try-it card while the email is being confirmed", async () => {
        fakeApi({ "GET /register/options": () => ({ data: { emailCode: true } }) });
        renderPage();
        fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
        await screen.findByRole("button", { name: "Send code" });
        expect(screen.queryByText("Student Overview")).toBeNull();
        expect(screen.getByText("Try it").closest(".lg\\:hidden")).toBeNull();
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

describe("a forgotten password (T-JM-125)", () => {
    const CANNOT_SEND = /This site can't send emails yet/;
    const click = (name) =>
        act(async () => {
            fireEvent.click(screen.getByRole("button", { name }));
        });

    async function openForgot(routes = {}, emailCode = true) {
        const server = fakeApi({
            "GET /register/options": () => ({ data: { professorCode: true, emailCode } }),
            "POST /forgot-password": () => ({ status: 204 }),
            "POST /login": () => ({ data: TEST_STUDENT }),
            ...routes,
        });
        renderPage();
        typeInto("Email", "ana@student.edu");
        await click("Forgot password?");
        return server;
    }

    it("asks for the email, with what was typed in Log In", async () => {
        await openForgot();

        const title = screen.getByRole("heading", { name: "Reset your password." });
        expect(document.activeElement).toBe(title);
        expect(screen.getByLabelText("Email").value).toBe("ana@student.edu");
        expect(screen.queryByLabelText("Password", { selector: "input" })).toBeNull();
        expect(screen.queryByText(/Demo student/)).toBeNull();
    });

    it("sends the link, and never says whether an account exists", async () => {
        const server = await openForgot();
        await click("Send link");

        expect(server.callsTo("POST", "/forgot-password")[0].body).toEqual({
            email: "ana@student.edu",
        });
        expect(document.activeElement).toBe(
            screen.getByRole("heading", { name: "Check your email." }),
        );
        expect(screen.getByText(/If an account uses/).textContent).toBe(
            "If an account uses ana@student.edu, we sent a link to it. It works once, for 60 minutes. If you don't see it, check your spam folder.",
        );
    });

    it("sends another, or goes back to the email", async () => {
        const server = await openForgot();
        await click("Send link");
        await click("Send again");
        expect(server.callsTo("POST", "/forgot-password")).toHaveLength(2);
        expect(screen.getByText(/Only the newest link works/)).toBeTruthy();

        await click("Use another email");
        expect(screen.getByLabelText("Email").value).toBe("ana@student.edu");
    });

    it("says when there were too many, and stays", async () => {
        let sent = 0;
        await openForgot({
            "POST /forgot-password": () =>
                sent++ ? { status: 429, data: { message: "Too Many Attempts." } } : { status: 204 },
        });
        await click("Send link");
        await click("Send again");

        expect(screen.getByRole("alert").textContent).toMatch(/Too many attempts/);
        expect(screen.getByRole("heading", { name: "Check your email." })).toBeTruthy();
    });

    it("checks the email before it asks the API", async () => {
        const server = await openForgot();
        typeInto("Email", "ana");
        await click("Send link");

        expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Email"));
        expect(server.callsTo("POST", "/forgot-password")).toHaveLength(0);
    });

    it("says so where the site can't send emails", async () => {
        await openForgot({}, false);

        expect(await screen.findByText(CANNOT_SEND)).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Send link" })).toBeNull();
    });

    it("says so too when only the API knows", async () => {
        await openForgot({
            "GET /register/options": () => ({ status: 500, data: {} }),
            "POST /forgot-password": () => ({ status: 404, data: { message: "" } }),
        });
        await click("Send link");

        expect(screen.getByText(CANNOT_SEND)).toBeTruthy();
    });

    it("goes back to Log In with the email, or to Create Account", async () => {
        await openForgot();
        typeInto("Email", "ben@student.edu");
        await click("Back to log in");
        expect(screen.getByLabelText("Email").value).toBe("ben@student.edu");
        expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Welcome back." }));

        await click("Forgot password?");
        fireEvent.click(screen.getByRole("tab", { name: "Create Account" }));
        expect(await screen.findByRole("heading", { name: "Create your account." })).toBeTruthy();
    });

    it("opens at once for someone whose link was over", async () => {
        fakeApi({ "GET /register/options": () => ({ data: { emailCode: true } }) });
        renderPage(null, { forgotPassword: true, email: "ana@student.edu" });

        expect(screen.getByRole("heading", { name: "Reset your password." })).toBeTruthy();
        expect(screen.getByLabelText("Email").value).toBe("ana@student.edu");
    });

    it("says that the password is changed, until the next sign-in", async () => {
        fakeApi({ "POST /login": () => ({ data: TEST_STUDENT }) });
        renderPage(null, { passwordSaved: true, email: "ana@student.edu" });

        expect(
            screen.getByText("Your password is changed. Log in with your new password."),
        ).toBeTruthy();
        expect(screen.getByLabelText("Email").value).toBe("ana@student.edu");
        await logIn("ana@student.edu", "Violet#456");
        expect(await screen.findByText("Opened /student/dashboard")).toBeTruthy();
    });
});
