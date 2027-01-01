// "Privacy" in Settings, Account (F14, F31, T-JM-128): the Privacy Notice, for every
// role, and "I'm 18 now" for a student whose parent or guardian agreed for them.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ConsentForm } from "./ConsentForm";

// user: the signed-in user, whose consent is given.
export function PrivacySection({ user }) {
    // "closed", "open" (agreeing themselves) or "done".
    const [step, setStep] = useState("closed");
    const buttonRef = useRef(null);
    const doneRef = useRef(null);

    // What the keyboard was on is gone, so its place moves to what came of it.
    const shownStep = useRef(step);
    useEffect(() => {
        if (shownStep.current === step) return;
        shownStep.current = step;
        if (step === "closed") buttonRef.current?.focus();
        if (step === "done") doneRef.current?.focus();
    }, [step]);

    return (
        <Card className="gap-0" role="region" aria-labelledby="privacy-title">
            <CardContent className="flex flex-col gap-4">
                <div>
                    <h3 id="privacy-title" className="m-0 mb-1 type-section-title text-foreground">
                        Privacy
                    </h3>
                    <p className="m-0 type-small text-muted-foreground">
                        What CompUGrade keeps about you, who sees it and what you can do.
                    </p>
                </div>
                <div>
                    <Link
                        to="/privacy"
                        className={cn(buttonVariants({ variant: "outline" }), "no-underline")}
                    >
                        Read the Privacy Notice
                    </Link>
                </div>
                {user.isMinor && step !== "done" && (
                    <div className="flex flex-col gap-4 border-0 border-t border-solid border-border pt-4">
                        <p className="m-0 type-small text-foreground">
                            Your parent or guardian agreed to the Privacy Notice for you. Once you
                            are 18, agree to it yourself. Their link then stops working.
                        </p>
                        {step === "open" ? (
                            <ConsentForm
                                user={user}
                                isAdult
                                headingAs="h4"
                                label="Save"
                                onSaved={() => setStep("done")}
                            >
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setStep("closed")}
                                >
                                    Cancel
                                </Button>
                            </ConsentForm>
                        ) : (
                            <div>
                                <Button
                                    ref={buttonRef}
                                    type="button"
                                    onClick={() => setStep("open")}
                                >
                                    I&apos;m 18 now
                                </Button>
                            </div>
                        )}
                    </div>
                )}
                {step === "done" && (
                    <p
                        ref={doneRef}
                        tabIndex={-1}
                        role="status"
                        className="m-0 type-small font-semibold text-success"
                    >
                        You agreed to the Privacy Notice yourself. Your parent&apos;s or
                        guardian&apos;s link doesn&apos;t work any more.
                    </p>
                )}
            </CardContent>
        </Card>
    );
}
