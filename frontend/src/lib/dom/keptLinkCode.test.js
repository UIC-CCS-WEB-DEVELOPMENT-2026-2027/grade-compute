// @vitest-environment jsdom
// The link code a tab keeps until the parent uses it (T-JM-195).
import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetLinkCode, getKeptLinkCode, keepLinkCode } from "./keptLinkCode";

afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
});

describe("keptLinkCode", () => {
    it("keeps a code for this tab until it is forgotten", () => {
        expect(getKeptLinkCode()).toBe("");
        keepLinkCode("K7M2QX9P");
        expect(getKeptLinkCode()).toBe("K7M2QX9P");
        expect(localStorage.length).toBe(0);
        forgetLinkCode();
        expect(getKeptLinkCode()).toBe("");
    });

    it("does nothing in a browser that refuses storage", () => {
        for (const method of ["getItem", "setItem", "removeItem"]) {
            vi.spyOn(Storage.prototype, method).mockImplementation(() => {
                throw new Error("denied");
            });
        }
        expect(() => keepLinkCode("K7M2QX9P")).not.toThrow();
        expect(getKeptLinkCode()).toBe("");
        expect(() => forgetLinkCode()).not.toThrow();
    });
});
