// @vitest-environment jsdom
// The questions about consent (F31, T-JM-128).
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { NO_CONSENT } from "@/lib/consent";
import { setupBrowserTests } from "@/test/browser.js";
import { ConsentFields } from "./ConsentFields";

setupBrowserTests();

const BOX = /I have read the Privacy Notice.* and agree to it\./;
const PARENT_EMAIL = "Your parent's or guardian's email";

function Form(props) {
    const [values, setValues] = useState(NO_CONSENT);
    return (
        <MemoryRouter>
            <ConsentFields
                values={values}
                onChange={(changes) => setValues((all) => ({ ...all, ...changes }))}
                errors={{}}
                {...props}
            />
        </MemoryRouter>
    );
}

const box = () => screen.queryByRole("checkbox", { name: BOX });
const choose = (name) => fireEvent.click(screen.getByRole("radio", { name }));

describe("ConsentFields", () => {
    it("asks a student's age with nothing chosen or ticked", () => {
        render(<Form isStudent />);
        expect(screen.getByRole("radiogroup", { name: "How old are you?" })).toBeTruthy();
        for (const name of ["18 or older", "Under 18"]) {
            expect(screen.getByRole("radio", { name }).getAttribute("aria-checked")).toBe("false");
        }
        expect(box().getAttribute("aria-checked")).toBe("false");
        expect(screen.queryByLabelText(PARENT_EMAIL)).toBeNull();
    });

    it("asks a parent or a professor only for the box", () => {
        render(<Form isStudent={false} />);
        expect(screen.queryByRole("radiogroup")).toBeNull();
        fireEvent.click(box());
        expect(box().getAttribute("aria-checked")).toBe("true");
    });

    it("asks for a parent's email under 18, in the box's place", () => {
        render(<Form isStudent />);
        choose("Under 18");
        expect(box()).toBeNull();
        const email = screen.getByLabelText(PARENT_EMAIL);
        fireEvent.change(email, { target: { value: "rosa@example.com" } });
        expect(email.value).toBe("rosa@example.com");
        expect(
            screen.getByText("We'll ask them to agree before you can use CompUGrade."),
        ).toBeTruthy();

        choose("18 or older");
        expect(screen.queryByLabelText(PARENT_EMAIL)).toBeNull();
        expect(box()).toBeTruthy();
    });

    it("says at once that this site can't ask a parent", () => {
        render(<Form isStudent canSendEmails={false} />);
        choose("Under 18");
        expect(
            screen.getByText(
                "This site can't send emails, so it can't ask your parent or guardian.",
            ),
        ).toBeTruthy();
    });

    it("opens the notice in a new tab, so nothing typed is lost", () => {
        render(<Form isStudent />);
        const link = screen.getByRole("link", { name: /Privacy Notice/ });
        expect(link.getAttribute("href")).toBe("/privacy");
        expect(link.getAttribute("target")).toBe("_blank");
        expect(link.textContent).toContain("opens in a new tab");
    });

    it("ties each error to its question", () => {
        const errors = { isMinor: "Choose one.", privacyAccepted: "Tick this box." };
        const { rerender } = render(<Form isStudent errors={errors} />);
        const describedBy = (element) =>
            document.getElementById(element.getAttribute("aria-describedby")).textContent;
        const group = screen.getByRole("radiogroup");
        expect(describedBy(group)).toBe("Choose one.");
        expect(box().getAttribute("aria-invalid")).toBe("true");
        expect(describedBy(box())).toBe("Tick this box.");

        choose("Under 18");
        rerender(<Form isStudent errors={{ parentEmail: "Email is required." }} />);
        const email = screen.getByLabelText(PARENT_EMAIL);
        expect(email.getAttribute("aria-invalid")).toBe("true");
        expect(describedBy(email)).toBe("Email is required.");
    });
});
