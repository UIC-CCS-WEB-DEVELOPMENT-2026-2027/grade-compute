// Makes a grading rule from a professor's own class record file
// (spec/roles/professor.md §12): choose the file, see what was found in it, then
// the rule editor opens with a new rule that isn't saved. When the sheets are
// graded differently the professor says which one counts, and a rule that
// already gives the same grades is offered first. For a layout the app can't
// read, the professor shows where things are (SheetMapDialog).
import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useRulesPath } from "@/features/grade-rules/hooks/useRulesPath";
import { formatList } from "@/lib/format";
import { formatPercent } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { FILE_MESSAGES, FileProblem } from "@/lib/spreadsheet/fileProblem";
import { describeApiError } from "@/services/apiErrors";
import { FileContents } from "@/features/class-file/components/FileContents";
import { RuleDialog } from "./RuleDialog";
import { SpreadsheetField } from "@/features/class-file/components/SpreadsheetField";

const loadSheetMap = () => import("@/features/class-file/components/SheetMapDialog");
const SheetMapDialog = lazy(() =>
    loadSheetMap().then((module) => ({ default: module.SheetMapDialog })),
);

// The code that reads files, in its own chunks.
async function loadReader() {
    const [reader] = await Promise.all([
        import("@/features/grade-rules/lib/readRuleFile"),
        loadSheetMap(),
    ]);
    return reader;
}

const NO_CRITERIA =
    "The criteria in this file couldn't be worked out from its headings. Choose New rule to make the rule yourself.";

// "Quizzes 40%, Exam 60%"
const describeTree = (tree) =>
    tree.children.map(({ name, share }) => `${name} ${formatPercent(share)}`).join(", ");

// rules: the professor's rules and the templates.
export function RuleFileDialog({ rules, onClose }) {
    const id = useId();
    const navigate = useNavigate();
    const rulesPath = useRulesPath();
    const [isReading, setIsReading] = useState(false);
    const [error, setError] = useState("");
    // { fileName, workbook, answers, records, choices, finalGrade, canShow,
    // reader }. answers: what the professor showed. canShow: there is a sheet to
    // show things on.
    const [found, setFound] = useState(null);
    const [chosen, setChosen] = useState(null);
    const [isShowing, setIsShowing] = useState(false);
    const showButton = useRef(null);

    // Ready by the time a file is chosen. If it fails, choosing one says so.
    useEffect(() => {
        loadReader().catch(() => {});
    }, []);

    // What a file says about its rules, with what the professor showed.
    function readRules({ fileName, workbook, reader }, answers) {
        const { records, choices, finalGrade } = reader.readRules(workbook, answers);
        const usable = choices.filter(({ tree }) => tree);
        const sheets = reader.getSheetsToShow(workbook);
        if (!choices.length) setError(FILE_MESSAGES.none);
        else setError(usable.length ? "" : NO_CRITERIA);
        setFound({
            fileName,
            workbook,
            reader,
            answers,
            records,
            choices: usable,
            finalGrade,
            canShow: sheets.length > 0,
        });
        setChosen(usable.length === 1 ? 0 : null);
        // With nothing found, the professor is asked right away.
        setIsShowing(!choices.length && sheets.some(reader.hasEnoughNumbers));
    }

    async function readFile(file) {
        setIsReading(true);
        setError("");
        setFound(null);
        setChosen(null);
        setIsShowing(false);
        let reader;
        try {
            reader = await loadReader();
        } catch {
            setError(describeApiError(new Error("The reader didn't load.")).message);
            setIsReading(false);
            return;
        }
        try {
            const workbook = await reader.readRuleFile(file);
            readRules({ fileName: file.name, workbook, reader }, {});
        } catch (problem) {
            setError(FILE_MESSAGES[problem instanceof FileProblem ? problem.code : "damaged"]);
        }
        setIsReading(false);
    }

    const choice = found?.choices[chosen] ?? null;
    const isFound = Boolean(found?.records.some(({ parts }) => parts.length));
    const sameRule = choice && found.reader.findSameRule(choice, rules);

    function openEditor() {
        const { fileName, finalGrade, reader } = found;
        navigate(`${rulesPath}/new`, {
            state: { start: reader.startFromFile({ fileName, choice, finalGrade }) },
        });
    }

    return (
        <RuleDialog
            eyebrow="New rule"
            title="Make a rule from a file"
            onClose={onClose}
            actions={
                sameRule ? (
                    <>
                        <Button variant="outline" onClick={openEditor}>
                            Make a new one
                        </Button>
                        <Button onClick={() => navigate(`${rulesPath}/${sameRule.id}`)}>
                            Open it
                        </Button>
                    </>
                ) : (
                    found?.choices.length > 0 && (
                        <Button onClick={openEditor} disabled={!choice}>
                            Continue
                        </Button>
                    )
                )
            }
        >
            <p className="m-0 type-small text-muted-foreground">
                Choose your class record. CompUGrade works out its criteria, weights and settings,
                and you check them before you save. The file stays on your computer.
            </p>
            <SpreadsheetField
                fileName={found?.fileName ?? ""}
                onChoose={readFile}
                isReading={isReading}
                error={error}
            />
            <div role="status" className="flex flex-col gap-3.5 empty:hidden">
                {isFound && <FileContents records={found.records} />}
                {sameRule && (
                    <p className="m-0 rounded-lg border border-primary/20 bg-secondary px-4 py-3 type-small text-foreground">
                        {sameRule.ruleName} already gives the same grades as this file.
                    </p>
                )}
            </div>
            {found?.canShow && (
                <Button
                    ref={showButton}
                    variant={isFound ? "link" : "outline"}
                    onClick={() => setIsShowing(true)}
                    className={cn("self-start", isFound && "px-0")}
                >
                    {isFound && "Something wrong? "}Show where things are
                </Button>
            )}
            {isShowing && (
                <Suspense fallback={null}>
                    <SheetMapDialog
                        workbook={found.workbook}
                        records={found.records}
                        answers={found.answers}
                        onDone={(answers) => readRules(found, answers)}
                        onClose={() => setIsShowing(false)}
                        openerRef={showButton}
                    />
                </Suspense>
            )}
            {found?.choices.length > 1 && (
                <div className="flex flex-col gap-2">
                    <p id={`${id}-which`} className="m-0 type-small font-semibold text-foreground">
                        Your sheets are graded differently. Which one should the rule follow?
                    </p>
                    <RadioGroup
                        aria-labelledby={`${id}-which`}
                        value={chosen === null ? null : String(chosen)}
                        onValueChange={(value) => setChosen(Number(value))}
                    >
                        {found.choices.map(({ labels, tree }, index) => (
                            <Label
                                key={labels[0]}
                                className="min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-input px-4 py-2.5 font-normal transition-colors hover:border-primary has-data-checked:border-primary has-data-checked:bg-secondary"
                            >
                                <RadioGroupItem value={String(index)} className="mt-0.5" />
                                <span className="flex min-w-0 flex-col gap-0.5 type-small wrap-anywhere">
                                    <strong className="font-semibold text-foreground">
                                        {formatList(labels)}
                                    </strong>
                                    <span className="text-muted-foreground">
                                        {describeTree(tree)}
                                    </span>
                                </span>
                            </Label>
                        ))}
                    </RadioGroup>
                </div>
            )}
        </RuleDialog>
    );
}
