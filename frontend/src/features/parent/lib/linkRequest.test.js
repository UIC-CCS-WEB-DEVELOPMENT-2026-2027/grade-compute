// "Link a student"'s fields and checks (spec/roles/parent.md §2, T-JM-76).
import { describe, expect, it } from "vitest";
import { LINK_VARIANTS, checkLinkRequest, linkRequestValues } from "./linkRequest.js";

const names = (variant) => LINK_VARIANTS[variant].fields.map((field) => field.name);

describe("linkRequest (T-JM-76)", () => {
    it("asks each variant only for its own fields", () => {
        expect(names("code")).toEqual(["relationship", "code"]);
        expect(names("details")).toEqual(["relationship", "studentNumber", "name", "email"]);
        expect(names("name_number")).toEqual(["relationship", "studentName", "studentNumber"]);
    });

    it("says what happens next: the school, or the student and the school", () => {
        expect(LINK_VARIANTS.code.sent).toBe("Request sent. The school will check it.");
        expect(LINK_VARIANTS.details.sent).toBe(
            "Request sent. The student and the school will check it.",
        );
        expect(LINK_VARIANTS.name_number.sent).toBe(LINK_VARIANTS.details.sent);
    });

    it("trims the values and leaves out other variants' fields", () => {
        expect(
            linkRequestValues("code", { relationship: " Mother ", code: " abcd2345 ", name: "x" }),
        ).toEqual({ relationship: "Mother", code: "abcd2345" });
    });

    it("finds empty fields with the API's messages", () => {
        expect(checkLinkRequest("details", {})).toEqual({
            relationship: "Relationship is required.",
            studentNumber: "Student number is required.",
            name: "Full name is required.",
            email: "Email is required.",
        });
        expect(checkLinkRequest("code", { relationship: "Mother" })).toEqual({
            code: "Enter the link code.",
        });
    });

    it("checks lengths and the email", () => {
        expect(
            checkLinkRequest("details", {
                relationship: "a".repeat(31),
                studentNumber: "2026-00123",
                name: "Rosa Reyes",
                email: "rosa",
            }),
        ).toEqual({
            relationship: "Use 30 characters or fewer.",
            email: "Enter a valid email address.",
        });
        expect(
            checkLinkRequest("name_number", {
                relationship: "Father",
                studentName: "Ana Reyes",
                studentNumber: "2026-00123",
            }),
        ).toEqual({});
    });
});
