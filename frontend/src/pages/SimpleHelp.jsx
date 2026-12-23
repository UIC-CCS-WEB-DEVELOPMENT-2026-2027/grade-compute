// Help in Simple view (F29), /help: a few short questions, each opening to its
// answer. The full page is Help (F30).
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { HelpQuestion } from "@/features/help/components/HelpQuestion";
import { SIMPLE_QUESTIONS } from "@/features/help/questions";

export function SimpleHelp() {
    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading title="Help" description="Choose a question to see its answer." />
                <div className="rounded-xl border border-border bg-card p-5 shadow-card">
                    {SIMPLE_QUESTIONS.map(({ id, question, answer }) => (
                        <HelpQuestion key={id} question={question} answer={answer} />
                    ))}
                </div>
            </div>
        </PageShell>
    );
}
