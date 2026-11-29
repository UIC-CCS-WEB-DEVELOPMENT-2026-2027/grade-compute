// @vitest-environment jsdom
// The photo part of the Settings hook (T-26): what a chosen file leads to.
// resizePhoto is mocked; its own tests cover the resizing.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resizePhoto } from "@/features/settings/resizePhoto";
import { useGlobalSettings } from "@/features/settings/hooks/useGlobalSettings";

vi.mock("@/features/settings/resizePhoto", () => ({ resizePhoto: vi.fn() }));

async function choose(result, file = new File(["x"], "photo.png", { type: "image/png" })) {
    const rendered = renderHook(() => useGlobalSettings());
    resizePhoto.mockResolvedValue(result);
    await act(() => rendered.result.current.handleImageSelect({ target: { files: [file] } }));
    return rendered.result;
}

beforeEach(() => {
    localStorage.clear();
});

afterEach(() => {
    vi.clearAllMocks();
});

describe("useGlobalSettings: choosing a photo", () => {
    it("keeps the resized photo, and Save photo saves it", async () => {
        const result = await choose({ ok: true, dataUrl: "data:image/jpeg;base64,AAAA" });

        expect(result.current.selectedImage).toBe("data:image/jpeg;base64,AAAA");

        act(() => result.current.saveProfilePicture());

        expect(result.current.profile.profilePicture).toBe("data:image/jpeg;base64,AAAA");
        expect(result.current.statusMessage).toBe("Profile picture saved.");
    });

    it("says when the image couldn't be read", async () => {
        const result = await choose({ ok: false, reason: "unreadable" });

        expect(result.current.statusMessage).toBe("That image couldn't be read. Try another file.");
        expect(result.current.selectedImage).toBe("");
    });

    it("refuses a photo that is still too large", async () => {
        const result = await choose({ ok: false, reason: "too-large" });

        expect(result.current.statusMessage).toBe("This photo is too large.");
        expect(result.current.selectedImage).toBe("");
    });

    it("drops the earlier choice when a later one fails", async () => {
        const result = await choose({ ok: true, dataUrl: "data:image/jpeg;base64,AAAA" });
        resizePhoto.mockResolvedValue({ ok: false, reason: "unreadable" });
        const file = new File(["x"], "broken.png", { type: "image/png" });

        await act(() => result.current.handleImageSelect({ target: { files: [file] } }));
        act(() => result.current.saveProfilePicture());

        expect(result.current.statusMessage).toBe("Choose an image first.");
        expect(result.current.profile.profilePicture).not.toBe("data:image/jpeg;base64,AAAA");
    });

    it("still refuses other file types before resizing", async () => {
        const gif = new File(["x"], "photo.gif", { type: "image/gif" });
        const result = await choose({ ok: true, dataUrl: "unused" }, gif);

        expect(resizePhoto).not.toHaveBeenCalled();
        expect(result.current.statusMessage).toBe("Please choose a JPG, JPEG, or PNG image.");
    });
});
