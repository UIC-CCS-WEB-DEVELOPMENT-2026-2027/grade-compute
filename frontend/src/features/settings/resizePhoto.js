// Shrinks a chosen profile photo before it is saved (T-26): the largest
// centred square of the image, drawn at 256 by 256 px and saved as a JPEG data
// URL. Resolves to { ok: true, dataUrl }, or to { ok: false, reason } with
// reason "unreadable" (the browser can't decode the file) or "too-large" (the
// data URL is still over 300 KB, the limit the back end keeps too:
// spec/data-model.md §5, profiles.photo).
const PHOTO_SIZE = 256;
const PHOTO_MAX_LENGTH = 300 * 1024;
const JPEG_QUALITY = 0.85;
// JPEG has no transparency, so a transparent PNG is flattened onto white. This
// is pixel data in the saved image, not a UI colour.
const JPEG_BACKGROUND = "#ffffff";

export async function resizePhoto(file) {
    let image;
    try {
        image = await createImageBitmap(file);
    } catch {
        return { ok: false, reason: "unreadable" };
    }

    const canvas = document.createElement("canvas");
    canvas.width = PHOTO_SIZE;
    canvas.height = PHOTO_SIZE;
    const context = canvas.getContext("2d");
    if (!context) {
        image.close();
        return { ok: false, reason: "unreadable" };
    }

    const side = Math.min(image.width, image.height);
    const left = (image.width - side) / 2;
    const top = (image.height - side) / 2;
    context.fillStyle = JPEG_BACKGROUND;
    context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
    context.drawImage(image, left, top, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    image.close();

    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    if (dataUrl.length > PHOTO_MAX_LENGTH) return { ok: false, reason: "too-large" };
    return { ok: true, dataUrl };
}
