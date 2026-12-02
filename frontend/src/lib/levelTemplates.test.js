// The template rules for school levels (spec/grading-rules.md §4, T-JM-64),
// read from the seeder's own file, graded by the engine with worked examples
// computed by hand from §4's rules.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeTask } from "@/test/fixtures.js";
import { calculateOfficialGrade, calculateUnofficialGrade } from "./grades.js";
import { getGradeStatus, getRuleSettings } from "./ruleSettings.js";
import { buildRuleMath, ruleToTree } from "./rules.js";

const TEMPLATES = JSON.parse(
    readFileSync(
        new URL("../../../backend/database/seeders/data/level-templates.json", import.meta.url),
        "utf8",
    ),
);
const template = (prefix) => TEMPLATES.find((rule) => rule.ruleName.startsWith(prefix));

describe("the level templates", () => {
    it("have the multipliers the rule editor gives their criteria", () => {
        for (const rule of TEMPLATES) {
            const math = buildRuleMath(ruleToTree(rule));
            expect(math.ok).toBe(true);
            expect(math.effectiveMultipliers).toEqual(rule.effectiveMultipliers);
        }
    });

    it("grade a college outcomes-based term with the linear base and empty tasks as zero", () => {
        const rule = template("College, outcomes-based");
        const record = {
            grades: {
                prelim: {
                    "co1-tla": [makeTask("a", 10, 8)], // 80 → 88
                    "co1-at": [makeTask("b", 20, 18)], // 90 → 94
                    "co2-tla": [makeTask("c", 10)], // empty: 0 → 40 (official only)
                    "co2-at": [makeTask("d", 20, 15)], // 75 → 85
                    "co3-tla": [makeTask("e", 10, 10)], // 100 → 100
                    "co3-at": [makeTask("f", 20, 14)], // 70 → 82
                    exam: [makeTask("g", 100, 60)], // 60 → 76
                },
            },
        };
        const counted = 0.07 * 88 + 0.1633 * 94 + 0.1633 * 85 + 0.07 * 100 + 0.1634 * 82 + 0.3 * 76;

        expect(calculateOfficialGrade(record, "prelim", rule)).toBeCloseTo(counted + 0.07 * 40, 6);
        // The expected grade leaves the empty task out and renormalises.
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBeCloseTo(counted / 0.93, 6);
    });

    it("grade a DepEd term with component totals, rounding and DepEd's descriptors", () => {
        const rule = template("DepEd:");
        const record = {
            grades: {
                prelim: {
                    ww: [makeTask("w1", 20, 18), makeTask("w2", 30, 25)], // 43 / 50 = 86
                    pt: [makeTask("p1", 50, 40), makeTask("p2", 50, 45)], // 85 / 100 = 85
                    st1: [makeTask("s1", 25, 20)], // 80
                    st2: [makeTask("s2", 25, 22)], // 88
                    te: [makeTask("t", 50, 35)], // 70
                },
            },
        };
        // 0.2 × 86 + 0.5 × 85 + 0.09 × 80 + 0.09 × 88 + 0.12 × 70 = 83.22 → 83.
        const grade = calculateOfficialGrade(record, "prelim", rule);
        expect(grade).toBe(83);

        const settings = getRuleSettings(rule);
        expect(getGradeStatus(settings, grade).label).toBe("Benchmarking");
        expect(getGradeStatus(settings, 79).label).toBe("Connecting");
        expect(getGradeStatus(settings, 80).label).toBe("Benchmarking");
        expect(getGradeStatus(settings, 90).label).toBe("Advancing");
        expect(getGradeStatus(settings, 74)).toEqual({ key: "below", label: "Developing" });
        expect(getGradeStatus(settings, 64).label).toBe("Emerging");
    });
});
