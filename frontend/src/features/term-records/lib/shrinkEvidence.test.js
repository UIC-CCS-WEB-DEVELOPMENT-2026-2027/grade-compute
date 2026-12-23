// @vitest-environment jsdom
// jsdom can't decode images or draw on a canvas, so both are stubbed: the
// tests check what shrinkEvidence asks the browser to do, and how it reads
// the result (F28).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { shrinkEvidence } from "./shrinkEvidence";

const KB = 1024;
let context;
let toDataURL;

function stubImage(width, height) {
    const image = { width, height, close: vi.fn() };
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(image));
    return image;
}

// A JPEG data URL of this many bytes.
const jpegOf = (bytes) => `data:image/jpeg;base64,${"A".repeat(Math.ceil(bytes / 3) * 4)}`;
const photo = (name = "quiz.png", type = "image/png") => new File(["x"], name, { type });

beforeEach(() => {
    context = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context);
    toDataURL = vi
        .spyOn(HTMLCanvasElement.prototype, "toDataURL")
        .mockReturnValue(jpegOf(300 * KB));
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("a photo", () => {
    it.each([
        ["wide", 4000, 3000, 1600, 1200],
        ["tall", 1500, 3000, 800, 1600],
        ["small", 800, 600, 800, 600],
        ["very thin", 5000, 1, 1600, 1],
    ])("%s: %i by %i is drawn at %i by %i", async (_, width, height, toWidth, toHeight) => {
        const image = stubImage(width, height);
        await shrinkEvidence(photo());

        expect(context.drawImage).toHaveBeenCalledWith(image, 0, 0, toWidth, toHeight);
        expect(toDataURL.mock.contexts[0]).toMatchObject({ width: toWidth, height: toHeight });
        expect(image.close).toHaveBeenCalled();
    });

    it("becomes a JPEG, named as one, on white", async () => {
        stubImage(800, 600);
        const result = await shrinkEvidence(photo("my.quiz.png"));

        expect(result).toMatchObject({ ok: true, name: "my.quiz.jpg", type: "image/jpeg" });
        expect(result.dataUrl).toBe(jpegOf(300 * KB));
        expect(context.fillRect).toHaveBeenCalledBefore(context.drawImage);
        expect(toDataURL).toHaveBeenCalledExactlyOnceWith("image/jpeg", 0.85);
    });

    it("loses quality step by step until it is about 500 KB", async () => {
        stubImage(4000, 3000);
        toDataURL.mockImplementation((_, quality) => jpegOf(quality > 0.6 ? 700 * KB : 480 * KB));
        const result = await shrinkEvidence(photo());

        expect(toDataURL.mock.calls.map(([, quality]) => quality)).toEqual([
            0.85, 0.75, 0.65, 0.55,
        ]);
        expect(result.size).toBeLessThanOrEqual(500 * KB);
    });

    it("stops at 0.45, and is refused only over 1 MB", async () => {
        stubImage(4000, 3000);
        toDataURL.mockReturnValue(jpegOf(900 * KB));
        expect((await shrinkEvidence(photo())).ok).toBe(true);
        expect(toDataURL).toHaveBeenLastCalledWith("image/jpeg", 0.45);

        toDataURL.mockReturnValue(jpegOf(1100 * KB));
        expect(await shrinkEvidence(photo())).toEqual({ ok: false, reason: "not-allowed" });
    });

    it("is unreadable when the browser can't open it, such as an iPhone's HEIC", async () => {
        vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new DOMException()));
        for (const file of [photo("a.heic", "image/heic"), photo("a.heic", "")]) {
            expect(await shrinkEvidence(file)).toEqual({ ok: false, reason: "unreadable" });
        }
    });
});

describe("a PDF", () => {
    it.each(["application/pdf", ""])("is sent as it is (type %j)", async (type) => {
        const result = await shrinkEvidence(new File(["%PDF-1.7"], "key.pdf", { type }));

        expect(result).toEqual({
            ok: true,
            name: "key.pdf",
            type: "application/pdf",
            size: 8,
            dataUrl: `data:application/pdf;base64,${btoa("%PDF-1.7")}`,
        });
    });

    it("can be 1 MB, not more", async () => {
        const pdfOf = (size) =>
            new File([new Uint8Array(size)], "key.pdf", { type: "application/pdf" });
        expect((await shrinkEvidence(pdfOf(KB * KB))).ok).toBe(true);
        expect(await shrinkEvidence(pdfOf(KB * KB + 1))).toEqual({
            ok: false,
            reason: "not-allowed",
        });
    });
});

it("takes no other kind of file", async () => {
    const file = new File(["x"], "notes.docx", { type: "application/msword" });
    expect(await shrinkEvidence(file)).toEqual({ ok: false, reason: "not-allowed" });
});
