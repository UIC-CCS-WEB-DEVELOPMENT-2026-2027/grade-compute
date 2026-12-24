// @vitest-environment jsdom
// The line a page shows when it couldn't refresh what is on screen
// (spec/api.md §6, T-JM-127).
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useApiData } from "@/hooks/useApiData";
import { notifyDataChanged } from "@/services/api";
import { setupBrowserTests } from "@/test/browser.js";
import { StaleNotice } from "./StaleNotice";

setupBrowserTests();

function Page({ load }) {
    const { data } = useApiData(["enrolments"], load);
    return (
        <>
            <StaleNotice />
            <p>{data}</p>
        </>
    );
}

describe("StaleNotice", () => {
    it("shows only after a failed refresh, and goes once Try again works", async () => {
        const load = vi
            .fn()
            .mockResolvedValueOnce("old grades")
            .mockRejectedValueOnce(new Error("429"))
            .mockResolvedValueOnce("new grades");
        render(<Page load={load} />);
        await act(async () => {});
        expect(screen.queryByText("This page may be out of date.")).toBeNull();

        await act(async () => notifyDataChanged());
        expect(screen.getByRole("status").textContent).toContain("This page may be out of date.");
        expect(screen.getByText("old grades")).toBeTruthy();

        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
        expect(screen.getByText("new grades")).toBeTruthy();
        expect(screen.queryByText("This page may be out of date.")).toBeNull();
    });
});
