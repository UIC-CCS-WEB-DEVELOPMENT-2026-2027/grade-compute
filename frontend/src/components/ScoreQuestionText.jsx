// What a question about a score says (F28), the same for the student who sent
// it and the professor who reads it: the details, the student's own score if
// they included it, the evidence, and the reply.
import { EvidenceFiles } from "@/components/EvidenceFiles";
import { formatWhen } from "@/lib/format";

function Part({ label, children }) {
    return (
        <div className="flex flex-col gap-1">
            <span className="type-small font-semibold text-foreground">{label}</span>
            {children}
        </div>
    );
}

// question: from the API. maxScore: its task's. scoreLabel and replyLabel:
// whose score and reply they are, for this reader.
export function ScoreQuestionText({ question, maxScore, scoreLabel, replyLabel }) {
    const text = "m-0 type-body wrap-anywhere whitespace-pre-wrap text-foreground";
    return (
        <div className="flex flex-col gap-3">
            <p className={text}>{question.details}</p>
            {question.includedScore !== null && (
                <Part label={scoreLabel}>
                    <p className={text}>
                        {question.includedScore} / {maxScore}
                    </p>
                </Part>
            )}
            {question.files.length > 0 && (
                <Part label="Evidence">
                    <EvidenceFiles files={question.files} />
                </Part>
            )}
            {question.reply && (
                <Part label={replyLabel}>
                    <p className={text}>{question.reply}</p>
                    <small className="type-small text-muted-foreground">
                        {formatWhen(question.repliedAt)}
                    </small>
                </Part>
            )}
        </div>
    );
}
