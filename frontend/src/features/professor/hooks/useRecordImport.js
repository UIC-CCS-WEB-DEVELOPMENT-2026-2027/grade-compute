// Opening "Import from a file" over the class record (spec/roles/professor.md
// §12). Its code, which reads files, is loaded only now.
import { useState } from "react";
import { describeApiError } from "@/services/apiErrors";

// onStatus(text): the record's message. onFail(): the code couldn't be loaded, so
// the focus goes back to the sheet. Returns:
//   ImportDialog   the dialog to draw, or null while it is closed
//   hasFile        it has read a file, so leaving it asks first (setHasFile)
//   isAsking       unsaved changes are to be saved or discarded first
//   start(hasChanges), open(), close(), stopAsking()
export function useRecordImport(onStatus, onFail) {
    const [ImportDialog, setImportDialog] = useState(null);
    const [hasFile, setHasFile] = useState(false);
    const [isAsking, setIsAsking] = useState(false);

    async function open() {
        onStatus("Opening the import…");
        try {
            const loaded = await import("@/features/professor/import/components/ImportDialog");
            setImportDialog(() => loaded.ImportDialog);
            onStatus("");
        } catch {
            onStatus(describeApiError(new Error("The import didn't load.")).message);
            onFail();
        }
    }

    return {
        ImportDialog,
        // The dialog says so a moment after it shows the file, which can be after it
        // was closed.
        hasFile: hasFile && ImportDialog !== null,
        setHasFile,
        isAsking,
        open,
        start: (hasChanges) => (hasChanges ? setIsAsking(true) : open()),
        close: () => {
            setImportDialog(null);
            setHasFile(false);
        },
        stopAsking: () => setIsAsking(false),
    };
}
