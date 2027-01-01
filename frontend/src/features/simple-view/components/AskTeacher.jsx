// "Ask my teacher" about one of the teacher's tasks in Simple view (F29): the
// button, where the student's question is, and F28's own dialogs.
import { useRef, useState } from "react";
import { MessageCircleQuestionMarkIcon, MessagesSquareIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AskAboutScoreDialog } from "@/features/term-records/components/AskAboutScoreDialog";
import { QuestionDialog } from "@/features/term-records/components/QuestionDialog";
import { getTermGrade } from "@/lib/gradeStatus";
import { canAsk, describeStudentStatus, questionsAbout } from "@/lib/questions";

// termKey: the task's term. task: the teacher's ({ id, maxScore,
// studentReportedScore }). name: what its row calls it. questions: the
// student's in this subject, once read. onRefused(): the grades were finalized
// meanwhile. Nothing shows for a task of the student's own, or in a subject
// without a teacher here.
export function AskTeacher({ enrolment, termKey, task, name, questions, onRefused }) {
    const areaRef = useRef(null);
    const [dialog, setDialog] = useState(null);
    const { isProfessorsClass } = enrolment.class;
    if (!isProfessorsClass || task.isCustomTask) return null;

    const asked = questionsAbout(questions, task.id);
    const isOpen = canAsk(asked, getTermGrade(enrolment, termKey).gradeStatus);
    if (!isOpen && asked.length === 0) return null;
    const dialogProps = {
        task,
        name,
        // Once sent, Ask gives way to See my question.
        finalFocus: () => areaRef.current?.querySelector("button"),
        onClose: () => setDialog(null),
    };

    return (
        <div ref={areaRef} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {asked.length > 0 && (
                <p className="m-0 type-body text-muted-foreground">
                    My question:{" "}
                    <span className="font-semibold text-foreground">
                        {describeStudentStatus(asked[0].status, "teacher")}
                    </span>
                </p>
            )}
            {asked.length > 0 && (
                <Button
                    type="button"
                    variant="outline"
                    aria-label={`See my question about ${name}`}
                    onClick={() => setDialog("see")}
                >
                    <MessagesSquareIcon data-icon="inline-start" aria-hidden="true" />
                    See my question
                </Button>
            )}
            {isOpen && (
                <Button
                    type="button"
                    variant="outline"
                    aria-label={`Ask my teacher about ${name}`}
                    onClick={() => setDialog("ask")}
                >
                    <MessageCircleQuestionMarkIcon data-icon="inline-start" aria-hidden="true" />
                    Ask my teacher
                </Button>
            )}
            {dialog === "ask" && (
                <AskAboutScoreDialog
                    enrolmentId={enrolment.id}
                    onRefused={onRefused}
                    {...dialogProps}
                />
            )}
            {dialog === "see" && <QuestionDialog questions={asked} {...dialogProps} />}
        </div>
    );
}
