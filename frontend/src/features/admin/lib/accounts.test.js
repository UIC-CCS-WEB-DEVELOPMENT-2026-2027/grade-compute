// The words and the address query of the administrator's account list.
import { describe, expect, it } from "vitest";
import { accountsQuery, linkStatusLabel, roleLabel, statusLabel } from "./accounts.js";

describe("admin accounts", () => {
    it("names roles and statuses", () => {
        expect(roleLabel("admin")).toBe("Administrator");
        expect(statusLabel("pending")).toBe("Waiting for approval");
        expect(linkStatusLabel("waiting_for_student")).toBe("Waiting for the student");
        expect(roleLabel("other")).toBe("other");
    });

    it("keeps only the filters that are set", () => {
        expect(accountsQuery({})).toEqual({});
        expect(accountsQuery({ role: "student", search: "  ysa ", page: 2 })).toEqual({
            role: "student",
            search: "ysa",
            page: "2",
        });
        expect(accountsQuery({ status: "deactivated", page: 1 })).toEqual({
            status: "deactivated",
        });
    });
});
