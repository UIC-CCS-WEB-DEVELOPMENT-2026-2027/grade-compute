// A student's link for a parent (spec/roles/parent.md §2, T-JM-195).
import { describe, expect, it } from "vitest";
import { makeParentLink, readParentLink } from "./parentLink";

describe("makeParentLink", () => {
    it("puts the code after the #, which browsers send to no server", () => {
        expect(makeParentLink("K7M2QX9P", "https://example.com")).toBe(
            "https://example.com/link#code=K7M2QX9P",
        );
    });
});

describe("readParentLink", () => {
    it("reads the code its link was made with", () => {
        const { hash } = new URL(makeParentLink("K7M2QX9P", "https://example.com"));
        expect(readParentLink(hash)).toBe("K7M2QX9P");
    });

    it("reads a code in small letters, as the form accepts one", () => {
        expect(readParentLink("#code=k7m2qx9p")).toBe("K7M2QX9P");
    });

    it.each([
        "",
        "#",
        "#code=",
        "#code=K7M2",
        "#code=K7M2QX9PA",
        "#code=K7M2-X9P",
        "#other=K7M2QX9P",
    ])("finds none in %j", (hash) => {
        expect(readParentLink(hash)).toBeNull();
    });
});
