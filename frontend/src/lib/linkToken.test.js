import { describe, expect, it } from "vitest";
import { readLinkToken } from "./linkToken";

describe("the key in an emailed link", () => {
    it("holds the token after the #", () => {
        expect(readLinkToken("#token=abc123")).toBe("abc123");
    });

    it.each(["", "#", "#token=", "#other=1"])("is nothing in %j", (hash) => {
        expect(readLinkToken(hash)).toBeNull();
    });
});
