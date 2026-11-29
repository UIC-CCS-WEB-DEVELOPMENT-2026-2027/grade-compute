// @vitest-environment jsdom
// Tests for the Settings account's defaults (browser storage).
import { beforeEach, describe, expect, it } from "vitest";
import { loadLocalAccount } from "./localAccountStore.js";

const accountStorageKey = "compugrade-account";

function storeAccount(account) {
    localStorage.setItem(accountStorageKey, JSON.stringify(account));
}

beforeEach(() => {
    localStorage.clear();
});

describe("loadLocalAccount", () => {
    it("gives a new browser the default account with an empty bio", () => {
        const account = loadLocalAccount();

        expect(account.bio).toBe("");
        expect(account).toMatchObject({
            fullName: "Ysa Ang",
            username: "juandelacruz",
            email: "juan.delacruz@university.edu",
            studentId: "2026-0004",
            program: "BS Information Technology",
            yearLevel: "2nd Year",
        });
    });

    it('replaces the old placeholder bio "pangit" with the empty default', () => {
        storeAccount({ fullName: "Ysa Ang", bio: "pangit" });

        expect(loadLocalAccount().bio).toBe("");
    });

    it("replaces the older default bio with the empty default", () => {
        storeAccount({
            bio: "Student focused on building practical tech skills and improving academic performance.",
        });

        expect(loadLocalAccount().bio).toBe("");
    });

    it("keeps a bio the student wrote", () => {
        storeAccount({ bio: "Second-year IT student." });

        expect(loadLocalAccount().bio).toBe("Second-year IT student.");
    });

    it("still replaces the older default name and year level", () => {
        storeAccount({ fullName: "Juan Dela Cruz", yearLevel: "1st Year" });

        expect(loadLocalAccount()).toMatchObject({ fullName: "Ysa Ang", yearLevel: "2nd Year" });
    });
});
