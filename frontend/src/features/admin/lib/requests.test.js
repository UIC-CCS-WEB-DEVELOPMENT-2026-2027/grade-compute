// The words for a verification request on the administrator's screens.
import { describe, expect, it } from "vitest";
import { describeClass, requestStatusLabel } from "./requests.js";

describe("admin requests", () => {
    it("names each status as the student sees it", () => {
        expect(requestStatusLabel("pending")).toBe("Waiting");
        expect(requestStatusLabel("rejected")).toBe("Not verified");
        expect(requestStatusLabel("other")).toBe("other");
    });

    it("describes a class by code, section and professor", () => {
        expect(
            describeClass({
                subjectCode: "IT101",
                programSection: "BSIT-2A",
                professorName: "Maria Santos",
            }),
        ).toBe("IT101 · BSIT-2A · Maria Santos");
        expect(describeClass({ subjectCode: "IT101", programSection: "BSIT-2A" })).toBe(
            "IT101 · BSIT-2A",
        );
    });
});
