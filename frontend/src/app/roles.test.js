// Where each role lands after signing in, and which addresses it may open
// (SPEC.md §6, the role specs' Screens sections, T-JM-62).
import { describe, expect, it } from "vitest";
import { canOpen, homeFor } from "./roles";

describe("homeFor", () => {
    it("sends each role to its own landing page", () => {
        expect(homeFor({ role: "student" })).toBe("/student/dashboard");
        expect(homeFor({ role: "professor" })).toBe("/professor/classes");
        expect(homeFor({ role: "admin" })).toBe("/admin");
        expect(homeFor({ role: "parent" })).toBe("/parent");
    });

    it("sends nobody, or an unknown role, to the login page", () => {
        expect(homeFor(null)).toBe("/");
        expect(homeFor({ role: "registrar" })).toBe("/");
    });
});

describe("canOpen", () => {
    it("lets each role open its own addresses and Settings, with their query", () => {
        expect(canOpen("student", "/student/subject/3?term=midterm")).toBe(true);
        expect(canOpen("professor", "/professor/classes/4")).toBe(true);
        expect(canOpen("admin", "/admin")).toBe(true);
        expect(canOpen("admin", "/admin/requests?page=2")).toBe(true);
        expect(canOpen("parent", "/parent/students/9")).toBe(true);
        for (const role of ["student", "professor", "admin", "parent"]) {
            expect(canOpen(role, "/settings")).toBe(true);
            expect(canOpen(role, "/settings?section=account")).toBe(true);
        }
    });

    it("never lets a role open another role's addresses", () => {
        expect(canOpen("student", "/professor/classes")).toBe(false);
        expect(canOpen("professor", "/student/dashboard")).toBe(false);
        expect(canOpen("parent", "/admin")).toBe(false);
        expect(canOpen("admin", "/administrator")).toBe(false);
        expect(canOpen("parent", "/parents")).toBe(false);
    });

    it("refuses anything that isn't a path", () => {
        expect(canOpen("student", undefined)).toBe(false);
        expect(canOpen("student", "https://example.com/student/dashboard")).toBe(false);
        expect(canOpen("student", "//example.com/student/")).toBe(false);
    });
});
