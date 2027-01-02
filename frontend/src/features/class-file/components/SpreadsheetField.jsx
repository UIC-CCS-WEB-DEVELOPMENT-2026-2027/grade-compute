// Where a professor chooses their class record file: an Excel file, or a Google
// Sheets one downloaded as Excel (spec/roles/professor.md §12). The file is read
// in the browser and never uploaded.
import { useEffect, useId, useRef } from "react";
import { FileSpreadsheetIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Field, FieldDescription, FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

// fileName: the chosen file's, or "". onChoose(file). isReading: it is being read.
// error: why it couldn't be, or "".
export function SpreadsheetField({ fileName, onChoose, isReading, error }) {
    const id = useId();
    const input = useRef(null);
    const wasReading = useRef(false);

    // The field can't hold the focus while a file is read.
    useEffect(() => {
        const isDone = wasReading.current && !isReading;
        wasReading.current = isReading;
        if (isDone && document.activeElement === document.body) input.current.focus();
    }, [isReading]);

    function choose(event) {
        const [file] = event.target.files;
        // The same file can be chosen again after it was changed.
        event.target.value = "";
        if (file) onChoose(file);
    }

    return (
        <Field data-invalid={Boolean(error)}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {/* A real file input fills the button, as for the profile photo. */}
                <label
                    className={cn(
                        buttonVariants({ variant: "outline" }),
                        "relative cursor-pointer overflow-hidden bg-card text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring",
                    )}
                >
                    <input
                        ref={input}
                        type="file"
                        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        aria-label={fileName ? "Choose another file" : "Choose a file"}
                        aria-describedby={error ? `${id}-error ${id}-help` : `${id}-help`}
                        aria-invalid={Boolean(error)}
                        disabled={isReading}
                        onChange={choose}
                        className="absolute inset-0 cursor-pointer opacity-0"
                    />
                    {isReading ? (
                        <Spinner data-icon="inline-start" aria-hidden="true" />
                    ) : (
                        <FileSpreadsheetIcon data-icon="inline-start" aria-hidden="true" />
                    )}
                    {isReading
                        ? "Reading the file…"
                        : fileName
                          ? "Choose another file"
                          : "Choose a file"}
                </label>
                {fileName && (
                    <span className="min-w-0 type-small font-semibold wrap-anywhere text-foreground">
                        {fileName}
                    </span>
                )}
            </div>
            <FieldDescription id={`${id}-help`}>
                An Excel file (.xlsx), up to 5 MB. In Google Sheets, choose File, Download,
                Microsoft Excel (.xlsx).
            </FieldDescription>
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}
