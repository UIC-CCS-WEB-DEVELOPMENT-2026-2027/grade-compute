// Gets a chosen file ready to send as evidence (F28). A photo is drawn again
// with its longest side at most 1600 px and saved as a JPEG of about 500 KB,
// which also leaves out what the camera stored with it, such as where it was
// taken. A PDF is sent as it is, up to 1 MB. Resolves to { ok: true, name,
// type, size, dataUrl }, or to { ok: false, reason }:
//   "unreadable"  the browser can't open the photo
//   "not-allowed" another kind of file, or one over 1 MB (the API's limit)
const MAX_BYTES = 1024 * 1024;
const PHOTO_SIDE = 1600;
const PHOTO_BYTES = 500 * 1024;
const QUALITIES = [0.85, 0.75, 0.65, 0.55, 0.45];
// JPEG has no transparency, so a transparent PNG is flattened onto white. This
// is pixel data in the saved image, not a UI colour.
const JPEG_BACKGROUND = "#ffffff";
const PDF = "application/pdf";

function bytesOf(dataUrl) {
    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    return (base64.length * 3) / 4 - (base64.match(/=*$/)?.[0].length ?? 0);
}

function readAsDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

async function readPdf(file) {
    if (file.size > MAX_BYTES) return { ok: false, reason: "not-allowed" };
    try {
        // Some systems don't know a file's type; the API checks its content.
        const dataUrl = await readAsDataUrl(new Blob([file], { type: PDF }));
        return { ok: true, name: file.name, type: PDF, size: file.size, dataUrl };
    } catch {
        return { ok: false, reason: "not-allowed" };
    }
}

export async function shrinkEvidence(file) {
    if (file.type === PDF || (!file.type && /\.pdf$/i.test(file.name))) return readPdf(file);
    if (file.type && !file.type.startsWith("image/")) return { ok: false, reason: "not-allowed" };

    let image;
    try {
        image = await createImageBitmap(file);
    } catch {
        return { ok: false, reason: "unreadable" };
    }

    const scale = Math.min(1, PHOTO_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) {
        image.close();
        return { ok: false, reason: "unreadable" };
    }
    context.fillStyle = JPEG_BACKGROUND;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();

    let dataUrl;
    for (const quality of QUALITIES) {
        dataUrl = canvas.toDataURL("image/jpeg", quality);
        if (bytesOf(dataUrl) <= PHOTO_BYTES) break;
    }
    const size = bytesOf(dataUrl);
    if (size > MAX_BYTES) return { ok: false, reason: "not-allowed" };
    const name = `${file.name.replace(/\.[^.]*$/, "")}.jpg`;
    return { ok: true, name, type: "image/jpeg", size, dataUrl };
}
