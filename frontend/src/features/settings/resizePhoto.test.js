// @vitest-environment jsdom
// jsdom can't decode images or draw on a canvas, so both are stubbed: the
// tests check what resizePhoto asks the browser to do, and how it reads the
// result.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resizePhoto } from "@/features/settings/resizePhoto";

const LIMIT = 300 * 1024;

let context;
let toDataURL;

function stubImage(width, height) {
    const image = { width, height, close: vi.fn() };
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(image));
    return image;
}

beforeEach(() => {
    context = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context);
    toDataURL = vi
        .spyOn(HTMLCanvasElement.prototype, "toDataURL")
        .mockReturnValue("data:image/jpeg;base64,AAAA");
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("resizePhoto", () => {
    it("draws the centred square of a wide photo at 256 by 256 px, as a JPEG", async () => {
        const image = stubImage(400, 200);
        const file = new File(["x"], "photo.png", { type: "image/png" });

        const result = await resizePhoto(file);

        expect(createImageBitmap).toHaveBeenCalledWith(file);
        expect(context.drawImage).toHaveBeenCalledWith(image, 100, 0, 200, 200, 0, 0, 256, 256);
        expect(toDataURL).toHaveBeenCalledWith("image/jpeg", expect.any(Number));
        expect(toDataURL.mock.contexts[0]).toMatchObject({ width: 256, height: 256 });
        expect(image.close).toHaveBeenCalled();
        expect(result).toEqual({ ok: true, dataUrl: "data:image/jpeg;base64,AAAA" });
    });

    it("draws the centred square of a tall photo", async () => {
        const image = stubImage(300, 900);

        await resizePhoto(new File(["x"], "photo.jpg", { type: "image/jpeg" }));

        expect(context.drawImage).toHaveBeenCalledWith(image, 0, 300, 300, 300, 0, 0, 256, 256);
    });

    it("fills the background first, so a transparent PNG doesn't turn black", async () => {
        stubImage(256, 256);

        await resizePhoto(new File(["x"], "photo.png", { type: "image/png" }));

        expect(context.fillRect).toHaveBeenCalledWith(0, 0, 256, 256);
        expect(context.fillRect.mock.invocationCallOrder[0]).toBeLessThan(
            context.drawImage.mock.invocationCallOrder[0],
        );
    });

    it("reports a file the browser can't decode as unreadable", async () => {
        vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new DOMException()));

        const result = await resizePhoto(new File(["not an image"], "photo.png"));

        expect(result).toEqual({ ok: false, reason: "unreadable" });
        expect(context.drawImage).not.toHaveBeenCalled();
    });

    it("reports unreadable when the canvas can't be drawn on", async () => {
        const image = stubImage(256, 256);
        HTMLCanvasElement.prototype.getContext.mockReturnValue(null);

        const result = await resizePhoto(new File(["x"], "photo.png"));

        expect(result).toEqual({ ok: false, reason: "unreadable" });
        expect(image.close).toHaveBeenCalled();
    });

    it("refuses a resized photo still over 300 KB, and keeps one at the limit", async () => {
        stubImage(256, 256);
        const file = new File(["x"], "photo.png");

        toDataURL.mockReturnValue("d".repeat(LIMIT + 1));
        expect(await resizePhoto(file)).toEqual({ ok: false, reason: "too-large" });

        toDataURL.mockReturnValue("d".repeat(LIMIT));
        expect(await resizePhoto(file)).toEqual({ ok: true, dataUrl: "d".repeat(LIMIT) });
    });
});
