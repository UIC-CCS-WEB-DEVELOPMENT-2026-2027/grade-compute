// Opening "Import from a file" over the class record (spec/roles/professor.md
// §12). Its code, which reads files, is loaded only now.
import { useEffect, useEffectEvent, useState } from "react";
import { forgetImport } from "@/features/professor/import/lib/pendingImport";
import { describeApiError } from "@/services/apiErrors";

const loadDialog = () => import("@/features/professor/import/components/ImportDialog");

// onStatus(text): the record's message. onFail(): the code couldn't be loaded, so
// the focus goes back to the sheet. resumed: an import to go on with after making a
// rule from its file (pendingImport.js), which opens by itself, or null. Returns:
//   ImportDialog   the dialog to draw, or null while it is closed
//   held           what it goes on with, or null
//   hasFile        it has read a file, so leaving it asks first (setHasFile)
//   isAsking       unsaved changes are to be saved or discarded first
//   start(hasChanges), open(), close(), stopAsking()
export function useRecordImport(onStatus, onFail, resumed = null) {
    const [ImportDialog, setImportDialog] = useState(null);
    const [held, setHeld] = useState(resumed);
    const [hasFile, setHasFile] = useState(false);
    const [isAsking, setIsAsking] = useState(false);

    function show(loaded) {
        setImportDialog(() => loaded.ImportDialog);
        onStatus("");
    }

    function fail() {
        onStatus(describeApiError(new Error("The import didn't load.")).message);
        onFail();
    }

    const resume = useEffectEvent(() => {
        if (held) loadDialog().then(show, fail);
    });
    useEffect(() => resume(), []);

    function open() {
        onStatus("Opening the import…");
        return loadDialog().then(show, fail);
    }

    return {
        ImportDialog,
        held,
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
            setHeld(null);
            forgetImport();
        },
        stopAsking: () => setIsAsking(false),
    };
}
