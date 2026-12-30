import { describe, expect, it } from "vitest";
import { readConsentLink } from "./consentLink";

describe("a parent's or guardian's link", () => {
    it("holds the token after the #", () => {
        expect(readConsentLink("#token=abc123")).toBe("abc123");
    });

    it.each(["", "#", "#token=", "#other=1"])("is nothing in %j", (hash) => {
        expect(readConsentLink(hash)).toBeNull();
    });
});
