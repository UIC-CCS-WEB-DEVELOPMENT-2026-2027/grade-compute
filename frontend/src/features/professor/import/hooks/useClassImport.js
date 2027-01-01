// An import from the file to the class record (spec/roles/professor.md §12): the
// file, what it holds beside the class, and what the professor chose so far.
// Nothing here changes the class; ImportDialog hands the result over at the end.
import { useMemo, useState } from "react";
import { describeFileProblem, openFile } from "@/features/class-file/lib/openFile";
import { getSheetsToShow, hasEnoughNumbers } from "@/features/class-file/lib/sheetQuestions";
import { buildImport } from "@/features/professor/import/lib/buildImport";
import { checkGrades } from "@/features/professor/import/lib/checkGrades";
import { getNextConflict, getWaiting } from "@/features/professor/import/lib/conflicts";
import { NO_CHOICES, matchFile } from "@/features/professor/import/lib/matchFile";
import { readRecords } from "@/features/professor/import/lib/readRecords";
import { EMPTY_EDITS, getRecordTasks } from "@/features/professor/lib/record";
import { getRuleLeaves } from "@/lib/rules";
import { FILE_MESSAGES } from "@/lib/spreadsheet/fileProblem";

// What is in a file, with what the professor showed (Show where things are).
function describeFile(name, workbook, shown) {
    const records = readRecords(workbook, shown);
    const isFound = records.some(({ parts }) => parts.length > 0);
    const sheets = getSheetsToShow(workbook);
    return { name, workbook, shown, records, isFound, canShow: sheets.length > 0 };
}

// schoolClass: { rule, tasks, roster, savedCells, terms, closedTerms, former,
// attendance, sessions, savedMarks, academicYear }, as matchFile takes them.
// held: an import to go on with (getHeldImport), or null.
export function useClassImport(schoolClass, held = null) {
    const { rule, tasks, roster, savedCells, terms, closedTerms, former } = schoolClass;
    const { attendance, sessions, savedMarks, academicYear } = schoolClass;
    const [isReading, setIsReading] = useState(false);
    const [error, setError] = useState("");
    // { name, workbook, shown, records, isFound, canShow }. shown: what the
    // professor showed. canShow: there is a sheet to show it on.
    const [file, setFile] = useState(
        () => held && describeFile(held.name, held.workbook, held.shown),
    );
    const [isShowing, setIsShowing] = useState(false);
    const [choices, setChoices] = useState(held?.choices ?? NO_CHOICES);
    // The resolved conflicts in the order they were resolved, for Back, and the
    // ones moved to the end of the queue.
    const [history, setHistory] = useState([]);
    const [postponed, setPostponed] = useState([]);
    // "file", "check", "resolve" or "review", and in "resolve" the id of a
    // conflict that is changed again, or null for the next one.
    const [step, setStep] = useState(held ? "check" : "file");
    const [reopened, setReopened] = useState(null);

    const classData = useMemo(
        () => ({
            rule,
            tasks,
            roster,
            savedCells,
            terms,
            closedTerms,
            former,
            attendance,
            sessions,
            savedMarks,
            academicYear,
            leaves: getRuleLeaves(rule),
            recordTasks: getRecordTasks(tasks, EMPTY_EDITS),
        }),
        [
            rule,
            tasks,
            roster,
            savedCells,
            terms,
            closedTerms,
            former,
            attendance,
            sessions,
            savedMarks,
            academicYear,
        ],
    );
    const match = useMemo(
        () => (file?.records ? matchFile(file.records, classData, choices) : null),
        [file, classData, choices],
    );
    const waiting = match ? getWaiting(match.conflicts).length : 0;
    const result = useMemo(
        () => (match ? buildImport(match, { isPreview: waiting > 0 }) : null),
        [match, waiting],
    );
    const grades = useMemo(
        () => (match ? checkGrades(match, result.edits, classData) : null),
        [match, result, classData],
    );

    function read(name, workbook, shown) {
        const next = describeFile(name, workbook, shown);
        const { isFound } = next;
        setError(isFound ? "" : FILE_MESSAGES.none);
        setFile(next);
        setChoices(NO_CHOICES);
        setHistory([]);
        setPostponed([]);
        setReopened(null);
        setStep(isFound ? "check" : "file");
        // With nothing found, the professor is asked right away.
        setIsShowing(!isFound && getSheetsToShow(workbook).some(hasEnoughNumbers));
    }

    async function chooseFile(chosen) {
        setIsReading(true);
        setError("");
        setIsShowing(false);
        try {
            read(chosen.name, await openFile(chosen), {});
        } catch (problem) {
            setFile(null);
            setStep("file");
            setError(describeFileProblem(problem));
        }
        setIsReading(false);
    }

    // The conflict on the screen. One that is changed again is shown as it was
    // before its answer.
    const before = useMemo(() => {
        if (!match || !reopened) return null;
        const answers = { ...choices.answers };
        delete answers[reopened];
        const earlier = matchFile(file.records, classData, { ...choices, answers });
        return earlier.conflicts.find(({ id }) => id === reopened) ?? null;
    }, [match, reopened, choices, file, classData]);
    const conflict =
        step === "resolve" ? (before ?? getNextConflict(match.conflicts, postponed)) : null;

    // answers: { [conflict id]: answer }, one or several at once.
    function resolve(answers) {
        const ids = Object.keys(answers);
        const next = { ...choices, answers: { ...choices.answers, ...answers } };
        setChoices(next);
        setHistory((old) => [...old.filter((id) => !ids.includes(id)), ...ids]);
        setPostponed((old) => old.filter((id) => !ids.includes(id)));
        setReopened(null);
        const after = matchFile(file.records, classData, next);
        setStep(getWaiting(after.conflicts).length ? "resolve" : "review");
    }

    // The ones that can be gone back to: a resolved conflict may be gone, as the
    // scores of a row that was left out are.
    const resolved = match
        ? history.filter((id) => match.conflicts.some((each) => each.id === id && each.answer))
        : [];
    const at = reopened ? resolved.indexOf(reopened) : resolved.length;

    return {
        file,
        isReading,
        error,
        chooseFile,
        isShowing,
        setIsShowing,
        show: (shown) => read(file.name, file.workbook, shown),
        classData,
        match,
        waiting,
        result,
        grades,
        choices,
        setTerm: (part, term) =>
            setChoices((old) => ({ ...old, terms: { ...old.terms, [part]: term } })),
        setAdded: (ids, isAdded) =>
            setChoices((old) => ({
                ...old,
                added: [...old.added.filter((id) => !ids.includes(id)), ...(isAdded ? ids : [])],
            })),
        step,
        setStep,
        conflict,
        given: conflict ? (choices.answers[conflict.id] ?? null) : null,
        resolve,
        postpone: () => {
            setPostponed((old) => [...old.filter((id) => id !== conflict.id), conflict.id]);
            setReopened(null);
        },
        reopen: (id) => {
            setReopened(id);
            setStep("resolve");
        },
        goBack: () => {
            if (at > 0) setReopened(resolved[at - 1]);
            else setStep("check");
        },
    };
}
