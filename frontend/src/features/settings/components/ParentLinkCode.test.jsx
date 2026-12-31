// @vitest-environment jsdom
// The student's link when the QR code's own file can't be downloaded (T-JM-195):
// it is shown only once, so the link and the code must still show.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ParentLinkCode } from "./ParentLinkCode";

vi.mock("./LinkQrCode", () => {
    throw new Error("Failed to fetch dynamically imported module");
});

setupBrowserTests();

it("still shows the link and the code without the QR code", async () => {
    fakeApi({
        "POST /parent-link-codes": () => ({
            status: 201,
            data: { data: { code: "K7M2QX9P", expiresAt: "2026-12-03T02:00:00.000000Z" } },
        }),
    });
    render(<ParentLinkCode />);
    fireEvent.click(screen.getByRole("button", { name: "Create a link" }));

    expect(await screen.findByText("K7M2QX9P")).toBeTruthy();
    expect(screen.getByText(/\/link#code=K7M2QX9P$/)).toBeTruthy();
    await vi.dynamicImportSettled();
    expect(screen.getByText("K7M2QX9P")).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
});
