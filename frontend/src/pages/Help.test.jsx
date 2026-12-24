// @vitest-environment jsdom
// The Help page (F30, T-JM-136): the signed-in role's topics and questions,
// each opening to its answer, a search, and the way back from no match.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "@/app/App";
import { RequireRole } from "@/app/RequireRole";
import { findQuestions } from "@/features/help/questions";
import { loadSession } from "@/services/auth";
import { fakeApi, TEST_STUDENT } from "@/test/api";
import { studentRoutes } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { Help } from "./Help";

setupBrowserTests();

async function renderPage(role = "student") {
    fakeApi({
        ...studentRoutes(),
        "GET /user": () => ({ data: { ...TEST_STUDENT, role } }),
        "GET /classes": () => ({ data: [] }),
        "GET /parent-links": () => ({ data: [] }),
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={["/help"]}>
            <RequireRole roles={[role]}>
                <Help />
            </RequireRole>
        </MemoryRouter>,
    );
}

const list = () => screen.getByRole("region", { name: "Questions" });
const questions = () =>
    within(list())
        .getAllByRole("button")
        .filter((button) => button.hasAttribute("aria-expanded"))
        .map((button) => button.textContent);
const search = (value) =>
    fireEvent.change(screen.getByRole("searchbox", { name: "Search help" }), { target: { value } });

describe("the Help page", () => {
    it.each(["student", "professor", "parent"])("lists a %s's questions", async (role) => {
        await renderPage(role);
        expect(screen.getByRole("heading", { level: 1, name: "Help" })).toBeTruthy();
        expect(questions()).toEqual(findQuestions({ role }).map((item) => item.question));
    });

    it("opens a question to its answer and closes it", async () => {
        await renderPage();
        const { question, answer } = findQuestions({ role: "student" })[0];
        const button = screen.getByRole("button", { name: question });
        expect(button.getAttribute("aria-expanded")).toBe("false");
        expect(screen.queryByText(answer)).toBeNull();

        fireEvent.click(button);
        expect(button.getAttribute("aria-expanded")).toBe("true");
        expect(screen.getByText(answer)).toBeTruthy();

        fireEvent.click(button);
        expect(button.getAttribute("aria-expanded")).toBe("false");
    });

    it("shows one topic's questions, and all of them again", async () => {
        await renderPage();
        const topic = screen.getByRole("button", { name: /^Grades and targets/ });
        fireEvent.click(topic);
        expect(topic.getAttribute("aria-pressed")).toBe("true");
        expect(questions()).toEqual(
            findQuestions({ role: "student", topic: "grades" }).map((item) => item.question),
        );

        fireEvent.click(topic);
        expect(topic.getAttribute("aria-pressed")).toBe("false");
        expect(questions()).toHaveLength(findQuestions({ role: "student" }).length);
    });

    it("searches, and offers every question when nothing matches", async () => {
        await renderPage();
        search("sandbox");
        expect(questions()).toEqual(
            findQuestions({ role: "student", query: "sandbox" }).map((item) => item.question),
        );

        search("volcano");
        expect(screen.getByText("No matching questions")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Show all questions" }));
        expect(questions()).toHaveLength(findQuestions({ role: "student" }).length);
        expect(screen.getByRole("searchbox", { name: "Search help" }).value).toBe("");
    });

    it("says how many questions a search found", async () => {
        await renderPage();
        const count = findQuestions({ role: "student", query: "sandbox" }).length;
        search("sandbox");
        expect(screen.getByRole("status").textContent).toBe(`${count} questions`);
    });

    it("opens at /help for a signed-in user", async () => {
        window.history.pushState({}, "", "/help");
        render(<App />);
        expect(await screen.findByRole("heading", { level: 1, name: "Help" })).toBeTruthy();
        window.history.pushState({}, "", "/");
    });
});
