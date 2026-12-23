// "Link a student"'s fields and checks (spec/roles/parent.md §2, T-JM-76).
import { describe, expect, it } from "vitest";
import { LINK_METHODS, checkLinkRequest, linkRequestValues } from "./linkRequest.js";

const names = (method) => LINK_METHODS[method].fields.map((field) => field.name);

describe("linkRequest (T-JM-76)", () => {
    it("offers three ways, the link code first, each with its own fields", () => {
        expect(Object.values(LINK_METHODS).map(({ label }) => label)).toEqual([
            "Link code",
            "Guardian details",
            "Name and student number",
        ]);
        expect(names("code")).toEqual(["relationship", "code"]);
        expect(names("details")).toEqual(["relationship", "studentNumber", "name", "email"]);
        expect(names("name_number")).toEqual(["relationship", "studentName", "studentNumber"]);
    });

    it("says what happens next: linked with a code, else the student checks it", () => {
        expect(LINK_METHODS.code.sent).toBe(
            "Linked. You can now follow this student's official grades.",
        );
        expect(LINK_METHODS.details.sent).toBe("Request sent. The student will check it.");
        expect(LINK_METHODS.name_number.sent).toBe(LINK_METHODS.details.sent);
        expect(Object.values(LINK_METHODS).map(({ button }) => button)).toEqual([
            "Link student",
            "Send request",
            "Send request",
        ]);
    });

    it("trims the values and leaves out the other ways' fields", () => {
        expect(
            linkRequestValues("code", { relationship: " Mother ", code: " abcd2345 ", name: "x" }),
        ).toEqual({ method: "code", relationship: "Mother", code: "abcd2345" });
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
