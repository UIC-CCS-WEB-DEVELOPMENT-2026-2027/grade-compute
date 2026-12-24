// The Help page (F30, T-JM-136): the signed-in role's common questions, by
// topic or by searching, each opening to its answer. The words are in
// features/help/questions.js.
import { useState } from "react";
import {
    BookOpenIcon,
    ChevronDownIcon,
    ClipboardListIcon,
    LinkIcon,
    SearchIcon,
    SettingsIcon,
    TargetIcon,
    UsersIcon,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Toggle } from "@/components/ui/toggle";
import { findQuestions, HELP_TOPICS } from "@/features/help/questions";
import { useSession } from "@/hooks/useSession";

const TOPIC_ICONS = {
    subjects: BookOpenIcon,
    grades: TargetIcon,
    classes: UsersIcon,
    scores: ClipboardListIcon,
    linking: LinkIcon,
    account: SettingsIcon,
};

// One question, a button that opens its answer.
function Question({ question, answer }) {
    return (
        <Collapsible className="border-0 border-b border-solid border-border last:border-b-0">
            <CollapsibleTrigger
                render={
                    <Button
                        variant="ghost"
                        className="group/question h-auto min-h-12 w-full justify-between gap-4 rounded-lg px-2 py-3 text-left font-semibold whitespace-normal hover:bg-muted aria-expanded:bg-transparent aria-expanded:text-primary"
                    />
                }
            >
                {question}
                <ChevronDownIcon
                    aria-hidden="true"
                    className="transition-transform group-aria-expanded/question:rotate-180 motion-reduce:transition-none"
                />
            </CollapsibleTrigger>
            <CollapsibleContent>
                <p className="m-0 max-w-prose px-2 pb-4 type-body text-muted-foreground">
                    {answer}
                </p>
            </CollapsibleContent>
        </Collapsible>
    );
}

export function Help() {
    const { user } = useSession();
    const [query, setQuery] = useState("");
    const [topic, setTopic] = useState(null);

    const topics = HELP_TOPICS[user?.role] ?? [];
    const questions = findQuestions({ role: user?.role, topic, query });
    const isFiltered = topic !== null || query.trim() !== "";

    const showAll = () => {
        setTopic(null);
        setQuery("");
    };

    return (
        <PageShell>
            <div className="flex flex-col gap-5">
                <PageHeading
                    title="Help"
                    description="Find answers and learn how to make the most of CompUGrade."
                />

                <section
                    aria-labelledby="help-search-title"
                    className="flex flex-col gap-1 rounded-xl bg-primary p-6 text-primary-foreground md:p-8"
                >
                    <h2
                        id="help-search-title"
                        className="m-0 type-section-title text-primary-foreground"
                    >
                        Find the answer you need
                    </h2>
                    <p className="m-0 type-body">Search by a word, or pick a topic below.</p>
                    <InputGroup className="mt-4 max-w-125 bg-card text-foreground">
                        <InputGroupAddon>
                            <SearchIcon aria-hidden="true" />
                        </InputGroupAddon>
                        <InputGroupInput
                            type="search"
                            placeholder="Search help"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            aria-label="Search help"
                        />
                    </InputGroup>
                </section>

                <div role="group" aria-label="Help topics" className="grid gap-4 md:grid-cols-3">
                    {topics.map(({ id, title, description }) => {
                        const Icon = TOPIC_ICONS[id];
                        return (
                            <Toggle
                                key={id}
                                pressed={topic === id}
                                onPressedChange={(pressed) => setTopic(pressed ? id : null)}
                                className="h-auto items-start justify-start gap-3 rounded-xl border border-border bg-card p-4 text-left whitespace-normal shadow-card hover:border-primary hover:bg-card aria-pressed:border-primary aria-pressed:bg-secondary md:p-5"
                            >
                                <span
                                    aria-hidden="true"
                                    className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary"
                                >
                                    <Icon className="size-5" />
                                </span>
                                <span className="flex min-w-0 flex-col gap-1">
                                    <span className="type-card-title text-foreground">{title}</span>
                                    <span className="type-small font-normal text-muted-foreground">
                                        {description}
                                    </span>
                                </span>
                            </Toggle>
                        );
                    })}
                </div>

                <Card
                    role="region"
                    aria-labelledby="help-questions-title"
                    className="gap-0 type-body"
                >
                    <CardContent className="flex flex-col gap-3">
                        <header className="flex min-h-control flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2
                                    id="help-questions-title"
                                    className="m-0 type-section-title text-foreground"
                                >
                                    Questions
                                </h2>
                                <p role="status" className="m-0 type-small text-muted-foreground">
                                    {isFiltered &&
                                        `${questions.length} ${questions.length === 1 ? "question" : "questions"}`}
                                </p>
                            </div>
                            {isFiltered && questions.length > 0 && (
                                <Button variant="outline" onClick={showAll}>
                                    Show all questions
                                </Button>
                            )}
                        </header>
                        {questions.length === 0 ? (
                            <EmptyState
                                title="No matching questions"
                                description="Try another word, or look through every question."
                                actions={
                                    <Button variant="outline" onClick={showAll}>
                                        Show all questions
                                    </Button>
                                }
                            />
                        ) : (
                            <div>
                                {questions.map(({ id, question, answer }) => (
                                    <Question key={id} question={question} answer={answer} />
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </PageShell>
    );
}
