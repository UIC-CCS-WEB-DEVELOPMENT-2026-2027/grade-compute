import { describe, expect, it } from "vitest";
import { readResetLink } from "./resetLink";

describe("readResetLink", () => {
    it("reads the email and token after the #", () => {
        expect(readResetLink("#email=ana%2Bcs%40student.edu&token=abc123")).toEqual({
            email: "ana+cs@student.edu",
            token: "abc123",
        });
    });

    it.each(["", "#", "#token=abc123", "#email=ana%40student.edu", "#email=&token="])(
        "says a link without both isn't one: %j",
        (hash) => {
            expect(readResetLink(hash)).toBeNull();
        },
    );
});
