// The questions about consent before the API is asked (F31, T-JM-128).
import { describe, expect, it } from "vitest";
import { NO_CONSENT, getConsentErrors, toConsentFields } from "./consent";

const TICK = "Read the Privacy Notice and tick this box to continue.";
const ysa = { isStudent: true, ownEmail: "ysa@student.edu" };
const rosa = { isStudent: false, ownEmail: "rosa@example.com" };

describe("what is still missing", () => {
    it("is the age and the box for a student who answered nothing", () => {
        expect(getConsentErrors(NO_CONSENT, ysa)).toEqual({
            isMinor: "Choose one.",
            privacyAccepted: TICK,
        });
    });

    it("is only the box for a parent or a professor", () => {
        expect(getConsentErrors(NO_CONSENT, rosa)).toEqual({ privacyAccepted: TICK });
        expect(getConsentErrors({ ...NO_CONSENT, accepted: true }, rosa)).toEqual({});
    });

    it("is nothing once a student of 18 ticks the box", () => {
        expect(getConsentErrors({ ...NO_CONSENT, age: "adult", accepted: true }, ysa)).toEqual({});
    });

    it.each([
        ["", "Email is required."],
        ["rosa", "Enter a valid email address."],
        [" YSA@student.edu ", "Use your parent's or guardian's own email, not yours."],
    ])("is a parent's email under 18, not %j", (parentEmail, message) => {
        expect(getConsentErrors({ ...NO_CONSENT, age: "minor", parentEmail }, ysa)).toEqual({
            parentEmail: message,
        });
    });

    it("isn't the box under 18: the parent or guardian answers", () => {
        const values = { ...NO_CONSENT, age: "minor", parentEmail: "rosa@example.com" };
        expect(getConsentErrors(values, ysa)).toEqual({});
    });
});

describe("what the API gets", () => {
    it("is the box, without an age, from a parent or a professor", () => {
        expect(toConsentFields({ ...NO_CONSENT, accepted: true }, false)).toEqual({
            privacyAccepted: true,
        });
    });

    it("is the age and the box from a student of 18", () => {
        const values = { age: "adult", parentEmail: "old@example.com", accepted: true };
        expect(toConsentFields(values, true)).toEqual({ isMinor: false, privacyAccepted: true });
    });

    it("is the parent's email under 18, and never an agreement", () => {
        const values = { age: "minor", parentEmail: " rosa@example.com ", accepted: true };
        expect(toConsentFields(values, true)).toEqual({
            isMinor: true,
            parentEmail: "rosa@example.com",
        });
    });
});
