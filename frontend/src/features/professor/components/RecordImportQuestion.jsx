// The way from the class record into "Import from a file" (spec/roles/professor.md
// §12): unsaved changes are saved or discarded first, so an import never mixes
// with what was typed. The import itself is loaded only when it opens.
import { useRef, useState } from "react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { plural } from "@/features/professor/lib/record";

// changeCount: the record's unsaved changes. onSave() says whether it worked.
// onDiscard(). onContinue() opens the import. onClose(). finalFocus: where the
// focus goes when it closes without opening the import. Render it only while it
// should be open.
export function RecordImportQuestion({
    changeCount,
    onSave,
    onDiscard,
    onContinue,
    onClose,
    finalFocus,
}) {
    const [isSaving, setIsSaving] = useState(false);
    // The words stay while it saves.
    const [count] = useState(changeCount);
    // The import's dialog takes the focus by itself.
    const isGoingOn = useRef(false);

    function goOn() {
        isGoingOn.current = true;
        onClose();
        onContinue();
    }

    async function save() {
        setIsSaving(true);
        if (await onSave()) goOn();
        else onClose();
    }

    return (
        <AlertDialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
            <AlertDialogContent finalFocus={() => (isGoingOn.current ? false : finalFocus())}>
                <AlertDialogHeader>
                    <AlertDialogTitle>Save or discard your changes first.</AlertDialogTitle>
                    <AlertDialogDescription>
                        You have {plural(count, "unsaved change")} in this class record.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="sm:flex-wrap">
                    <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        disabled={isSaving}
                        onClick={() => {
                            onDiscard();
                            goOn();
                        }}
                    >
                        Discard changes
                    </AlertDialogAction>
                    <AlertDialogAction disabled={isSaving} onClick={save}>
                        {isSaving && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {isSaving ? "Saving…" : "Save"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
