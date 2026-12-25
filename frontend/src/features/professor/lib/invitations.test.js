import { describe, expect, it } from "vitest";
import { countEmails, countInvitations, parseEmails } from "./invitations";

describe("parseEmails", () => {
    it.each([
        ["a column of a spreadsheet", "ana@x.edu\r\nben@x.edu\r\n", ["ana@x.edu", "ben@x.edu"]],
        ["commas, semicolons and spaces", "a@x.edu, b@x.edu;c@x.edu d@x.edu\te@x.edu", 5],
        ["names with addresses", "Ana Cruz <ana@x.edu>, Ben Cruz <ben@x.edu>", 2],
        ["a last name first", '"Cruz, Ana" <ana@x.edu>; Reyes, Ben <ben@x.edu>', 2],
        ["a plain one before a name", "a@x.edu, Ana Cruz <ana@x.edu> b@x.edu", 3],
        ["repeated ones, in any case", "ANA@x.edu ana@X.edu\nana@x.edu", ["ana@x.edu"]],
        ["words that aren't emails", "ana@x.edu ben", ["ana@x.edu", "ben"]],
        ["quotes and brackets around one", "'ana@x.edu' (ben@x.edu)", ["ana@x.edu", "ben@x.edu"]],
        ["nothing", " \n , ; ", []],
    ])("reads %s", (_, text, expected) => {
        const emails = parseEmails(text);
        if (Array.isArray(expected)) expect(emails).toEqual(expected);
        else {
            expect(emails).toHaveLength(expected);
            expect(emails.every((email) => /^[a-z]+@x\.edu$/.test(email))).toBe(true);
        }
    });
});

it("counts in words", () => {
    expect([countEmails(1), countEmails(38)]).toEqual(["1 email", "38 emails"]);
    expect([countInvitations(1), countInvitations(38)]).toEqual(["1 invitation", "38 invitations"]);
});
