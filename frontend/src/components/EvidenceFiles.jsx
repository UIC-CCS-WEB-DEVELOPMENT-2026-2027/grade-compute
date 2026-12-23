// The evidence of a question about a score (F28): a button per file, which
// reads it only then. A photo opens in a viewer; a PDF downloads.
import { useState } from "react";
import { FileTextIcon, ImageIcon } from "lucide-react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { downloadDataUrl } from "@/lib/dom/downloadDataUrl";
import { fetchQuestionFile } from "@/services/questions";

const isPdf = (file) => file.type === "application/pdf";

// files: [{ id, name, type }].
export function EvidenceFiles({ files }) {
    const read = useApiAction((id) => fetchQuestionFile(id));
    const [openingId, setOpeningId] = useState(null);
    const [photo, setPhoto] = useState(null);

    async function open(file) {
        setOpeningId(file.id);
        const { ok, data } = await read.run(file.id);
        if (!ok) return;
        if (isPdf(file)) {
            // The name is the student's, so what is saved is always a .pdf.
            const name = /\.pdf$/i.test(data.name) ? data.name : `${data.name}.pdf`;
            downloadDataUrl(data.dataUrl, name);
        } else {
            setPhoto(data);
        }
    }

    return (
        <div className="flex flex-col gap-2">
            <ul aria-label="Evidence" className="m-0 flex list-none flex-wrap gap-2 p-0">
                {files.map((file) => {
                    const isOpening = read.pending && openingId === file.id;
                    const Icon = isPdf(file) ? FileTextIcon : ImageIcon;
                    return (
                        <li key={file.id} className="max-w-full">
                            <Button
                                type="button"
                                variant="outline"
                                className="max-w-full"
                                disabled={read.pending}
                                aria-label={`${isPdf(file) ? "Download" : "Open"} ${file.name}`}
                                onClick={() => open(file)}
                            >
                                {isOpening ? (
                                    <Spinner data-icon="inline-start" aria-hidden="true" />
                                ) : (
                                    <Icon data-icon="inline-start" aria-hidden="true" />
                                )}
                                <span className="truncate">{file.name}</span>
                            </Button>
                        </li>
                    );
                })}
            </ul>
            <ServerStartingNotice show={read.isSlow} className="m-0" />
            {read.error && (
                <p role="alert" className="m-0 type-small text-destructive">
                    {read.error.message}
                </p>
            )}
            {photo && (
                <Dialog open onOpenChange={(isOpen) => !isOpen && setPhoto(null)}>
                    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
                        <DialogHeader className="pr-10">
                            <DialogTitle className="wrap-anywhere">{photo.name}</DialogTitle>
                        </DialogHeader>
                        <img
                            src={photo.dataUrl}
                            alt={`Evidence: ${photo.name}`}
                            className="mx-auto block h-auto max-w-full"
                        />
                    </DialogContent>
                </Dialog>
            )}
        </div>
    );
}
