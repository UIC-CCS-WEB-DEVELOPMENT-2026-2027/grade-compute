import { expect, test } from "vitest";
import { criterionNameKey } from "@/lib/criterionNames";

const isSame = (a, b) => criterionNameKey(a) === criterionNameKey(b);

test.each([
    ["Written Works", "WRITTEN WORK"],
    ["Quizzes", "Quiz"],
    ["Activities", "activity"],
    ["CO 1", "CO1"],
    ["CO.1", "CO 1"],
    ["Midterm Examination", "Midterm Exam"],
    ["Teaching-Learning Activities", "Teaching Learning Activity"],
    ["Peñafrancia Outputs", "peñafrancia output"],
])("%s and %s are one criterion", (a, b) => {
    expect(isSame(a, b)).toBe(true);
});

test.each([
    ["CO 1", "CO 11"],
    ["Quiz", "Long Quiz"],
    ["TLA", "AT"],
])("%s and %s are two", (a, b) => {
    expect(isSame(a, b)).toBe(false);
});
