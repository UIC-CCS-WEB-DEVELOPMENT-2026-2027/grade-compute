// Saves a file the page made. It goes through a Blob, because the hosted app's
// Content-Security-Policy lets the page fetch only from itself.
export function downloadFile(content, name, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    // The browser has started the download by then.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
