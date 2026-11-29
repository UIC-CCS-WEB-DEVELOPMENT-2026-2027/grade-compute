// @vitest-environment jsdom
// The Account fields say what they're for, so browsers and assistive tools
// can fill them in (AX6, WCAG 1.3.5).
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AccountSection } from "./AccountSection";

const PROFILE = {
    fullName: "Ysa Ang",
    studentId: "2026-0004",
    program: "BS Information Technology",
    yearLevel: "2nd Year",
    bio: "",
    email: "ysa@student.edu",
    username: "ysaang",
    profilePicture: "",
};

function renderSection() {
    render(<AccountSection profile={PROFILE} initials="YA" selectedImage="" isEditing />);
}

describe("AccountSection", () => {
    it("gives the name, email and username fields their autocomplete purpose", () => {
        renderSection();

        expect(screen.getByLabelText("Full name").getAttribute("autocomplete")).toBe("name");
        expect(screen.getByLabelText("Email address").getAttribute("autocomplete")).toBe("email");
        expect(screen.getByLabelText("Username").getAttribute("autocomplete")).toBe("username");
    });

    it("leaves the fields with no standard purpose without one", () => {
        renderSection();

        for (const label of ["Student ID", "Program / Course", "Year level", "Short bio"]) {
            expect(screen.getByLabelText(label).hasAttribute("autocomplete")).toBe(false);
        }
    });
});
