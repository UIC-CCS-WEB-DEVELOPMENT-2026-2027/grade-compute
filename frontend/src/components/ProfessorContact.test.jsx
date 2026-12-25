// @vitest-environment jsdom
// A professor's email and "Not verified" under their name (F3, T-JM-171).
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { clearDisplayPreferences, setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { setupBrowserTests } from "@/test/browser.js";
import { ProfessorContact } from "./ProfessorContact";

setupBrowserTests();
afterEach(() => clearDisplayPreferences());

const show = (professorVerified, props = {}) =>
    render(
        <ProfessorContact
            of={{ professorEmail: "maria@faculty.edu", professorVerified }}
            {...props}
        />,
    ).container.textContent;

const meaning = (who) =>
    `CompUGrade hasn't confirmed that this person is a ${who}. If you don't know this email, ask your school.`;

describe("ProfessorContact", () => {
    it("explains the badge of a professor who isn't verified", () => {
        expect(show(false)).toBe(`maria@faculty.eduNot verified${meaning("professor")}`);
    });

    it("says teacher in Simple view", () => {
        setDisplayPreferences({ view: "simple" });
        show(false);
        expect(screen.getByText(meaning("teacher"))).toBeTruthy();
    });

    it("shows only the badge in a list", () => {
        expect(show(false, { isShort: true })).toBe("maria@faculty.eduNot verified");
    });

    it("shows only the email once they are verified, or before the API says so", () => {
        expect(show(true)).toBe("maria@faculty.edu");
        expect(show(undefined)).toBe("maria@faculty.edu");
    });

    it("shows nothing for a student's own subject", () => {
        const { container } = render(
            <ProfessorContact of={{ professorEmail: null, professorVerified: null }} />,
        );
        expect(container.innerHTML).toBe("");
    });
});
