// The Dashboard's one next step (F2, T-JM-190): what to do, and one button. It
// is chosen by Simple view's order (getNextStep), from the grades and statuses
// in the subjects table.
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRightIcon } from "lucide-react";
import { SandboxSubjectPicker } from "@/components/SandboxSubjectPicker";
import { Button, buttonVariants } from "@/components/ui/button";
import { getNextStep, readTableRows } from "@/lib/simpleView";
import { cn } from "@/lib/utils";

// What each step says, and its button: a link (to), or an action the card does.
// termKey and termLabel: the term to check, unnamed with one period.
function describeStep({ kind, enrolmentId, termKey, termLabel }, code) {
    const open = { button: `Open ${code}`, to: `/student/subject/${enrolmentId}` };
    switch (kind) {
        case "addSubject":
            return { text: "Add your first subject.", button: "Add subject", action: "add" };
        case "checkGrade":
            return {
                text: `Check your ${termLabel ?? "final"} grade in ${code}.`,
                button: open.button,
                to: termLabel ? `${open.to}?term=${termKey}` : open.to,
            };
        case "needsHelp":
            return {
                text: `${code} is below passing. See what you need.`,
                button: "Open the sandbox",
                to: `${open.to}/sandbox`,
            };
        case "addScore":
            return { text: "Add your first score.", ...open };
        case "done":
            return {
                text: "Every subject this semester is closed.",
                button: "My Subjects",
                to: "/student/subject",
            };
        default:
            return {
                text: "Plan the grade you want.",
                button: "Target Grade Sandbox",
                action: "plan",
            };
    }
}

// enrolments: the current semester's. subjects: their rows from
// getEnrolledSubjects. onAddSubject(): opens the add-subject form.
export function NextStep({ enrolments, subjects, onAddSubject, className }) {
    const [isPickerOpen, setIsPickerOpen] = useState(false);
    const step = getNextStep(enrolments, readTableRows(subjects));
    const code = subjects.find((row) => row.enrolmentId === step.enrolmentId)?.subjectCode;
    const { text, button, to, action } = describeStep(step, code);

    return (
        <section
            aria-labelledby="next-step-title"
            className={cn(
                "flex flex-wrap items-center justify-between gap-4 rounded-xl border border-highlight-strong bg-highlight-soft p-5",
                className,
            )}
        >
            <div className="flex min-w-0 flex-1 basis-64 items-center gap-4">
                <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-lg bg-highlight text-highlight-text"
                >
                    <ArrowRightIcon className="size-5" />
                </span>
                <div className="min-w-0">
                    <h2
                        id="next-step-title"
                        className="m-0 type-small font-semibold text-highlight-text"
                    >
                        Your next step
                    </h2>
                    <p className="m-0 mt-0.5 type-body font-semibold wrap-anywhere text-foreground">
                        {text}
                    </p>
                </div>
            </div>
            {to ? (
                <Link
                    to={to}
                    className={cn(
                        buttonVariants(),
                        "h-auto min-h-control max-w-full shrink py-2 whitespace-normal no-underline",
                    )}
                >
                    {button}
                </Link>
            ) : (
                <Button
                    type="button"
                    onClick={action === "add" ? onAddSubject : () => setIsPickerOpen(true)}
                >
                    {button}
                </Button>
            )}
            {isPickerOpen && (
                <SandboxSubjectPicker subjects={subjects} onClose={() => setIsPickerOpen(false)} />
            )}
        </section>
    );
}
