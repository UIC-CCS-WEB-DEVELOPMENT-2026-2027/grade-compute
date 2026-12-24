// "See your question" (F28, T-JM-123): what the student asked about one task,
// with its evidence, where it is and the professor's reply. The newest is
// first when they asked more than once.
import { ScoreQuestionText } from "@/components/ScoreQuestionText";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { formatWhen } from "@/lib/format";
import { describeStudentStatus } from "@/lib/questions";

// task and name: what they are about. questions: the task's, newest first.
// finalFocus: what takes the focus when the dialog closes. onClose().
export function QuestionDialog({ task, name, questions, finalFocus, onClose }) {
    const teacher = useTeacherWord();
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
                finalFocus={finalFocus}
            >
                <DialogHeader className="pr-10">
                    <DialogTitle className="wrap-anywhere">
                        Your {questions.length === 1 ? "question" : "questions"} about {name}
                    </DialogTitle>
                    <DialogDescription>Only you and your {teacher} see this.</DialogDescription>
                </DialogHeader>
                <ul className="m-0 flex min-w-0 list-none flex-col gap-4 p-0">
                    {questions.map((question) => (
                        <li
                            key={question.id}
                            className="flex min-w-0 flex-col gap-3 border-t border-border pt-4"
                        >
                            <p className="m-0 flex flex-wrap items-center gap-2 type-small text-muted-foreground">
                                <Badge variant="outline">
                                    {describeStudentStatus(question.status, teacher)}
                                </Badge>
                                {formatWhen(question.createdAt)}
                            </p>
                            <ScoreQuestionText
                                question={question}
                                maxScore={task.maxScore}
                                scoreLabel="Your score, as you sent it"
                                replyLabel={`Your ${teacher}'s reply`}
                            />
                        </li>
                    ))}
                </ul>
            </DialogContent>
        </Dialog>
    );
}
