// "Import from a file" in the class record (spec/roles/professor.md §12): choose
// the file, check what was found, resolve each conflict, then everything goes
// into the record as unsaved changes. Nothing in the class changes before that.
// The record loads this dialog when it is opened, so nobody else downloads the
// code that reads files.
import { useEffect, useRef, useState } from "react";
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
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader } from "@/components/ui/dialog";
import { DialogEyebrowTitle } from "@/components/DialogEyebrowTitle";
import { SheetMapDialog } from "@/features/class-file/components/SheetMapDialog";
import { SpreadsheetField } from "@/features/class-file/components/SpreadsheetField";
import { ConflictStep } from "@/features/professor/import/components/ConflictStep";
import { ImportCheck } from "@/features/professor/import/components/ImportCheck";
import { ImportFooter } from "@/features/professor/import/components/ImportFooter";
import { ImportReview } from "@/features/professor/import/components/ImportReview";
import { ImportRuleQuestion } from "@/features/professor/import/components/ImportRuleQuestion";
import { RuleChoiceDialog } from "@/features/professor/import/components/RuleChoiceDialog";
import { useClassImport } from "@/features/professor/import/hooks/useClassImport";
import { useRuleFromImport } from "@/features/professor/import/hooks/useRuleFromImport";
import { MAX_SESSIONS, MAX_TASKS } from "@/features/professor/import/lib/buildImport";
import { getWaiting } from "@/features/professor/import/lib/conflicts";
import {
    describeResult,
    describeWaiting,
    isSameAsClass,
} from "@/features/professor/import/lib/describeMatch";
import { getScoreFacts } from "@/features/professor/import/lib/scoreFacts";
import { useFormerStudents } from "@/features/professor/hooks/useFormerStudents";
import { plural } from "@/features/professor/lib/record";
import { useApiData } from "@/hooks/useApiData";
import { fetchRules } from "@/services/rules";

const TITLES = {
    file: "Choose the file",
    check: "Check what was found",
    resolve: "Resolve the conflicts",
    review: "Check what you chose",
};
const NONE = [];

// Why nothing can go in yet, or "".
function findBlock({ match, result, waiting, classData }) {
    const { newTasks, changedTasks, scores, newSessions, marks } = result.counts;
    if (match.parts.some(({ state }) => state === "unclear")) {
        return "Choose a term for each sheet, or Don't import.";
    }
    if (newTasks + changedTasks > MAX_TASKS) {
        return `One import can add up to ${MAX_TASKS} tasks. Import one term at a time.`;
    }
    if (newSessions > MAX_SESSIONS) {
        return `One import can add up to ${MAX_SESSIONS} dates. Import one term at a time.`;
    }
    if (!waiting && !newTasks && !changedTasks && !scores && !marks) {
        return isSameAsClass(match, classData)
            ? "Nothing to import: this file matches your class."
            : "There is nothing new to import from this file.";
    }
    return "";
}

// schoolClass: { id, name ("CS301 BSCS-3A"), updatedAt, rule, ruleLock (why it
// can't change, or null), tasks, roster, savedCells, terms, closedTerms,
// reviewTerms, attendance (the class's settings, or null), sessions, savedMarks,
// academicYear } as the record has them. changes: its score changes, newest first.
// onImport({ edits, counts, terms }) puts it in the record. onClose(). finalFocus:
// where the focus goes when it closes. onFileChange(hasFile): whether there is
// something to lose. isLeavingPage: the browser's Back button was pressed, which
// waits for onStay() or onLeavePage(). held: an import to go on with after making a
// rule (getHeldImport), with savedRule, the rule that was saved, or null.
// onMakeRule({ start, pending }): opens the rule editor and keeps what holdImport
// takes. onClassChange(class): the class's rule was changed.
export function ImportDialog({
    schoolClass,
    changes,
    onImport,
    onClose,
    finalFocus,
    onFileChange,
    isLeavingPage = false,
    onStay,
    onLeavePage,
    held = null,
    onMakeRule,
    onClassChange,
}) {
    const former = useFormerStudents(schoolClass.id).data?.students ?? NONE;
    const imported = useClassImport({ ...schoolClass, former }, held);
    const { file, step, match, waiting, result, conflict, isShowing } = imported;
    const [isLeaving, setIsLeaving] = useState(false);
    const title = useRef(null);
    const showButton = useRef(null);
    const body = useRef(null);
    const isRead = Boolean(file?.isFound);

    // Make a rule from this file (T-JM-226). Another rule of the professor's can
    // already give the same grades. askedRule: the one the class may use.
    const rules = useApiData(["rules"], (signal) => fetchRules({ signal })).data ?? NONE;
    const making = useRuleFromImport({
        file,
        rules: rules.filter(({ canEdit }) => canEdit),
        onStart: (start) => {
            const { name, workbook, shown } = file;
            onMakeRule({ start, pending: { name, workbook, shown, choices: imported.choices } });
        },
    });
    const [askedRule, setAskedRule] = useState(held?.savedRule ?? null);

    useEffect(() => onFileChange?.(isRead), [isRead, onFileChange]);
    // Closing the browser's tab asks too, once there is something to lose.
    useEffect(() => {
        if (!isRead) return undefined;
        const warn = (event) => event.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [isRead]);

    // Each step starts at its top. The conflicts and the last one move the focus
    // to what they ask by themselves, and so does a dialog that just opened.
    useEffect(() => {
        if (body.current) body.current.scrollTop = 0;
        if (step === "check") title.current?.focus();
    }, [step]);

    const leave = () => (isRead ? setIsLeaving(true) : onClose());
    const block = match && isRead ? findBlock(imported) : "";
    const term = conflict?.term && schoolClass.terms.find(({ key }) => key === conflict.term);
    const putIn = () => onImport(result);

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) leave();
            }}
            disablePointerDismissal
        >
            <DialogContent
                finalFocus={finalFocus}
                className="flex max-h-[calc(100dvh-2rem)] flex-col gap-3 p-4 sm:max-w-2xl md:p-6 lg:max-w-3xl"
            >
                <DialogHeader className="gap-1 pr-10">
                    <DialogEyebrowTitle ref={title} eyebrow="Import from a file">
                        {TITLES[step]}
                    </DialogEyebrowTitle>
                    <DialogDescription>
                        {step === "file"
                            ? "Choose your class record. CompUGrade finds its tasks, students and scores, and you check them before anything is added. The file stays on your computer."
                            : "Nothing in your class changes until you save."}
                    </DialogDescription>
                </DialogHeader>
                {step === "resolve" ? (
                    <ConflictStep
                        key={conflict.id}
                        conflict={conflict}
                        conflicts={match.conflicts}
                        given={imported.given}
                        facts={
                            conflict.type === "score"
                                ? getScoreFacts(conflict, {
                                      match,
                                      classData: imported.classData,
                                      changes,
                                      savedAt: file.workbook.savedAt,
                                  })
                                : null
                        }
                        termLabel={term && schoolClass.terms.length > 1 ? term.label : ""}
                        onResolve={imported.resolve}
                        onPostpone={imported.postpone}
                        onBack={imported.goBack}
                    />
                ) : (
                    <>
                        <div
                            ref={body}
                            className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-1"
                        >
                            {step !== "review" && (
                                <SpreadsheetField
                                    fileName={file?.name ?? ""}
                                    onChoose={imported.chooseFile}
                                    isReading={imported.isReading}
                                    error={imported.error}
                                />
                            )}
                            {step === "check" && (
                                <ImportCheck
                                    imported={imported}
                                    reviewTerms={schoolClass.reviewTerms}
                                    ruleLock={schoolClass.ruleLock}
                                    making={making}
                                />
                            )}
                            {step === "review" && <ImportReview imported={imported} />}
                            {step !== "review" && file?.canShow && (
                                <Button
                                    ref={showButton}
                                    variant={isRead ? "link" : "outline"}
                                    onClick={() => imported.setIsShowing(true)}
                                    className={isRead ? "self-start px-0" : "self-start"}
                                >
                                    {isRead && "Something wrong? "}Show where things are
                                </Button>
                            )}
                        </div>
                        <ImportFooter>
                            {step !== "file" && (
                                <p
                                    role="status"
                                    className="m-0 min-w-0 flex-1 basis-full type-small font-semibold text-foreground sm:basis-0"
                                >
                                    {block ||
                                        (waiting
                                            ? describeWaiting(getWaiting(match.conflicts))
                                            : describeResult(result.counts))}
                                </p>
                            )}
                            <Button variant="outline" onClick={leave}>
                                Cancel
                            </Button>
                            {step === "check" && waiting > 0 && (
                                <Button
                                    disabled={Boolean(block)}
                                    onClick={() => imported.setStep("resolve")}
                                >
                                    Resolve {plural(waiting, "conflict")}
                                </Button>
                            )}
                            {isRead && waiting === 0 && (
                                <Button disabled={Boolean(block)} onClick={putIn}>
                                    Put in the class record
                                </Button>
                            )}
                        </ImportFooter>
                    </>
                )}
                {isShowing && (
                    <SheetMapDialog
                        workbook={file.workbook}
                        records={file.records}
                        answers={file.shown}
                        onDone={imported.show}
                        onClose={() => imported.setIsShowing(false)}
                        openerRef={showButton}
                    />
                )}
                {making.question && (
                    <RuleChoiceDialog
                        question={making.question}
                        onPick={(rule) => {
                            making.close();
                            setAskedRule(rule);
                        }}
                        onClose={making.close}
                    />
                )}
                {askedRule && !schoolClass.ruleLock && (
                    <ImportRuleQuestion
                        rule={askedRule}
                        schoolClass={schoolClass}
                        onClassChange={onClassChange}
                        onClose={() => setAskedRule(null)}
                        finalFocus={title}
                    />
                )}
                <AlertDialog
                    open={isLeaving || isLeavingPage}
                    onOpenChange={(open) => {
                        setIsLeaving(open);
                        if (isLeavingPage) onStay();
                    }}
                >
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Leave the import?</AlertDialogTitle>
                            <AlertDialogDescription>
                                Nothing from the file has been added.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Stay</AlertDialogCancel>
                            <AlertDialogAction
                                variant="destructive"
                                onClick={isLeavingPage ? onLeavePage : onClose}
                            >
                                Leave
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </DialogContent>
        </Dialog>
    );
}
