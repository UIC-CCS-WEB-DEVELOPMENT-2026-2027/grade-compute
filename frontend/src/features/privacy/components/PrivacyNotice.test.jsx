// @vitest-environment jsdom
// The Privacy Notice on screen (F31, T-JM-128).
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { setupBrowserTests } from "@/test/browser.js";
import { NoticeSummary } from "./NoticeSummary";
import { PrivacyNotice } from "./PrivacyNotice";

setupBrowserTests();

describe("the Privacy Notice", () => {
    it("has a heading for each part, to find one by", () => {
        render(<PrivacyNotice />);
        const headings = screen.getAllByRole("heading").map((heading) => heading.textContent);
        expect(headings).toContain("What we keep");
        expect(headings).toContain("If you are under 18.");
        expect(headings).toContain("What you can do");
    });

    it("shows bold words without their signs", () => {
        const { container } = render(<PrivacyNotice />);
        expect(container.textContent).not.toContain("**");
        expect(screen.getByText("Your professors:").tagName).toBe("STRONG");
    });

    it("has the day it went live, and nothing left to fill in", () => {
        const { container } = render(<PrivacyNotice />);
        screen.getByText("Version 1, December 31, 2026");
        expect(container.querySelectorAll("mark")).toHaveLength(0);
        expect(container.textContent).not.toMatch(/[[\]]/);
    });
});

describe("the short version", () => {
    it("shows the five lines, and the whole notice when it is opened", () => {
        render(<NoticeSummary />);
        const short = screen.getByRole("list", { name: "In short" });
        expect(within(short).getAllByRole("listitem")).toHaveLength(5);
        expect(screen.queryByText("Why we keep it.")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Read the whole Privacy Notice" }));
        expect(screen.getByText("Why we keep it.")).toBeTruthy();
    });
});
