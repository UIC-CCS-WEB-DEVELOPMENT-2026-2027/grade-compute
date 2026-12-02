// Link a verification request to a professor's class (spec/roles/admin.md §5,
// T-JM-72): search the professors' classes by subject code, section or
// professor, pick one, and propose it. The student then answers on My Subjects.
import { useId, useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { describeClass } from "@/features/admin/lib/requests";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { fetchAdminClasses, proposeLink } from "@/services/admin";

// request: the request to link, or null (closed). onClose(). onProposed(request).
export function ProposeLinkDialog({ request, onClose, onProposed }) {
    const propose = useApiAction((classId) => proposeLink(request.id, classId));

    return (
        <Dialog
            open={request !== null}
            onOpenChange={(open) => {
                if (open || propose.pending) return;
                propose.clearError();
                onClose();
            }}
        >
            <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>Link to a professor&apos;s class</DialogTitle>
                    <DialogDescription>
                        {request &&
                            `${request.student.name}'s ${request.subjectCode} (${request.programSection}). They are asked to confirm the link.`}
                    </DialogDescription>
                </DialogHeader>
                {request && (
                    <ProposeLinkForm
                        key={request.id}
                        request={request}
                        propose={propose}
                        onClose={onClose}
                        onProposed={onProposed}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}

function ProposeLinkForm({ request, propose, onClose, onProposed }) {
    const id = useId();
    const [search, setSearch] = useState(request.subjectCode);
    const [query, setQuery] = useState(request.subjectCode);
    const [classId, setClassId] = useState(null);
    const [error, setError] = useState("");
    const classes = useApiData(["admin", "classes", "professor", query], (signal) =>
        fetchAdminClasses({ kind: "professor", search: query }, { signal }),
    );
    const list = classes.data;

    async function handlePropose() {
        if (classId === null) return setError("Choose a class.");
        const result = await propose.run(classId);
        if (result.ok) onProposed(result.data);
        else if (result.error) {
            const { fieldErrors, apiMessage, message } = result.error;
            setError(fieldErrors?.classId ?? apiMessage ?? message);
        }
    }

    let results;
    if (classes.error && !list) {
        results = (
            <p role="alert" className="m-0 type-small text-destructive">
                {classes.error.message}
            </p>
        );
    } else if (!list) {
        results = (
            <div className="flex flex-col gap-2" aria-busy="true">
                <span role="status" className="sr-only">
                    Searching the classes…
                </span>
                <ServerStartingNotice show={classes.isSlow} className="m-0 empty:hidden" />
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
            </div>
        );
    } else if (list.items.length === 0) {
        results = (
            <p className="m-0 type-small text-muted-foreground">
                No professor&apos;s class matches &quot;{query}&quot;. A request whose class
                isn&apos;t in CompUGrade yet stays waiting.
            </p>
        );
    } else {
        results = (
            <RadioGroup
                aria-label="Professor's classes"
                value={classId}
                onValueChange={(value) => {
                    setClassId(value);
                    setError("");
                }}
                className="max-h-72 gap-2 overflow-y-auto"
            >
                {list.items.map((item) => (
                    <Label
                        key={item.id}
                        className="min-h-11 cursor-pointer gap-3 rounded-md border border-input px-3 py-2 font-normal has-data-checked:border-primary has-data-checked:bg-secondary"
                    >
                        <RadioGroupItem value={item.id} />
                        <span className="flex min-w-0 flex-col">
                            <span className="wrap-anywhere text-foreground">
                                {describeClass(item)}
                            </span>
                            <span className="type-small text-muted-foreground">
                                {item.subjectName} · {item.studentCount}{" "}
                                {item.studentCount === 1 ? "student" : "students"}
                            </span>
                        </span>
                    </Label>
                ))}
            </RadioGroup>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            <form
                className="flex flex-col gap-2"
                onSubmit={(event) => {
                    event.preventDefault();
                    setQuery(search.trim());
                    setClassId(null);
                    setError("");
                }}
            >
                <Field>
                    <FieldLabel htmlFor={`${id}-search`}>
                        Search the professors&apos; classes
                    </FieldLabel>
                    <div className="flex flex-wrap gap-3">
                        <Input
                            id={`${id}-search`}
                            type="search"
                            autoComplete="off"
                            className="min-w-0 flex-1 basis-48"
                            value={search}
                            maxLength={100}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                        <Button type="submit" variant="outline">
                            Search
                        </Button>
                    </div>
                    <FieldDescription>
                        A subject code, section or professor. The student typed &quot;
                        {request.professorName || "no professor"}&quot;.
                    </FieldDescription>
                </Field>
            </form>
            {results}
            {error && <FieldError>{error}</FieldError>}
            <ServerStartingNotice show={propose.isSlow} className="m-0 empty:hidden" />
            <DialogFooter>
                <Button variant="outline" disabled={propose.pending} onClick={onClose}>
                    Cancel
                </Button>
                <Button disabled={propose.pending} onClick={handlePropose}>
                    {propose.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    Propose link
                </Button>
            </DialogFooter>
        </div>
    );
}
