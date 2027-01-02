// "Show where things are" (spec/roles/professor.md §12): for a class record file
// whose layout the app can't read by itself, or reads wrongly. The professor sees
// their sheet and points at the names, the scores, the highest scores and the
// grade, one question at a time. Nothing is saved: the answers go to onDone.
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { DialogEyebrowTitle } from "@/components/DialogEyebrowTitle";
import { useSheetQuestions } from "@/features/class-file/hooks/useSheetQuestions";
import {
    describeAnswer,
    getMarks,
    getSheetsToShow,
    getSheetToAsk,
    getTasksWithoutItems,
    QUESTIONS,
} from "@/features/class-file/lib/sheetQuestions";
import { formatList } from "@/lib/format";
import { SheetGrid } from "./SheetGrid";
import { SheetItems } from "./SheetItems";

// Where the focus goes for a question: its cell, its first number, or its button.
const START = "[data-active], [data-first]";

// The questions about one sheet. children: what comes before the sheet (which
// one it is).
function SheetQuestions({ workbook, sheet, answers, onDone, contentRef, children }) {
    const id = useId();
    const asked = useSheetQuestions({ workbook, sheet, answers, onDone });
    const { question, shown, draft, error, others } = asked;
    const { ask, hint, hintForTerms, none } = QUESTIONS[question];
    const title = others
        ? `Use this for ${formatList(others.map((item) => item.sheet.name))} too?`
        : ask;
    const answer = describeAnswer(question, draft, sheet, shown);
    const isItems = question === "items" && !others;

    useEffect(() => {
        contentRef.current.querySelector(START)?.focus();
    }, [contentRef, question, others]);

    return (
        <>
            <DialogHeader className="gap-1 pr-10">
                <DialogEyebrowTitle
                    eyebrow={
                        others
                            ? "Show where things are"
                            : `Show where things are · ${asked.number} of ${asked.total}`
                    }
                >
                    {title}
                </DialogEyebrowTitle>
                <DialogDescription>
                    {others
                        ? "They look the same as this sheet."
                        : (shown.hasTerms && hintForTerms) || hint}
                </DialogDescription>
            </DialogHeader>
            {(children || question === "nameColumns") && !others && (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    {children}
                    {question === "nameColumns" && (
                        <Label htmlFor={`${id}-pair`} className="min-h-control cursor-pointer">
                            <Checkbox
                                id={`${id}-pair`}
                                checked={asked.isPair}
                                onCheckedChange={asked.setIsPair}
                            />
                            Last and first names are in two columns
                        </Label>
                    )}
                </div>
            )}
            {isItems ? (
                <SheetItems
                    tasks={getTasksWithoutItems(shown)}
                    items={draft}
                    onChange={asked.setItems}
                    label={title}
                />
            ) : (
                <SheetGrid
                    sheet={sheet}
                    shown={shown}
                    marks={getMarks(shown)}
                    asked={others ? null : question}
                    cell={asked.cell}
                    onMove={asked.moveTo}
                    onChoose={others ? () => {} : asked.choose}
                    label={title}
                />
            )}
            <DialogFooter className="m-0 flex-row flex-wrap items-center justify-end gap-2 rounded-none border-0 bg-transparent p-0">
                <div
                    role="status"
                    className="min-w-0 flex-1 basis-full type-small font-semibold wrap-anywhere text-foreground empty:hidden sm:basis-0"
                >
                    {error ? <span className="text-destructive">{error}</span> : !others && answer}
                </div>
                {(asked.number > 1 || others) && (
                    <Button variant="ghost" onClick={asked.back}>
                        Back
                    </Button>
                )}
                {others ? (
                    <>
                        <Button variant="outline" onClick={() => asked.finish(false)}>
                            Only this sheet
                        </Button>
                        <Button onClick={() => asked.finish(true)}>
                            {others.length > 1 ? "Use it for them" : "Use it there too"}
                        </Button>
                    </>
                ) : (
                    <>
                        {none && (
                            <Button variant="outline" onClick={asked.skip}>
                                {none}
                            </Button>
                        )}
                        <Button onClick={asked.next}>Next</Button>
                    </>
                )}
            </DialogFooter>
        </>
    );
}

// records: what was found in the file (findClassRecords). answers: what was shown
// before, by the sheet's name. onDone(answers) when the questions are answered.
// openerRef: the button that opens it, which has the focus again afterwards, also
// when it opened by itself. Render it only while it should be open.
export function SheetMapDialog({ workbook, records, answers, onDone, onClose, openerRef }) {
    const id = useId();
    const content = useRef(null);
    const sheets = getSheetsToShow(workbook);
    const [name, setName] = useState(() => getSheetToAsk(sheets, records).name);
    const sheet = sheets.find((item) => item.name === name);

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
            disablePointerDismissal
        >
            <DialogContent
                ref={content}
                initialFocus={() => content.current.querySelector(START)}
                finalFocus={openerRef}
                className="flex h-dvh max-h-[calc(100dvh-2rem)] flex-col gap-3 overflow-y-auto p-4 sm:max-w-[calc(100%-2rem)] xl:max-w-6xl md:p-6"
            >
                <SheetQuestions
                    key={name}
                    workbook={workbook}
                    sheet={sheet}
                    answers={answers}
                    onDone={onDone}
                    contentRef={content}
                >
                    {sheets.length > 1 && (
                        <div className="flex min-w-0 items-center gap-2">
                            <Label htmlFor={`${id}-sheet`}>Sheet</Label>
                            <NativeSelect
                                id={`${id}-sheet`}
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                className="min-w-0"
                            >
                                {sheets.map((item) => (
                                    <NativeSelectOption key={item.name} value={item.name}>
                                        {item.name}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        </div>
                    )}
                </SheetQuestions>
            </DialogContent>
        </Dialog>
    );
}
