// The page a parent's or guardian's link opens, /consent (F31, T-JM-128): whose
// request it is, the Privacy Notice, and their answer. It works without an account.
// The link leaves the address at once and is kept only in memory, because it is their
// only key: the same link later takes the agreement back.
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { NoticeSummary } from "@/features/privacy/components/NoticeSummary";
import { ParentConsentForm } from "@/features/privacy/components/ParentConsentForm";
import { RefuseConsentDialog } from "@/features/privacy/components/RefuseConsentDialog";
import { readConsentLink } from "@/features/privacy/lib/consentLink";
import { useApiAction } from "@/hooks/useApiAction";
import { formatDate } from "@/lib/format";
import { checkConsentLink, refuseAsParent } from "@/services/consent";

const OVER = "This link doesn't work any more. Ask the student to send a new one.";

// After a reload too: the link has left the address, but it still works.
const NO_LINK = "Open the link in our email again. This page needs it.";

const TEXT = "m-0 type-body wrap-anywhere text-foreground";

const TITLES = {
    agreed: "Thank you",
    refused: "Your answer is saved",
    noLink: "Open the link again",
};

export function Consent() {
    const location = useLocation();
    const navigate = useNavigate();
    // hash: the address it was read from, so another link opened in this tab counts too.
    const [opened, setOpened] = useState(() => ({
        hash: location.hash,
        token: readConsentLink(location.hash),
    }));

    if (location.hash && location.hash !== opened.hash) {
        setOpened({ hash: location.hash, token: readConsentLink(location.hash) });
    }
    useEffect(() => {
        if (location.hash) navigate(location.pathname, { replace: true });
    }, [location.hash, location.pathname, navigate]);

    return (
        <main className="flex min-h-dvh items-start justify-center bg-background p-4 md:p-6">
            <Card className="w-full max-w-xl">
                <CardContent className="flex flex-col gap-5">
                    <ParentAnswer key={opened.token} token={opened.token} />
                </CardContent>
            </Card>
        </main>
    );
}

// token: the link's, or null when the address holds none.
function ParentAnswer({ token }) {
    const titleRef = useRef(null);
    // { student, agreedAt }, once the API knows the link.
    const [request, setRequest] = useState(null);
    // What came of it here: "agreed", "refused", "over" for a link that doesn't work, or
    // "noLink" for an address without one.
    const [outcome, setOutcome] = useState(token ? null : "noLink");
    const [isRefusing, setIsRefusing] = useState(false);
    const check = useApiAction(checkConsentLink);
    const refuse = useApiAction(refuseAsParent);
    const { run } = check;

    async function open() {
        const { ok, data, error } = await run(token);
        if (ok) setRequest(data);
        else if (error?.fieldErrors.token) setOutcome("over");
    }
    const openOnce = useRef(open);
    useEffect(() => {
        if (token) openOnce.current();
    }, [token]);

    // An answer changes the page under the keyboard's place: start at its top.
    useEffect(() => {
        if (outcome) titleRef.current?.focus();
    }, [outcome]);

    async function confirmRefusal() {
        const { ok, error } = await refuse.run(token);
        if (!ok && !error?.fieldErrors.token) return;
        setIsRefusing(false);
        setOutcome(ok ? "refused" : "over");
    }

    const student = <strong className="font-semibold">{request?.student}</strong>;
    let body;
    if (outcome === "over") {
        body = <p className={TEXT}>{OVER}</p>;
    } else if (outcome === "noLink") {
        body = <p className={TEXT}>{NO_LINK}</p>;
    } else if (outcome === "agreed") {
        body = (
            <p className={TEXT}>
                {student} can use CompUGrade now. Keep our email: its link also takes your agreement
                back.
            </p>
        );
    } else if (outcome === "refused") {
        body = <p className={TEXT}>{student}&apos;s account is closed, and it will be deleted.</p>;
    } else if (request?.agreedAt) {
        body = (
            <>
                <p className={TEXT}>
                    You agreed on {formatDate(request.agreedAt)} that {student} can use CompUGrade.
                </p>
                <StudentsNotice />
                <div>
                    <Button type="button" variant="outline" onClick={() => setIsRefusing(true)}>
                        Take back my agreement
                    </Button>
                </div>
            </>
        );
    } else if (request) {
        body = (
            <>
                <p className={TEXT}>
                    {student} says you are their parent or guardian. They are under 18, so they need
                    your agreement to use CompUGrade, an app for following school grades.
                </p>
                <StudentsNotice />
                <ParentConsentForm
                    token={token}
                    onAgreed={() => setOutcome("agreed")}
                    onLinkOver={() => setOutcome("over")}
                    onRefuse={() => setIsRefusing(true)}
                />
            </>
        );
    } else if (check.error) {
        body = (
            <EmptyState
                title="This request couldn't be loaded"
                description={check.error.message}
                actions={
                    <Button type="button" variant="outline" onClick={open}>
                        <RotateCcw data-icon="inline-start" aria-hidden="true" />
                        Try again
                    </Button>
                }
            />
        );
    } else {
        body = (
            <div className="flex flex-col gap-4" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the request…
                </span>
                <ServerStartingNotice show={check.isSlow} className="m-0 empty:-mt-4" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-32 w-full" />
            </div>
        );
    }

    return (
        <>
            <h1
                ref={titleRef}
                tabIndex={-1}
                className="m-0 type-page-title text-foreground outline-none"
            >
                {TITLES[outcome] ??
                    (request?.agreedAt ? "Your agreement" : "A student needs your agreement")}
            </h1>
            {body}
            <RefuseConsentDialog
                open={isRefusing}
                student={request?.student}
                hasAgreed={Boolean(request?.agreedAt)}
                refuse={refuse}
                onConfirm={confirmRefusal}
                onClose={() => setIsRefusing(false)}
            />
        </>
    );
}

// The notice speaks to the person whose account it is.
function StudentsNotice() {
    return (
        <div className="flex flex-col gap-3">
            <p className="m-0 type-small text-muted-foreground">
                In this notice, &quot;you&quot; means the student.
            </p>
            <NoticeSummary />
        </div>
    );
}
