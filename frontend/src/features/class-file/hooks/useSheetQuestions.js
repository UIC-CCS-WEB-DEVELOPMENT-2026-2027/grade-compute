// The questions of "Show where things are" for one sheet, one at a time
// (spec/roles/professor.md §12): each starts from what was found, and an answer
// changes what the next ones start from.
import { useState } from "react";
import {
    addAnswer,
    checkAnswer,
    chooseCell,
    findSameLayouts,
    getQuestions,
    getStart,
    getTasksWithoutItems,
    readShown,
} from "@/features/class-file/lib/sheetQuestions";

// What a question starts from. Highest scores are text while they are typed.
function open(sheet, shown, question) {
    const draft =
        question === "items"
            ? Object.fromEntries(
                  getTasksWithoutItems(shown).map(({ column }) => [
                      column,
                      String(shown.items[column] ?? ""),
                  ]),
              )
            : shown[question];
    return { question, draft, cell: getStart(question, shown, sheet), from: null, error: "" };
}

// answers: what was shown before, for every sheet. onDone(answers) once the last
// question is answered.
export function useSheetQuestions({ workbook, sheet, answers, onDone }) {
    const [{ given, shown, question, draft, cell, from, error, others }, setState] = useState(
        () => {
            const before = answers[sheet.name] ?? {};
            const found = readShown(workbook, sheet, before);
            return {
                given: before,
                shown: found,
                others: null,
                ...open(sheet, found, "nameColumns"),
            };
        },
    );
    const [isPair, setIsPair] = useState(shown.nameColumns.length > 1);
    const questions = getQuestions(shown);
    const change = (next) => setState((state) => ({ ...state, ...next }));

    function finish(last, same = []) {
        const added = same.map((item) => [item.sheet.name, item.answers]);
        onDone({ ...answers, [sheet.name]: last, ...Object.fromEntries(added) });
    }

    function answer(value) {
        const problem = checkAnswer(question, value, shown);
        if (problem) {
            change({ error: problem });
            return;
        }
        const numbers = (items) =>
            Object.fromEntries(Object.entries(items).map(([at, text]) => [at, Number(text)]));
        const next = addAnswer(given, question, question === "items" ? numbers(value) : value);
        const now = readShown(workbook, sheet, next);
        const list = getQuestions(now);
        const following = list[list.indexOf(question) + 1];
        if (following) {
            change({ given: next, shown: now, ...open(sheet, now, following) });
            return;
        }
        const same = findSameLayouts(workbook, sheet, next);
        if (same.length) change({ given: next, shown: now, others: same, error: "" });
        else finish(next);
    }

    return {
        question,
        number: questions.indexOf(question) + 1,
        total: questions.length,
        // What is known, with the answer that isn't given yet.
        shown: { ...shown, [question]: question === "items" ? shown.items : draft },
        draft,
        cell,
        error,
        // The other sheets with the same layout, once they are asked about.
        others,
        isPair,
        setIsPair(value) {
            setIsPair(value);
            if (!value) change({ draft: draft.slice(0, 1) });
        },
        moveTo: (to) => change({ cell: to }),
        // { row, column }: null for the one a letter or a row number doesn't say.
        choose({ row, column }, { isRange }) {
            const isRow = typeof row === "number";
            const picksRow = ["firstRow", "lastRow", "itemsRow"].includes(question);
            if (question === "items" || (picksRow ? !isRow : !column)) return;
            change({
                draft: chooseCell(
                    question,
                    draft,
                    { row, column },
                    { isPair, hasTerms: shown.hasTerms, from: isRange ? from : null },
                ),
                from: column,
                error: "",
            });
        },
        setItems: (items) => change({ draft: { ...draft, ...items }, error: "" }),
        next: () => answer(draft),
        skip: () => answer(question === "itemsRow" ? null : []),
        back() {
            if (others) change({ others: null });
            else change(open(sheet, shown, questions[questions.indexOf(question) - 1]));
        },
        finish: (isForOthers) => finish(given, isForOthers ? others : []),
    };
}
