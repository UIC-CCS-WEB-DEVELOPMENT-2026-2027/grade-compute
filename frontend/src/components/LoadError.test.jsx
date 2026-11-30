// @vitest-environment jsdom
// F23's "couldn't load" state and the "Starting the server…" notice.
import { fireEvent, render, screen } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it, vi } from "vitest";
import { setupBrowserTests } from "@/test/browser";
import { LoadError } from "./LoadError.jsx";
import { ServerStartingNotice } from "./ServerStartingNotice.jsx";

setupBrowserTests();

describe("LoadError", () => {
    it("names what didn't load and offers Try again", () => {
        const onRetry = vi.fn();
        const error = new axios.AxiosError("Network Error", "ERR_NETWORK");
        render(<LoadError what="Your subjects" error={error} onRetry={onRetry} />);

        expect(screen.getByText("Your subjects couldn't be loaded")).toBeTruthy();
        expect(
            screen.getByText("CompUGrade can't be reached. Check your connection and try again."),
        ).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it("uses the API's message for the status when it has one", () => {
        const error = new axios.AxiosError("Failed", "ERR_BAD_RESPONSE", {}, null, {
            status: 500,
            data: { message: "Server Error" },
        });
        render(<LoadError what="Your rules" error={error} onRetry={() => {}} />);
        expect(screen.getByText("Something went wrong on our side. Try again.")).toBeTruthy();
    });

    it("falls back to F23's description", () => {
        render(<LoadError what="Your rules" error={null} onRetry={() => {}} />);
        expect(screen.getByText("Check your connection and try again.")).toBeTruthy();
    });
});

describe("ServerStartingNotice", () => {
    it("keeps an empty status area until the request is slow", () => {
        const { rerender } = render(<ServerStartingNotice show={false} />);
        expect(screen.getByRole("status").textContent).toBe("");

        rerender(<ServerStartingNotice show />);
        expect(screen.getByRole("status").textContent).toBe(
            "Starting the server… This can take up to a minute.",
        );
    });
});
