import { expect, test } from "vitest";
import { matchGroups } from "@/features/professor/import/lib/matchGroups";

// "CO1/TLA" is the criterion TLA in CO1, and the headings CO1 with the letters TLA.
const makeLeaves = (...paths) =>
    paths.map((text) => {
        const path = text.split("/");
        return { id: text, name: path.at(-1), path };
    });
const makeGroups = (...texts) =>
    texts.map((text) => {
        const words = text.split("/");
        return { key: text, path: words.slice(0, -1).filter(Boolean), letters: words.at(-1) };
    });
// What each group is matched with: a criterion, "?" or "no place".
function match(groups, leaves, inUse) {
    const found = matchGroups(makeGroups(...groups), makeLeaves(...leaves), inUse);
    return groups.map((key) => {
        const { leaf, near } = found.get(key);
        return leaf?.id ?? (near ? "?" : "no place");
    });
}
const nearOf = (group, leaves) =>
    matchGroups(makeGroups(group), makeLeaves(...leaves))
        .get(group)
        .near.map(({ id }) => id);

const OUTCOMES = ["CO1/TLA", "CO1/AT", "CO2/TLA", "CO2/AT", "Exam"];

test("outcomes with TLA and AT", () => {
    expect(match(["CO 1/TLA", "CO 1/AT", "CO 2/TLA", "CO 2/AT", "/Exam"], OUTCOMES)).toEqual(
        OUTCOMES,
    );
});

test("a rule with the outcomes only, or with TLA and AT only", () => {
    const groups = ["CO1/TLA", "CO1/AT", "CO2/AT"];
    expect(match(groups, ["CO1", "CO2"])).toEqual(["CO1", "CO1", "CO2"]);
    expect(match(groups, ["TLA", "AT"])).toEqual(["TLA", "AT", "AT"]);
});

test("a rule with one more level on top, which the file doesn't name", () => {
    const leaves = ["Course outcomes/CO1/TLA", "Course outcomes/CO1/AT", "Course outcomes/CO2/TLA"];
    expect(match(["CO1/TLA", "CO1/AT", "CO2/TLA"], [...leaves, "Exam"])).toEqual(leaves);
    // CO3 isn't in the rule, and its AT isn't CO 1's.
    expect(match(["CO1/AT", "CO3/AT"], [...leaves, "Exam"])).toEqual([leaves[1], "?"]);
});

test("initials, plurals, capitals and long headings", () => {
    expect(
        match(
            [
                "Teaching-Learning Activities: recitation and seatwork/TLA",
                "WRITTEN WORKS/Essay",
                "Performance Task/PT",
                "Quarterly Assessment/Quarterly Assessment",
            ],
            ["Teaching-Learning Activities", "Written Works", "PT", "Quarterly Assessment"],
        ),
    ).toEqual(["Teaching-Learning Activities", "Written Works", "PT", "Quarterly Assessment"]);
    expect(match(["/Midterm Exam"], ["Quizzes", "Exam"])).toEqual(["Exam"]);
});

test("a criterion inside a parent the file doesn't name", () => {
    expect(match(["/Quiz", "/Exam"], ["Class Standing/Quizzes", "Exams"])).toEqual([
        "Class Standing/Quizzes",
        "Exams",
    ]);
});

test("another outcome's TLA isn't this one's", () => {
    // CO 3 fits nowhere, and every criterion has its own group already.
    expect(match(["CO1/TLA", "CO2/TLA", "CO3/TLA"], ["CO1/TLA", "CO2/TLA"])).toEqual([
        "CO1/TLA",
        "CO2/TLA",
        "no place",
    ]);
    // With one free, the professor says.
    expect(match(["CO1/TLA", "CO3/TLA"], ["CO1/TLA", "CO2/TLA"])).toEqual(["CO1/TLA", "?"]);
    expect(match(["/TLA"], ["CO1/TLA", "CO2/TLA"])).toEqual(["?"]);
});

test("the closest names come first", () => {
    expect(nearOf("/TLA", ["Exam", "CO1/TLA", "CO2/TLA"])).toEqual(["CO1/TLA", "CO2/TLA"]);
    expect(nearOf("/Recitation", ["Exam", "Quizzes"])).toEqual([]);
});

test("Long Quiz goes to its own criterion, and asks when there is only Quiz", () => {
    expect(match(["/Quiz", "/Long Quiz"], ["Quiz", "Long Quiz"])).toEqual(["Quiz", "Long Quiz"]);
    expect(match(["/Quiz", "/Long Quiz"], ["Quiz", "Exam"])).toEqual(["Quiz", "?"]);
    expect(match(["/Quiz", "/Long Quiz"], ["Quiz"])).toEqual(["Quiz", "?"]);
});

test("a group that is nothing like the rule asks while a criterion is free", () => {
    expect(match(["/Recitation", "/Exam"], ["Quizzes", "Exam"])).toEqual(["?", "Exam"]);
    expect(match(["/Recitation", "/Exam"], ["Exam"])).toEqual(["no place", "Exam"]);
    expect(match(["/Recitation"], ["Quizzes"], ["Quizzes"])).toEqual(["no place"]);
});
