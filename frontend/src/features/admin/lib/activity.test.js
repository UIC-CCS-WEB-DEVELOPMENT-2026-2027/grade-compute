// The words for parent link requests and activity log entries.
import { describe, expect, it } from "vitest";
import { actionLabel, methodLabel } from "./activity.js";
import { formatMoment } from "./dates.js";

describe("admin activity", () => {
    it("names how a parent asked and each action", () => {
        expect(methodLabel("name_number")).toBe("the student's name and number");
        expect(actionLabel("parent_link.removed")).toBe("Removed a parent link");
        expect(actionLabel("something.new")).toBe("something.new");
    });

    it("shows a moment in Manila time", () => {
        expect(formatMoment("2026-11-11T01:30:00.000000Z")).toBe("Nov 11, 2026, 9:30 AM");
        expect(formatMoment(null)).toBe("—");
    });
});
