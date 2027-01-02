// A rule's settings for every school level (spec/grading-rules.md §4, T-JM-63):
// the defaults give today's behaviour; each setting changes one step.
import { describe, expect, it } from "vitest";
import {
    DEFAULT_RULE_SETTINGS,
    cleanGrade,
    convertPercent,
    finishFinalGrade,
    finishTermGrade,
    getGradeScaleValue,
    getGradeStatus,
    getRuleSettings,
    neededTermGrade,
    validateRuleSettings,
} from "./ruleSettings.js";

const TABLE = [
    { min: 0, grade: 60 },
    { min: 60, grade: 75 },
    { min: 70, grade: 80 },
    { min: 90, grade: 95 },
];

describe("getRuleSettings", () => {
    it("gives today's behaviour for a rule with no settings", () => {
        expect(getRuleSettings({})).toEqual(DEFAULT_RULE_SETTINGS);
        expect(getRuleSettings(null)).toEqual(DEFAULT_RULE_SETTINGS);
        expect(DEFAULT_RULE_SETTINGS).toEqual({
            conversion: "none",
            conversionBase: null,
            conversionTable: [],
            componentTotals: false,
            emptyTasks: "skip",
            rounding: "none",
            passingGrade: 75,
            gradeScale: [],
            descriptors: [],
        });
    });

    it("keeps what the rule sets and fills the rest", () => {
        expect(getRuleSettings({ settings: { rounding: "whole", passingGrade: 85 } })).toEqual({
            ...DEFAULT_RULE_SETTINGS,
            rounding: "whole",
            passingGrade: 85,
        });
    });
});

describe("convertPercent", () => {
    it("leaves a percentage as it is by default", () => {
        expect(convertPercent(DEFAULT_RULE_SETTINGS, 87.5)).toBe(87.5);
        expect(convertPercent(DEFAULT_RULE_SETTINGS, null)).toBeNull();
    });

    it("lifts it onto a linear base", () => {
        const settings = { ...DEFAULT_RULE_SETTINGS, conversion: "linear", conversionBase: 40 };
        expect(convertPercent(settings, 0)).toBe(40);
        expect(convertPercent(settings, 100)).toBe(100);
        expect(convertPercent(settings, 50)).toBe(70);
    });
});

describe("finishTermGrade and finishFinalGrade", () => {
    it("change nothing by default", () => {
        expect(finishTermGrade(DEFAULT_RULE_SETTINGS, 83.15)).toBe(83.15);
        expect(finishFinalGrade(DEFAULT_RULE_SETTINGS, 83.15)).toBe(83.15);
        expect(finishTermGrade(DEFAULT_RULE_SETTINGS, null)).toBeNull();
    });

    it("look the initial grade up in a conversion table, at its row edges", () => {
        const settings = { ...DEFAULT_RULE_SETTINGS, conversion: "table", conversionTable: TABLE };
        expect(finishTermGrade(settings, 0)).toBe(60);
        expect(finishTermGrade(settings, 59.99)).toBe(60);
        expect(finishTermGrade(settings, 60)).toBe(75);
        expect(finishTermGrade(settings, 89.99)).toBe(80);
        expect(finishTermGrade(settings, 90)).toBe(95);
        expect(finishTermGrade(settings, 100)).toBe(95);
    });

    it("round the term and final grade to a whole number, half up", () => {
        const settings = { ...DEFAULT_RULE_SETTINGS, rounding: "whole" };
        expect(finishTermGrade(settings, 84.5)).toBe(85);
        expect(finishTermGrade(settings, 84.49)).toBe(84);
        expect(finishFinalGrade(settings, 79.5)).toBe(80);
    });
});

// T-JM-222: what a computer holds can be a hair under the exact grade.
describe("a grade the computer holds as slightly less", () => {
    it("is cleaned to 9 decimals", () => {
        expect(cleanGrade(83.49999999999999)).toBe(83.5);
        expect(cleanGrade(74.99999999999999)).toBe(75);
        expect(cleanGrade(83.15)).toBe(83.15);
        expect(cleanGrade(200 / 3)).toBe(66.666666667);
    });

    it("rounds up, reaches its row of the conversion table, and passes", () => {
        const whole = { ...DEFAULT_RULE_SETTINGS, rounding: "whole" };
        expect(finishTermGrade(whole, 83.49999999999999)).toBe(84);
        expect(finishFinalGrade(whole, 79.49999999999999)).toBe(80);
        const table = { ...DEFAULT_RULE_SETTINGS, conversion: "table", conversionTable: TABLE };
        expect(finishTermGrade(table, 69.99999999999999)).toBe(80);
        for (const finish of [finishTermGrade, finishFinalGrade]) {
            const grade = finish(DEFAULT_RULE_SETTINGS, 74.99999999999999);
            expect(getGradeStatus(DEFAULT_RULE_SETTINGS, grade).key).toBe("passing");
        }
    });

    it("doesn't lift a grade that is really under the line", () => {
        const whole = { ...DEFAULT_RULE_SETTINGS, rounding: "whole" };
        expect(finishTermGrade(whole, 83.4999)).toBe(83);
        expect(
            getGradeStatus(DEFAULT_RULE_SETTINGS, finishTermGrade(DEFAULT_RULE_SETTINGS, 74.9999)),
        ).toEqual({ key: "below", label: "Below passing" });
    });
});

describe("getGradeStatus", () => {
    it("is Passing at 75 or more by default", () => {
        expect(getGradeStatus(DEFAULT_RULE_SETTINGS, 75)).toEqual({
            key: "passing",
            label: "Passing",
        });
        expect(getGradeStatus(DEFAULT_RULE_SETTINGS, 74.99)).toEqual({
            key: "below",
            label: "Below passing",
        });
        expect(getGradeStatus(DEFAULT_RULE_SETTINGS, null)).toEqual({
            key: "none",
            label: "No grades yet",
        });
    });

    it("uses the rule's passing grade", () => {
        const settings = { ...DEFAULT_RULE_SETTINGS, passingGrade: 85 };
        expect(getGradeStatus(settings, 84).key).toBe("below");
        expect(getGradeStatus(settings, 85).key).toBe("passing");
    });

    it("words the status with the rule's descriptors", () => {
        const settings = {
            ...DEFAULT_RULE_SETTINGS,
            descriptors: [
                { min: 0, label: "Emerging" },
                { min: 65, label: "Developing" },
                { min: 75, label: "Connecting" },
                { min: 90, label: "Advancing" },
            ],
        };
        expect(getGradeStatus(settings, 74)).toEqual({ key: "below", label: "Developing" });
        expect(getGradeStatus(settings, 75)).toEqual({ key: "passing", label: "Connecting" });
        expect(getGradeStatus(settings, 96)).toEqual({ key: "passing", label: "Advancing" });
        expect(getGradeStatus(settings, null).label).toBe("No grades yet");
    });
});

describe("getGradeScaleValue", () => {
    it("is nothing without a grade scale", () => {
        expect(getGradeScaleValue(DEFAULT_RULE_SETTINGS, 90)).toBeNull();
    });

    it("turns the grade into the rule's scale", () => {
        const settings = {
            ...DEFAULT_RULE_SETTINGS,
            gradeScale: [
                { min: 0, value: "2.0" },
                { min: 81, value: "1.9" },
                { min: 97, value: "1.1" },
                { min: 99, value: "1.0" },
            ],
        };
        expect(getGradeScaleValue(settings, 80)).toBe("2.0");
        expect(getGradeScaleValue(settings, 98)).toBe("1.1");
        expect(getGradeScaleValue(settings, 99)).toBe("1.0");
        expect(getGradeScaleValue(settings, null)).toBeNull();
    });
});

describe("neededTermGrade", () => {
    it("is the target itself by default", () => {
        expect(neededTermGrade(DEFAULT_RULE_SETTINGS, 88)).toBe(88);
    });

    it("is half a point lower when the grade is rounded", () => {
        expect(neededTermGrade({ ...DEFAULT_RULE_SETTINGS, rounding: "whole" }, 88)).toBe(87.5);
        expect(neededTermGrade({ ...DEFAULT_RULE_SETTINGS, rounding: "whole" }, 87.2)).toBe(87.5);
    });

    it("is the lowest initial grade the table turns into the target", () => {
        const settings = { ...DEFAULT_RULE_SETTINGS, conversion: "table", conversionTable: TABLE };
        expect(neededTermGrade(settings, 75)).toBe(60);
        expect(neededTermGrade(settings, 76)).toBe(70);
        expect(neededTermGrade(settings, 50)).toBe(0);
        expect(neededTermGrade(settings, 96)).toBe(Infinity);
    });
});

describe("validateRuleSettings", () => {
    it("accepts the defaults", () => {
        expect(validateRuleSettings(DEFAULT_RULE_SETTINGS)).toEqual({});
    });

    it("explains each setting it refuses", () => {
        expect(
            validateRuleSettings({
                ...DEFAULT_RULE_SETTINGS,
                conversion: "linear",
                conversionBase: 100,
                passingGrade: 101,
            }),
        ).toEqual({
            conversionBase: "Enter a base from 0 to 99.",
            passingGrade: "Enter a passing grade from 0 to 100.",
        });
        expect(
            validateRuleSettings({
                ...DEFAULT_RULE_SETTINGS,
                conversion: "table",
                conversionTable: [],
            }),
        ).toEqual({ conversionTable: "Add the table's rows, starting from 0." });
        expect(
            validateRuleSettings({
                ...DEFAULT_RULE_SETTINGS,
                conversion: "table",
                conversionTable: [
                    { min: 0, grade: 60 },
                    { min: 0, grade: 70 },
                ],
            }),
        ).toEqual({
            conversionTable: "Each row starts above the one before it, from 0 to 100.",
        });
        expect(
            validateRuleSettings({
                ...DEFAULT_RULE_SETTINGS,
                descriptors: [{ min: 10, label: "" }],
                gradeScale: [{ min: 0, value: "" }],
            }),
        ).toEqual({
            descriptors: "Give each row a word, and start the first row at 0.",
            gradeScale: "Give each row a value, and start the first row at 0.",
        });
    });
});
