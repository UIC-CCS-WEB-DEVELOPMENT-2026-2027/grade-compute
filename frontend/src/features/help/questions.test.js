// The Help page's topics and questions (F30, T-JM-136): each role sees its own,
// searches ignore case, and no answer promises something the app doesn't do.
import { describe, expect, it } from "vitest";
import { ROLES } from "@/app/roles";
import { findQuestions, HELP_QUESTIONS, HELP_TOPICS, SIMPLE_QUESTIONS } from "./questions";

const ids = (questions) => questions.map((item) => item.id);

describe("the topics", () => {
    it("are the ones each role needs", () => {
        const titles = (role) => HELP_TOPICS[role].map((topic) => topic.title);
        expect(titles("student")).toEqual([
            "Subjects and tasks",
            "Grades and targets",
            "Account settings",
        ]);
        expect(titles("professor")).toEqual([
            "Classes and students",
            "Scores and final grades",
            "Account settings",
        ]);
        expect(titles("parent")).toEqual([
            "Linking a student",
            "Reading grades",
            "Account settings",
        ]);
    });

    it.each(ROLES)("each have at least two questions for a %s", (role) => {
        for (const topic of HELP_TOPICS[role]) {
            expect(findQuestions({ role, topic: topic.id }).length, topic.id).toBeGreaterThan(1);
        }
    });
});

describe("the questions", () => {
    it("each belong to one of their role's topics, with an id of their own", () => {
        for (const { id, role, topic } of HELP_QUESTIONS) {
            expect(ids(HELP_TOPICS[role]), id).toContain(topic);
        }
        expect(new Set(ids(HELP_QUESTIONS)).size).toBe(HELP_QUESTIONS.length);
    });

    it("never promise handing in work, which the app doesn't have", () => {
        for (const { id, answer } of HELP_QUESTIONS) {
            expect(answer, id).not.toMatch(
                /export your gradebook|submit(ting)? (your )?(work|assignment)/i,
            );
        }
    });

    it("tell only a student about the CSV of their grades (T-3)", () => {
        const aboutCsv = HELP_QUESTIONS.filter(({ answer }) => /csv/i.test(answer));
        expect(ids(aboutCsv)).toEqual(["student-download-grades"]);
        expect(aboutCsv[0].answer).toContain("Download your grades");
    });
});

describe("findQuestions", () => {
    it.each(ROLES)("gives a %s only their own", (role) => {
        const found = findQuestions({ role });
        expect(found.length).toBeGreaterThan(0);
        expect(found.every((item) => item.role === role)).toBe(true);
    });

    it("looks in the question and the answer, whatever the case or spaces around it", () => {
        const found = findQuestions({ role: "student", query: "  SANDBOX " });
        expect(found.length).toBeGreaterThan(0);
        for (const { question, answer } of found) {
            expect(`${question} ${answer}`.toLowerCase()).toContain("sandbox");
        }
        expect(found).toEqual(findQuestions({ role: "student", query: "sandbox" }));
        expect(found.some((item) => !item.question.toLowerCase().includes("sandbox"))).toBe(true);
    });

    it("uses the topic and the search together", () => {
        const both = findQuestions({ role: "student", topic: "account", query: "grade" });
        const byQuery = findQuestions({ role: "student", query: "grade" });
        expect(both.length).toBeGreaterThan(0);
        expect(both.length).toBeLessThan(byQuery.length);
        expect(both).toEqual(byQuery.filter((item) => item.topic === "account"));
    });

    it.each(ROLES)("tells a %s where the Privacy Notice is (F31)", (role) => {
        expect(ids(findQuestions({ role, query: "privacy notice" }))).toEqual([`${role}-privacy`]);
    });

    it("tells a student and a parent about the weekly email (T-JM-196)", () => {
        const found = (role) => ids(findQuestions({ role, query: "weekly email" }));
        expect(found("student")).toEqual(["student-parents"]);
        expect(found("parent")).toEqual(["parent-weekly-email"]);
        expect(found("professor")).toEqual([]);
    });

    it("tells a professor how to take attendance, and that a file can bring it in (T-JM-228)", () => {
        expect(ids(findQuestions({ role: "professor", query: "attendance" }))).toEqual([
            "professor-import-scores",
            "professor-take-attendance",
        ]);
    });

    it("finds nothing for words that aren't there", () => {
        expect(findQuestions({ role: "parent", query: "volcano" })).toEqual([]);
    });
});

describe("Simple view's questions", () => {
    it("are six, with Simple view's own words", () => {
        expect(ids(SIMPLE_QUESTIONS)).toHaveLength(6);
        expect(new Set(ids(SIMPLE_QUESTIONS)).size).toBe(6);
        for (const { id, question, answer } of SIMPLE_QUESTIONS) {
            expect(`${question} ${answer}`, id).not.toMatch(/professor|official|expected|target/i);
        }
    });
});
