// Home's one next step in Simple view (F29): what to do, and one button.
import { Link } from "react-router-dom";
import { BookOpenIcon, PlusIcon, SparklesIcon, TargetIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getNextStepText } from "../lib/simpleText";

const ICONS = { addSubject: PlusIcon, planGoal: TargetIcon };

// step: getNextStep's.
export function NextStepCard({ step }) {
    const { title, button, to } = getNextStepText(step);
    const Icon = ICONS[step.kind] ?? BookOpenIcon;
    return (
        <section
            aria-labelledby="next-step-title"
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-highlight-strong bg-highlight-soft p-5 md:p-6"
        >
            <div className="flex min-w-0 flex-1 basis-64 items-center gap-4">
                <span
                    aria-hidden="true"
                    className="grid size-12 shrink-0 place-items-center rounded-xl bg-highlight text-highlight-text"
                >
                    <SparklesIcon className="size-6" />
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                    <h2
                        id="next-step-title"
                        className="m-0 type-small font-semibold text-highlight-text"
                    >
                        Your next step
                    </h2>
                    <p className="m-0 type-section-title wrap-anywhere text-foreground">{title}</p>
                </div>
            </div>
            <Link
                to={to}
                className={cn(
                    buttonVariants({ size: "lg" }),
                    "h-auto min-h-control-lg max-w-full shrink py-2 whitespace-normal no-underline",
                )}
            >
                <Icon data-icon="inline-start" aria-hidden="true" />
                {button}
            </Link>
        </section>
    );
}
