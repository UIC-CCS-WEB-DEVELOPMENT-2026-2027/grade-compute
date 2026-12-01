// "Requests awaiting verification" on My Subjects (F3; spec/roles/admin.md
// §5): the subjects the student added themselves whose request waits for the
// school, waits for the student's answer to a proposed link, or was rejected.
// A proposed link lists what linking changes (spec/roles/professor.md §6), and
// the student links it or declines it. Nothing shows when there are none.
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { getVerificationRequests } from "@/lib/subjects";
import { useApiAction } from "@/hooks/useApiAction";
import { acceptLink, declineLink } from "@/services/enrolments";

const STATUS_LABELS = {
    link_proposed: "Link proposed",
    pending: "Waiting",
    rejected: "Not verified",
};

const STATUS_VARIANTS = {
    link_proposed: "default",
    pending: "secondary",
    rejected: "outline",
};

// The API's words for an answer to a link that no longer waits for one.
const NOT_PROPOSED = "This link is no longer waiting for your answer.";

// What accepting a proposed link changes (spec/roles/professor.md §6).
const LINK_CHANGES = [
    "The grading rule becomes your professor's.",
    "Your professor's tasks and official scores appear.",
    "Your own tasks stay, with your scores. Any under a part your professor's rule doesn't have won't count.",
    "Your targets carry over. Sandbox draft scores are dropped.",
];

function RequestItem({ request }) {
    const accept = useApiAction(acceptLink);
    const decline = useApiAction(declineLink);
    const pending = accept.pending || decline.pending;
    const error = accept.error ?? decline.error;
    const titleId = `request-${request.requestId}-title`;

    function answer(action, other) {
        if (pending) return;
        other.clearError();
        action.run(request.requestId);
    }

    return (
        <li className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3 max-sm:flex-col">
                <div className="flex flex-col">
                    <span className="type-small tracking-wide text-muted-foreground">
                        {request.subjectCode}
                    </span>
                    <h3 id={titleId} className="m-0 type-body font-semibold text-foreground">
                        {request.subjectName}
                    </h3>
                    {request.professor && (
                        <span className="type-small text-muted-foreground">
                            {request.professor}
                        </span>
                    )}
                </div>
                <Badge variant={STATUS_VARIANTS[request.status]} className="h-auto px-3 py-1">
                    {STATUS_LABELS[request.status]}
                </Badge>
            </div>

            {request.status === "pending" && (
                <p className="m-0 type-small text-muted-foreground">
                    Waiting for the school to match it with your professor&apos;s class. You can use
                    it meanwhile.
                </p>
            )}

            {request.status === "rejected" && (
                <div className="flex flex-col gap-1 type-small text-muted-foreground">
                    <p className="m-0">
                        The school couldn&apos;t verify this subject. You can keep using it.
                    </p>
                    {request.note && (
                        <p className="m-0">
                            <span className="font-semibold text-foreground">
                                The school&apos;s note:
                            </span>{" "}
                            {request.note}
                        </p>
                    )}
                </div>
            )}

            {request.status === "link_proposed" && (
                <>
                    <div className="flex flex-col gap-1.5">
                        <p className="m-0 type-small font-semibold text-foreground">
                            Your professor has this subject in CompUGrade. Link it to see official
                            scores?
                        </p>
                        <ul className="m-0 flex list-disc flex-col gap-1 pl-5 type-small text-muted-foreground">
                            {LINK_CHANGES.map((line) => (
                                <li key={line}>{line}</li>
                            ))}
                        </ul>
                    </div>
                    <ServerStartingNotice show={accept.isSlow || decline.isSlow} className="m-0" />
                    {error && (
                        <Alert variant="destructive" aria-live="assertive">
                            <AlertDescription className="text-destructive">
                                {error.status === 409 ? NOT_PROPOSED : error.message}
                            </AlertDescription>
                        </Alert>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            disabled={pending}
                            onClick={() => answer(accept, decline)}
                        >
                            {accept.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {accept.pending ? "Linking…" : "Link it"}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            className="bg-card"
                            disabled={pending}
                            onClick={() => answer(decline, accept)}
                        >
                            {decline.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {decline.pending ? "Declining…" : "Decline"}
                        </Button>
                    </div>
                </>
            )}
        </li>
    );
}

// enrolments: the semester's enrolments, as GET /api/enrolments returns them.
export function VerificationRequests({ enrolments }) {
    const requests = getVerificationRequests(enrolments);
    if (requests.length === 0) return null;

    return (
        <Card className="gap-6" role="region" aria-labelledby="verification-requests-title">
            <CardHeader>
                <h2
                    id="verification-requests-title"
                    className="m-0 type-section-title text-foreground"
                >
                    Requests awaiting verification
                </h2>
                <p className="mt-1.5 type-small text-muted-foreground">
                    The school checks each subject you added yourself against your professor&apos;s
                    class.
                </p>
            </CardHeader>
            <CardContent>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {requests.map((request) => (
                        <RequestItem key={request.requestId} request={request} />
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}
