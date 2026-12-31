// Moves the student's own subject to another rule (F7, T-JM-191): the rule,
// where the tasks of each criterion go, and the grades before and after. No
// task or score is deleted. Render it only while it should be open.
import { useId, useState } from "react";
import { DialogEyebrowTitle } from "@/components/DialogEyebrowTitle";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { formatGrade } from "@/lib/format";
import { getRuleLeaves, isReadableRule } from "@/lib/rules";
import { changeRule } from "@/services/enrolments";
import { fetchRules } from "@/services/rules";
import { getRuleChangePreview, getStartingMoves, getTaskGroups } from "../lib/ruleChange";

// The select's value for tasks that shouldn't count (a move of null).
const NOT_COUNTED = "none";

// One criterion's tasks and where they go. move: a criterion's id, null (not
// counted), or undefined until the student chooses.
function MoveField({ group, leaves, move, error, onChange }) {
    const id = useId();
    return (
        <Field data-invalid={Boolean(error)} className="gap-1.5">
            <FieldLabel htmlFor={id} className="flex-col items-start gap-0.5">
                {group.label && <span className="font-semibold">{group.label}</span>}
                <span className="type-small font-normal wrap-anywhere text-muted-foreground">
                    {group.titles.join(", ")}
                </span>
            </FieldLabel>
            <NativeSelect
                id={id}
                className="w-full bg-card"
                value={move === null ? NOT_COUNTED : (move ?? "")}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-error` : undefined}
                onChange={(event) =>
                    onChange(event.target.value === NOT_COUNTED ? null : event.target.value)
                }
            >
                {move === undefined && (
                    <NativeSelectOption value="" disabled>
                        Choose a criterion
                    </NativeSelectOption>
                )}
                {leaves.map((leaf) => (
                    <NativeSelectOption key={leaf.id} value={leaf.id}>
                        {leaf.path.join(" › ")}
                    </NativeSelectOption>
                ))}
                <NativeSelectOption value={NOT_COUNTED}>Don&apos;t count these</NativeSelectOption>
            </NativeSelect>
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </Field>
    );
}

// The expected grades now and with the new rule.
function GradePreview({ preview }) {
    const rows = [...preview.terms, { key: "final", label: "Final", ...preview.final }];
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead scope="col">Expected grade</TableHead>
                    <TableHead scope="col" className="text-right">
                        Now
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                        New rule
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map((row) => (
                    <TableRow key={row.key}>
                        <TableHead scope="row">{row.label}</TableHead>
                        <TableCell className="text-right tabular-nums">
                            {formatGrade(row.now)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                            {formatGrade(row.next)}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

// enrolment: the subject, as the page has it. onChanged(enrolment): the saved
// record. onStale(): reads the subject again when its tasks changed meanwhile.
export function ChangeRuleDialog({ enrolment, onClose, onChanged, onStale }) {
    const ruleId = useId();
    const rulesRead = useApiData(["rules"], (signal) => fetchRules({ signal }), { live: false });
    const rules = (rulesRead.data ?? []).filter(isReadableRule);
    const [newRuleId, setNewRuleId] = useState(null);
    // What the student chose; the other criteria start on their match.
    const [picked, setPicked] = useState({});
    const [showMissing, setShowMissing] = useState(false);
    const save = useApiAction(changeRule);

    const newRule = rules.find((rule) => rule.id === newRuleId);
    const groups = getTaskGroups(enrolment);
    const moves = newRule ? { ...getStartingMoves(groups, newRule), ...picked } : {};
    const leaves = getRuleLeaves(newRule);
    const preview = newRule && getRuleChangePreview(enrolment, newRule, moves);
    const isMissing = groups.some((group) => moves[group.key] === undefined);
    const fieldErrors = save.error?.fieldErrors ?? {};
    const groupsNow = (counted) => groups.filter((group) => group.counted === counted);

    function chooseRule(id) {
        setNewRuleId(id);
        setPicked({});
        setShowMissing(false);
        save.clearError();
    }

    async function confirmChange() {
        if (isMissing) {
            setShowMissing(true);
            return;
        }
        const result = await save.run(enrolment.id, {
            computationRuleId: newRule.id,
            moves: Object.fromEntries(groups.map(({ key }) => [key, moves[key]])),
        });
        if (result.ok) onChanged(result.data);
        else if (result.error?.fieldErrors.moves || result.error?.status === 403) onStale();
    }

    const moveField = (group) => (
        <MoveField
            key={group.key}
            group={group}
            leaves={leaves}
            move={moves[group.key]}
            error={
                showMissing && moves[group.key] === undefined
                    ? "Choose where these tasks go."
                    : undefined
            }
            onChange={(move) => setPicked((current) => ({ ...current, [group.key]: move }))}
        />
    );

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !save.pending) onClose();
            }}
            disablePointerDismissal
        >
            <DialogContent
                showCloseButton={false}
                className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto p-6 type-body max-sm:px-4 sm:max-w-2xl"
            >
                <DialogHeader className="gap-3">
                    <DialogEyebrowTitle eyebrow="Change rule">
                        Change the rule of {enrolment.class.subjectCode}?
                    </DialogEyebrowTitle>
                    <DialogDescription>
                        Your tasks and scores stay saved. Upcoming tasks and expected percentages in
                        the sandbox start again.
                    </DialogDescription>
                </DialogHeader>

                <Field data-invalid={Boolean(fieldErrors.computationRuleId)} className="gap-1.5">
                    <FieldLabel htmlFor={ruleId} className="font-semibold">
                        New rule
                    </FieldLabel>
                    {rulesRead.isLoading ? (
                        <Skeleton className="h-control w-full" />
                    ) : rulesRead.error ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <FieldError>The grading rules couldn&apos;t be loaded.</FieldError>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={rulesRead.reload}
                            >
                                Try again
                            </Button>
                        </div>
                    ) : (
                        <NativeSelect
                            id={ruleId}
                            className="w-full bg-card"
                            value={newRuleId ?? ""}
                            disabled={save.pending}
                            onChange={(event) => chooseRule(Number(event.target.value))}
                        >
                            {newRuleId === null && (
                                <NativeSelectOption value="" disabled>
                                    Choose a rule
                                </NativeSelectOption>
                            )}
                            {rules.map((rule) => (
                                <NativeSelectOption key={rule.id} value={rule.id}>
                                    {rule.id === enrolment.rule?.id
                                        ? `${rule.ruleName} (now)`
                                        : rule.ruleName}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                    )}
                    {fieldErrors.computationRuleId && (
                        <FieldError>{fieldErrors.computationRuleId}</FieldError>
                    )}
                </Field>

                {newRule && (
                    <>
                        {groupsNow(true).length > 0 && (
                            <section className="flex flex-col gap-3">
                                <h3 className="m-0 type-body font-semibold text-foreground">
                                    Where your tasks go
                                </h3>
                                {groupsNow(true).map(moveField)}
                            </section>
                        )}
                        {groupsNow(false).length > 0 && (
                            <section className="flex flex-col gap-3">
                                <h3 className="m-0 type-body font-semibold text-foreground">
                                    Not counted now
                                </h3>
                                {groupsNow(false).map(moveField)}
                            </section>
                        )}
                        <GradePreview preview={preview} />
                        {preview.lostTaskCount > 0 && (
                            <p
                                role="status"
                                className="m-0 rounded-lg border border-warning/35 bg-warning-soft px-4 py-3 text-foreground"
                            >
                                {preview.lostTaskCount === 1
                                    ? "1 task stops counting."
                                    : `${preview.lostTaskCount} tasks stop counting.`}
                            </p>
                        )}
                    </>
                )}

                <ServerStartingNotice show={save.isSlow} className="m-0" />
                {save.error && !fieldErrors.computationRuleId && (
                    <p
                        role="alert"
                        className="m-0 rounded-lg border border-warning/35 bg-warning-soft px-4 py-3 text-foreground"
                    >
                        {fieldErrors.moves ?? save.error.message}
                    </p>
                )}

                <DialogFooter className="-mx-6 -mb-6 px-6 max-sm:-mx-4 max-sm:px-4">
                    <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                    <Button disabled={!newRule || save.pending} onClick={confirmChange}>
                        {save.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {save.pending ? "Changing…" : "Change rule"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
