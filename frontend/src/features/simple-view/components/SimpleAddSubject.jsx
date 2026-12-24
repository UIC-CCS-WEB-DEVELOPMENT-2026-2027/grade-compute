// Adding a subject in Simple view (F29): the class code first, or a short
// form for a student who has none.
import { useState } from "react";
import { KeyRoundIcon, PencilIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { JoinClassForm } from "@/features/subjects/components/JoinClassForm";
import { SimpleAddByHand } from "./SimpleAddByHand";

// enrolments: the student's current ones. initialSection: their own section.
// onAdded(enrolment): after joining or adding. onCancel(): closes it.
export function SimpleAddSubject({ enrolments, initialSection, onAdded, onCancel }) {
    const [hasCode, setHasCode] = useState(true);
    const Icon = hasCode ? PencilIcon : KeyRoundIcon;

    return (
        <div className="flex flex-col items-start gap-4">
            <div className="w-full">
                {hasCode ? (
                    <JoinClassForm onJoined={onAdded} onCancel={onCancel} focusRequest={1} />
                ) : (
                    <SimpleAddByHand
                        enrolments={enrolments}
                        initialSection={initialSection}
                        onAdded={onAdded}
                        onCancel={onCancel}
                    />
                )}
            </div>
            <Button variant="link" className="px-1" onClick={() => setHasCode(!hasCode)}>
                <Icon data-icon="inline-start" aria-hidden="true" />
                {hasCode ? "I don't have a code" : "I have a class code"}
            </Button>
        </div>
    );
}
