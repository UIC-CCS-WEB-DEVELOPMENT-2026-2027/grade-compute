// The parent's requests that aren't approved yet, or weren't approved
// (spec/roles/parent.md §2, T-JM-76): where each one stands. Nothing says
// whether the student or the school said no; the school's note shows when it
// wrote one.
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { REQUEST_STATUS_LABELS } from "@/features/parent/lib/linkRequest";

// requests: the parent's links that aren't approved, newest first.
export function ParentRequests({ requests }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <h2 className="m-0 type-card-title">Requests</h2>
                </CardTitle>
            </CardHeader>
            <CardContent>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {requests.map((request) => (
                        <li
                            key={request.id}
                            className="flex flex-col gap-2 rounded-lg border border-border p-4"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex min-w-0 flex-col">
                                    <span className="type-body font-semibold wrap-anywhere text-foreground">
                                        {request.student.name}
                                    </span>
                                    <span className="type-small text-muted-foreground">
                                        as {request.relationship}
                                    </span>
                                </div>
                                <Badge
                                    variant={
                                        request.status === "rejected" ? "outline" : "secondary"
                                    }
                                    className="h-auto px-3 py-1 whitespace-normal"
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
                                                The school&apos;s note:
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
