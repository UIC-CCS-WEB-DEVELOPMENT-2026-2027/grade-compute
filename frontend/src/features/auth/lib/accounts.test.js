// Tests for the sign-in and registration field checks (checklist A3, A7, A8).
// The accounts themselves are the API's (backend/tests/Feature/Api/AuthTest.php).
import { describe, expect, it } from "vitest";
import {
    ACCOUNT_ROLES,
    getPasswordError,
    PASSWORD_REQUIREMENTS,
    validateAuthFields,
} from "./accounts.js";

const VALID = {
    fullName: "  New   Student ",
    role: "student",
    identifier: " New@School.EDU ",
    password: "Secret#123",
    confirmPassword: "Secret#123",
};

describe("PASSWORD_REQUIREMENTS", () => {
    it("lists the four rules shown under the password field", () => {
        expect(PASSWORD_REQUIREMENTS.map((rule) => rule.label)).toEqual([
            "At least 8 characters",
            "Special character",
            "Uppercase letter",
            "Number",
        ]);
        const met = (value) => PASSWORD_REQUIREMENTS.map((rule) => rule.test(value));
        expect(met("Secret#123")).toEqual([true, true, true, true]);
        expect(met("abc def")).toEqual([false, false, false, false]);
    });
});

describe("getPasswordError", () => {
    it("explains what is missing (A7, A8)", () => {
        expect(getPasswordError("")).toBe("Password is required.");
        expect(getPasswordError("   ")).toBe("Password is required.");
        expect(getPasswordError("Ab#1")).toBe("Use at least 8 characters.");
        expect(getPasswordError("password123")).toBe(
            "Include an uppercase letter, a number, and a special character.",
        );
        expect(getPasswordError("Password123")).toBe(
            "Include an uppercase letter, a number, and a special character.",
        );
        expect(getPasswordError("Secret#123")).toBe("");
    });

    it("takes a password as long as the server's hash reads, in bytes", () => {
        const long = `Maroon#1${"a".repeat(64)}`;
        expect(getPasswordError(long)).toBe("");
        expect(getPasswordError(`${long}a`)).toBe("Use 72 characters or fewer.");
        expect(getPasswordError(`Maroon#1${"ñ".repeat(33)}`)).toBe("Use 72 characters or fewer.");
    });
});

describe("validateAuthFields: log in (A3)", () => {
    it("requires both fields", () => {
        expect(validateAuthFields({ mode: "login", identifier: "", password: "" })).toEqual({
            identifier: "Email is required.",
            password: "Password is required.",
        });
    });

    it("does not check the email format or password strength", () => {
        expect(validateAuthFields({ mode: "login", identifier: "ysa", password: "x" })).toEqual({});
    });
});

describe("validateAuthFields: create account (A7, A8)", () => {
    it("lists every empty field", () => {
        expect(
            validateAuthFields({
                mode: "register",
                identifier: "",
                password: "",
                confirmPassword: "",
            }),
        ).toEqual({
            fullName: "Full name is required.",
            identifier: "Email is required.",
            password: "Password is required.",
            confirmPassword: "Please confirm your password.",
        });
    });

    it("checks the email, the password and the confirmation", () => {
        expect(
            validateAuthFields({
                mode: "register",
                fullName: "Ana",
                identifier: "not-an-email",
                password: "short",
                confirmPassword: "other",
            }),
        ).toEqual({
            identifier: "Enter a valid email address.",
            password: "Use at least 8 characters.",
            confirmPassword: "Passwords do not match.",
        });
    });

    it("limits the full name to 100 characters, as users.name, and the role to the three roles", () => {
        expect(
            validateAuthFields({
                ...VALID,
                mode: "register",
                fullName: "a".repeat(101),
                role: "admin",
            }),
        ).toEqual({
            fullName: "Use 100 characters or fewer.",
            role: "Choose Student, Professor or Parent.",
        });
        expect(
            validateAuthFields({ ...VALID, mode: "register", fullName: "a".repeat(100) }),
        ).toEqual({});
        for (const role of ACCOUNT_ROLES) {
            expect(validateAuthFields({ ...VALID, mode: "register", role })).toEqual({});
        }
    });
});
