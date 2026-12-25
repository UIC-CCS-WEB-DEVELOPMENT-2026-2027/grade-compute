// The parent's requests that aren't approved yet, or weren't approved
// (spec/roles/parent.md §2, T-JM-76): where each one stands, and its note when
// it has one. A request names the student number the parent typed, not the student
// (T-JM-169).
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { REQUEST_STATUS_LABELS, requestTitle } from "@/features/parent/lib/linkRequest";
import { cn } from "@/lib/utils";

// requests: the parent's links that aren't approved, newest first.
export function ParentRequests({ requests }) {
    return (
        <Card>
            <CardHeader>
                <h2 className="m-0 type-section-title text-foreground">Requests</h2>
            </CardHeader>
            <CardContent>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {requests.map((request) => (
                        <li
                            key={request.id}
                            className={cn(
                                "flex flex-col gap-2 rounded-lg border px-4 py-3",
                                request.status === "rejected"
                                    ? "border-border bg-muted"
                                    : "border-highlight-strong bg-highlight-soft",
                            )}
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex min-w-0 flex-col">
                                    <span className="type-body font-semibold wrap-anywhere text-foreground">
                                        {requestTitle(request)}
                                    </span>
                                    <span className="type-small text-muted-foreground">
                                        as {request.relationship}
                                    </span>
                                </div>
                                <Badge
                                    variant="outline"
                                    className={cn(
                                        "h-auto bg-card px-2.5 py-1 whitespace-normal",
                                        request.status !== "rejected" &&
                                            "border-highlight-strong text-highlight-text",
                                    )}
                                >
                                    {REQUEST_STATUS_LABELS[request.status]}
                                </Badge>
                            </div>
                            {request.status === "rejected" && (
                                <p className="m-0 type-small text-muted-foreground">
                                    This request wasn&apos;t approved.
                                    {request.note && (
                                        <>
                                            {" "}
                                            <span className="font-semibold text-foreground">
                                                Note:
                                            </span>{" "}
                                            {request.note}
                                        </>
                                    )}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}
