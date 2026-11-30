// @vitest-environment jsdom
// The shared empty state (F23, T-JM-20): the fact, one sentence, and the
// next step as a button.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { InboxIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "./EmptyState";

afterEach(cleanup);

describe("EmptyState", () => {
    it("shows the title, the description and the next step", () => {
        render(
            <EmptyState
                title="No subjects yet"
                description="Add the subjects you're taking this semester to track their grades."
                actions={<Button>Add subject</Button>}
            />,
        );

        expect(screen.getByText("No subjects yet")).toBeTruthy();
        expect(
            screen.getByText("Add the subjects you're taking this semester to track their grades."),
        ).toBeTruthy();
        expect(screen.getByRole("button", { name: "Add subject" })).toBeTruthy();
    });

    it("leaves out the button row when there is no next step", () => {
        const { container } = render(
            <EmptyState
                title="No updates yet"
                description="Your professors' posted grades will show here."
            />,
        );

        expect(container.querySelector('[data-slot="empty-content"]')).toBeNull();
    });

    it("hides the icon from screen readers", () => {
        const { container } = render(<EmptyState title="No rules yet" icon={InboxIcon} />);

        const icon = container.querySelector('[data-slot="empty-icon"] svg');
        expect(icon.getAttribute("aria-hidden")).toBe("true");
    });
});
