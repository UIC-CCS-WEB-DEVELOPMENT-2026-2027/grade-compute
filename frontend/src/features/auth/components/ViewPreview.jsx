// The large preview beside the form while a student creates an account (F29,
// T-JM-183): the chosen view's first screen, with made-up subjects and grades.
// It is a picture: hidden from screen readers, who hear each choice's line
// instead, and nothing in it can be pressed.
import { ArrowRightIcon, BookOpenIcon, SparklesIcon } from "lucide-react";
import { DotBadge } from "@/components/DotBadge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VIEW_CHOICES } from "@/features/auth/lib/accounts";
import { cn } from "@/lib/utils";

const PANEL = "rounded-lg border border-border bg-card p-3";

const SUBJECTS = [
    { name: "Biology", official: "88%", expected: "90%", tone: "passing", status: "Passing" },
    { name: "History", official: "—", expected: "84%", tone: "passing", status: "Passing" },
    { name: "Algebra", official: "72%", expected: "73%", tone: "below", status: "Below passing" },
];

// The sidebar, on its first item.
function Menu({ items, className }) {
    return (
        <div className={cn("flex shrink-0 flex-col bg-sidebar px-2 py-3", className)}>
            {items.map((item, index) => (
                <span
                    key={item}
                    className={cn(
                        "rounded-md px-1.5 py-1",
                        index === 0 && "bg-sidebar-accent font-semibold text-sidebar-primary",
                    )}
                >
                    {item}
                </span>
            ))}
        </div>
    );
}

function StandardScreen() {
    return (
        <>
            <Menu
                items={["Dashboard", "My Subjects", "Target Grade Sandbox", "Grade Rules"]}
                className="w-30 gap-1.5 type-caption font-normal"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-3 p-3">
                <span className="type-card-title">Student Overview</span>
                <div className={cn(PANEL, "flex flex-1 flex-col gap-2")}>
                    <span className="type-caption">Prelim Grade History</span>
                    <svg viewBox="0 0 320 96" className="h-auto w-full fill-none stroke-2">
                        <path d="M0 12H320M0 48H320M0 84H320" className="stroke-border stroke-1" />
                        <path d="M8 62L84 44L160 50L236 26L312 18" className="stroke-criteria-1" />
                        <path d="M8 80L84 72L160 76L236 62L312 58" className="stroke-criteria-4" />
                        <path d="M8 36L84 54L160 34L236 42L312 30" className="stroke-criteria-3" />
                    </svg>
                </div>
                <table className={cn(PANEL, "block type-caption font-normal")}>
                    <tbody className="grid grid-cols-[auto_auto_auto_auto] items-center gap-x-3 gap-y-1.5">
                        <tr className="contents text-muted-foreground">
                            <td>Subject</td>
                            <td>Official</td>
                            <td>Expected</td>
                            <td>Status</td>
                        </tr>
                        {SUBJECTS.map(({ name, official, expected, tone, status }) => (
                            <tr key={name} className="contents">
                                <td className="font-semibold">{name}</td>
                                <td>{official}</td>
                                <td className="text-self-reported-foreground">{expected}</td>
                                <td>
                                    <DotBadge tone={tone}>{status}</DotBadge>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
}

function SimpleScreen() {
    return (
        <>
            <Menu items={["Home", "My Subjects", "My Goal"]} className="w-30 gap-3 type-small" />
            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
                <span className="type-section-title">Hi, Ana!</span>
                <div className="flex flex-col items-start gap-3 rounded-lg border border-highlight-strong bg-highlight-soft p-4">
                    <span className="flex items-center gap-2 type-small font-semibold text-highlight-text">
                        <SparklesIcon className="size-5" />
                        Your next step
                    </span>
                    <span className="type-card-title">Algebra needs a little help.</span>
                    <span className={cn(buttonVariants(), "type-body")}>
                        <BookOpenIcon data-icon="inline-start" />
                        Open Algebra
                    </span>
                </div>
                <div className={cn(PANEL, "flex flex-wrap items-center gap-3 p-4")}>
                    <span className="w-1.5 self-stretch rounded-full bg-criteria-1" />
                    <div className="flex flex-1 flex-col items-start gap-1">
                        <span className="type-card-title">Biology</span>
                        <span className="type-small text-muted-foreground">
                            Teacher&apos;s grade:{" "}
                            <strong className="font-semibold text-foreground">88%</strong>
                        </span>
                        <DotBadge tone="passing">Doing well</DotBadge>
                    </div>
                    <span className={cn(buttonVariants(), "type-body")}>
                        <ArrowRightIcon data-icon="inline-start" />
                        Open
                    </span>
                </div>
            </div>
        </>
    );
}

// view: "standard" | "simple".
export function ViewPreview({ view, className }) {
    const { label, line } = VIEW_CHOICES.find((choice) => choice.value === view);
    return (
        <Card
            aria-hidden="true"
            className={cn(
                "pointer-events-none mt-8 w-full max-w-130 shadow-card select-none",
                className,
            )}
        >
            <CardHeader>
                <CardTitle>{label}</CardTitle>
                <CardAction className="text-muted-foreground">{line}</CardAction>
            </CardHeader>
            <CardContent>
                <div className="flex min-h-90 overflow-hidden rounded-lg border border-border bg-background text-foreground">
                    {view === "simple" ? <SimpleScreen /> : <StandardScreen />}
                </div>
            </CardContent>
        </Card>
    );
}
