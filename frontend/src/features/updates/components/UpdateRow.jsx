// One of the student's Recent Updates (F2a): what happened, which opens its
// subject. A term that became final can also ask about a target the student
// typed, when it's too low for their goal (T-JM-214).
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useApiAction } from "@/hooks/useApiAction";
import { applyTargetMoves, getAnswerMoves } from "@/lib/courseGoal";
import { formatWhen } from "@/lib/format";
import { updateTermPlan } from "@/services/enrolments";
import { describeFinal } from "../lib/goalUpdate";
import { describeUpdate, getUpdateLink } from "../lib/updateText";

// enrolment: the update's subject, when a goal may need it. newestFinal: from
// getNewestFinals, for that subject.
export function UpdateRow({ update, teacher, enrolment, newestFinal }) {
    const questionId = useId();
    const linkRef = useRef(null);
    // The answer just saved, which shows before the subjects are read again.
    const [answered, setAnswered] = useState([]);
    const save = useApiAction((moves) =>
        Promise.all(
            moves.map(({ term, fields }) => updateTermPlan(update.enrolmentId, term, fields)),
        ),
    );
    const final = describeFinal(
        update,
        enrolment && applyTargetMoves(enrolment, answered),
        newestFinal,
    );
    const question = final?.question;

    // The buttons the focus was on are gone.
    useEffect(() => {
        if (answered.length > 0) linkRef.current.focus();
    }, [answered]);

    async function answer(value) {
        const moves = getAnswerMoves(question.changes, update.changeId, value);
        const { ok } = await save.run(moves);
        if (ok) setAnswered(moves);
    }

    return (
        <li className="border-b border-border last:border-b-0">
            <Link
                ref={linkRef}
                to={getUpdateLink(update)}
                className="flex flex-col gap-0.5 rounded-lg px-3 py-2.5 type-small text-foreground no-underline outline-none hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-3 focus-visible:ring-ring"
            >
                <span className="wrap-anywhere">
                    {final?.text ?? describeUpdate(update, teacher)}
                </span>
                <time dateTime={update.at} className="text-muted-foreground">
                    {formatWhen(update.at)}
                </time>
            </Link>
            {question && (
                <div className="flex flex-col gap-2 px-3 pt-1 pb-3">
                    <p id={questionId} className="m-0 type-small font-semibold wrap-anywhere">
                        {question.text}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <Button
                            type="button"
                            size="sm"
                            disabled={save.pending}
                            aria-describedby={questionId}
                            onClick={() => answer("changed")}
                        >
                            {question.change}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={save.pending}
                            aria-describedby={questionId}
                            onClick={() => answer("kept")}
                        >
                            {question.keep}
                        </Button>
                    </div>
                    {save.error && (
                        <p role="alert" className="m-0 type-small text-destructive">
                            Your answer wasn&apos;t saved. {save.error.message}
                        </p>
                    )}
                </div>
            )}
        </li>
    );
}
