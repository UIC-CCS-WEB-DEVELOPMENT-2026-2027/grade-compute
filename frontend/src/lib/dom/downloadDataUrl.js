// Saves a file the API sent as a data URL. It goes through a Blob made here,
// because the hosted app's Content-Security-Policy lets the page fetch only
// from itself, and browsers don't open a data URL as a page.
export function downloadDataUrl(dataUrl, name) {
    const [start, base64] = dataUrl.split(",");
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: start.slice(5).split(";")[0] }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    // The browser has started the download by then.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
