// Saves a file the API sent as a data URL, which browsers don't open as a page.
import { downloadFile } from "./downloadFile";

export function downloadDataUrl(dataUrl, name) {
    const [start, base64] = dataUrl.split(",");
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    downloadFile(bytes, name, start.slice(5).split(";")[0]);
}
