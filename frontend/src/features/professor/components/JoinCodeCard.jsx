// A class's join code (spec/roles/professor.md §3, T-JM-65): shown with Copy,
// New code (the old one stops working) and Turn off (nobody can join until a
// new code is made). A finalized class shows only the code (§15, T-JM-120).
import { useState } from "react";
import { CopyIcon } from "lucide-react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { isFinalized } from "@/features/professor/lib/gradeStatus";
import { useApiAction } from "@/hooks/useApiAction";
import { useNeedsEmail } from "@/hooks/useNeedsEmail";
import { makeJoinCode, turnOffJoinCode } from "@/services/classes";

// schoolClass: the class (ProfessorClassResource). onChanged(class): the API's answer.
export function JoinCodeCard({ schoolClass, onChanged }) {
    const [copied, setCopied] = useState("");
    const needsEmail = useNeedsEmail();
    const renew = useApiAction(makeJoinCode);
    const turnOff = useApiAction(turnOffJoinCode);
    const busy = renew.pending || turnOff.pending;
    const error = renew.error ?? turnOff.error;
    const code = schoolClass.joinCode;
    const closed = isFinalized(schoolClass);
    let about = "Joining is off. Make a new code to let students join again.";
    if (closed) {
        about = code
            ? "The grades are finalized, so nobody can join with this code."
            : "The grades are finalized, so nobody can join this class.";
    } else if (code) about = "Students join this class with this code, from Add subject.";

    // A new code answers the class with it; turning joining off answers nothing.
    async function run(action) {
        setCopied("");
        const result = await action.run(schoolClass.id);
        if (result.ok) onChanged(result.data ?? { ...schoolClass, joinCode: null });
    }

    async function copy() {
        try {
            await navigator.clipboard.writeText(code);
            setCopied("Code copied.");
        } catch {
            setCopied("Select the code and copy it yourself.");
        }
    }

    return (
        <Card>
            <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                    <h2 className="m-0 type-section-title text-foreground">Class code</h2>
                    <p className="m-0 type-small text-muted-foreground">{about}</p>
                </div>
                {(code || !closed) && (
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/20 bg-secondary px-4 py-3">
                        {code && (
                            <output
                                aria-label="Class code"
                                className="mr-auto font-mono type-section-title tracking-widest text-primary"
                            >
                                {code}
                            </output>
                        )}
                        {!closed && (
                            <div className="flex flex-wrap gap-2">
                                {code && (
                                    <Button type="button" variant="outline" onClick={copy}>
                                        <CopyIcon data-icon="inline-start" aria-hidden="true" />
                                        Copy
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => run(renew)}
                                    disabled={busy || needsEmail}
                                >
                                    {renew.pending && (
                                        <Spinner data-icon="inline-start" aria-hidden="true" />
                                    )}
                                    New code
                                </Button>
                                {code && (
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        onClick={() => run(turnOff)}
                                        disabled={busy}
                                    >
                                        {turnOff.pending && (
                                            <Spinner data-icon="inline-start" aria-hidden="true" />
                                        )}
                                        Turn off
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                )}
                {!closed && needsEmail && (
                    <p className="m-0 type-small text-foreground">
                        Confirm your email to make a new code.
                    </p>
                )}
                <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                    {copied}
                </p>
                {!closed && (
                    <ServerStartingNotice
                        show={renew.isSlow || turnOff.isSlow}
                        className="m-0 empty:-mt-4"
                    />
                )}
                {error && (
                    <p role="alert" className="m-0 type-small text-destructive">
                        {error.message}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}
