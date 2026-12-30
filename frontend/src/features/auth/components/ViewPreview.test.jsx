// @vitest-environment jsdom
// The previews of Standard and Simple view when a student creates an account
// (spec/features.md F29, T-JM-183): each shows its own screen's words, and
// both are pictures, with nothing to press or to hear.
import { cleanup, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { setupBrowserTests } from "@/test/browser.js";
import { ViewPicture } from "./ViewPicture";
import { ViewPreview } from "./ViewPreview";

setupBrowserTests();

describe("ViewPreview", () => {
    it("shows the Student Hub for Standard", () => {
        render(<ViewPreview view="standard" />);
        expect(screen.getByText("Charts and every detail")).toBeTruthy();
        expect(screen.getByText("Student Overview")).toBeTruthy();
        expect(screen.getByText("Prelim Grade History")).toBeTruthy();
        expect(screen.getByText("Below passing")).toBeTruthy();
        expect(screen.queryByText("Your next step")).toBeNull();
    });

    it("shows Home for Simple", () => {
        render(<ViewPreview view="simple" />);
        expect(screen.getByText("Bigger text, one thing at a time")).toBeTruthy();
        expect(screen.getByText("Hi, Ana!")).toBeTruthy();
        expect(screen.getByText("Algebra needs a little help.")).toBeTruthy();
        expect(screen.getByText("Doing well")).toBeTruthy();
        expect(screen.queryByText("Student Overview")).toBeNull();
    });

    it.each([
        ["ViewPreview", ViewPreview],
        ["ViewPicture", ViewPicture],
    ])("%s is a picture: hidden from screen readers, with nothing to press", (name, Picture) => {
        for (const view of ["standard", "simple"]) {
            const { container } = render(<Picture view={view} />);
            expect(container.firstElementChild.getAttribute("aria-hidden")).toBe("true");
            expect(container.querySelector("a, button, input, [tabindex]")).toBeNull();
            cleanup();
        }
    });
});

describe("ViewPicture", () => {
    it("has no words", () => {
        const { container } = render(
            <>
                <ViewPicture view="standard" />
                <ViewPicture view="simple" />
            </>,
        );
        expect(container.querySelectorAll("svg")).toHaveLength(2);
        expect(container.textContent).toBe("");
    });
});
