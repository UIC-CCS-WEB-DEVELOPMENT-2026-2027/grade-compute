// Dates on the administrator's screens are Manila's.
import { describe, expect, it } from "vitest";
import { formatDay } from "./dates.js";

describe("admin dates", () => {
    it("shows the Manila day, which may be the next UTC day", () => {
        expect(formatDay("2026-11-10T17:00:00.000000Z")).toBe("Nov 11, 2026");
        expect(formatDay(null)).toBe("—");
    });
});
