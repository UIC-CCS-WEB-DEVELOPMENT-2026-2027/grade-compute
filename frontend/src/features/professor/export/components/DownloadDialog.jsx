// "Download as Excel" in the class record (spec/roles/professor.md §12): which
// sheets, what the file holds, and what happens to changes that aren't saved yet.
import { useEffect, useEffectEvent, useId, useState } from "react";
import { DialogEyebrowTitle } from "@/components/DialogEyebrowTitle";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
} from "@/components/ui/dialog";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { plural } from "@/features/professor/lib/record";
import { downloadFile } from "@/lib/dom/downloadFile";
import { describeApiError } from "@/services/apiErrors";

const EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const ALL = "all";
const OLD_BROWSER = "This browser can't make the file. Update it, or use another browser.";

// saved: the record as it is saved now (buildRecordWorkbook). term: the term shown
// ({ key, label }), or null when there is nothing to choose: on the Summary, or
// with one period. itemsBelow: where the record shows the Number of items row.
// changeCount: the record's unsaved changes. canSave: they can be saved. onSave()
// says whether it worked. onDone(name): the file's name. onClose(). finalFocus:
// where the focus goes when it closes. Render it only while it should be open.
export function DownloadDialog({
    saved,
    term,
    itemsBelow,
    changeCount,
    canSave,
    onSave,
    onDone,
    onClose,
    finalFocus,
}) {
    const id = useId();
    const [sheets, setSheets] = useState(ALL);
    // "saving", then "making", or null while it asks.
    const [step, setStep] = useState(null);
    const [error, setError] = useState("");
    // The words stay while it saves.
    const [count] = useState(changeCount);

    async function saveFirst() {
        setStep("saving");
        if (await onSave()) setStep("making");
        else onClose();
    }

    const make = useEffectEvent(() =>
        import("@/features/professor/export/lib/makeRecordFile")
            .then(({ makeRecordFile }) =>
                makeRecordFile(saved, { term: sheets === ALL ? null : sheets, itemsBelow }),
            )
            .then(
                ({ name, bytes }) => {
                    downloadFile(bytes, name, EXCEL);
                    onDone(name);
                    onClose();
                },
                (problem) => {
                    const isOld = typeof CompressionStream === "undefined";
                    setError(isOld ? OLD_BROWSER : describeApiError(problem).message);
                    setStep(null);
                },
            ),
    );
    // It starts once what was just saved has arrived in "saved".
    useEffect(() => {
        if (step === "making") make();
    }, [step]);

    function download() {
        setError("");
        setStep("making");
    }

    const isBusy = step !== null;
    const busyLabel = (
        <>
            <Spinner data-icon="inline-start" aria-hidden="true" />
            {step === "saving" ? "Saving…" : "Preparing…"}
        </>
    );
    const asksToSave = count > 0 && canSave;
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !isBusy) onClose();
            }}
        >
            <DialogContent
                finalFocus={finalFocus}
                className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
            >
                <DialogHeader className="pr-10">
                    <DialogEyebrowTitle eyebrow="Download as Excel">
                        Download the class record
                    </DialogEyebrowTitle>
                    <DialogDescription>It opens in Excel and Google Sheets.</DialogDescription>
                </DialogHeader>
                {term && (
                    <FieldSet className="m-0 min-w-0 gap-2 border-0 p-0" disabled={isBusy}>
                        <FieldLegend
                            id={`${id}-sheets`}
                            variant="label"
                            className="text-foreground"
                        >
                            Which sheets?
                        </FieldLegend>
                        <RadioGroup
                            aria-labelledby={`${id}-sheets`}
                            value={sheets}
                            onValueChange={setSheets}
                            disabled={isBusy}
                        >
                            {[
                                [ALL, "All terms and the Summary"],
                                [term.key, `Only ${term.label}`],
                            ].map(([value, label]) => (
                                <Label
                                    key={value}
                                    className="min-h-11 cursor-pointer gap-3 rounded-md border border-input bg-card px-3 py-2 font-normal has-data-checked:border-primary has-data-checked:bg-secondary"
                                >
                                    <RadioGroupItem value={value} />
                                    <span className="leading-snug text-foreground">{label}</span>
                                </Label>
                            ))}
                        </RadioGroup>
                    </FieldSet>
                )}
                <p className="m-0 text-foreground">
                    This file has your students' names and grades. Keep it somewhere safe.
                </p>
                {count > 0 && (
                    <p className="m-0 font-semibold text-foreground">
                        You have {plural(count, "unsaved change")}. The file has only what is saved.
                    </p>
                )}
                {error && (
                    <p role="alert" className="m-0 text-destructive">
                        {error}
                    </p>
                )}
                <DialogFooter className="sm:flex-wrap">
                    <DialogClose disabled={isBusy} render={<Button variant="outline" />}>
                        Cancel
                    </DialogClose>
                    <Button
                        variant={asksToSave ? "outline" : "default"}
                        disabled={isBusy}
                        onClick={download}
                    >
                        {isBusy && !asksToSave
                            ? busyLabel
                            : count > 0
                              ? "Download without them"
                              : "Download"}
                    </Button>
                    {asksToSave && (
                        <Button disabled={isBusy} onClick={saveFirst}>
                            {isBusy ? busyLabel : "Save and download"}
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
