// Making the class's rule from the file being imported (spec/roles/professor.md
// §12, T-JM-226): what the file's rule is, whether one of the professor's rules
// already gives the same grades, and which sheet counts when they are graded
// differently.
import { useState } from "react";
import { describeApiError } from "@/services/apiErrors";

const NO_CRITERIA =
    "The criteria in this file couldn't be worked out from its headings. Make the rule on Grade Rules, then choose it in Class settings.";

// file: useClassImport's. rules: the professor's own rules. onStart(start): opens
// the rule editor with what startFromFile gives. Returns:
//   isWorking, error  error: why there is no rule in the file, or ""
//   question          while there is something to choose first, or null: {
//                     choices, sameRule(index), start(index) opens the editor }
//   work()            finds the rule
//   close()           forgets the question
export function useRuleFromImport({ file, rules, onStart }) {
    const [isWorking, setIsWorking] = useState(false);
    const [error, setError] = useState("");
    const [question, setQuestion] = useState(null);

    async function work() {
        setIsWorking(true);
        setError("");
        try {
            const reader = await import("@/features/grade-rules/lib/readRuleFile");
            const { choices, finalGrade } = reader.readRules(file.workbook, file.shown);
            const usable = choices.filter(({ tree }) => tree);
            const start = (index) =>
                onStart(
                    reader.startFromFile({
                        fileName: file.name,
                        choice: usable[index],
                        finalGrade,
                    }),
                );
            const sameRule = (index) => reader.findSameRule(usable[index], rules);
            if (!usable.length) setError(NO_CRITERIA);
            else if (usable.length > 1 || sameRule(0)) {
                setQuestion({ choices: usable, sameRule, start });
            } else start(0);
        } catch {
            setError(describeApiError(new Error("The reader didn't load.")).message);
        }
        setIsWorking(false);
    }

    return { isWorking, error, question, work, close: () => setQuestion(null) };
}
