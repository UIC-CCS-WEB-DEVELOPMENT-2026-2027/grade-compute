// @vitest-environment jsdom
// The Account fields say what they're for, so browsers and assistive tools
// can fill them in (AX6, WCAG 1.3.5). Only a student has the student fields,
// and only students and parents can delete their account (T-JM-62).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AccountActionsSection } from "./AccountActionsSection";
import { AccountSection } from "./AccountSection";
import { ProfileSection } from "./ProfileSection";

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

afterEach(cleanup);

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

    it("leaves out the student fields for other roles", () => {
        render(
            <AccountSection
                role="professor"
                profile={PROFILE}
                initials="YA"
                selectedImage=""
                isEditing
            />,
        );

        expect(screen.getByLabelText("Full name")).toBeTruthy();
        for (const label of ["Student ID", "Program / Course", "Year level"]) {
            expect(screen.queryByLabelText(label)).toBeNull();
        }
    });
});

describe("ProfileSection", () => {
    it("names a student's details and badge", () => {
        render(<ProfileSection profile={PROFILE} initials="YA" />);

        expect(screen.getByText("Student")).toBeTruthy();
        expect(screen.getByText("2026-0004")).toBeTruthy();
    });

    it("shows another role's badge without the student's details", () => {
        render(<ProfileSection profile={PROFILE} initials="YA" role="admin" />);

        expect(screen.getByText("Administrator")).toBeTruthy();
        expect(screen.queryByText("Student ID")).toBeNull();
    });
});

describe("AccountActionsSection", () => {
    it("offers Delete my account only where the account may delete itself", () => {
        const { rerender } = render(<AccountActionsSection />);
        expect(screen.getByText("Delete my account")).toBeTruthy();

        rerender(<AccountActionsSection canDelete={false} />);
        expect(screen.queryByText("Delete my account")).toBeNull();
        expect(screen.getByRole("button", { name: "Log Out" })).toBeTruthy();
    });
});
