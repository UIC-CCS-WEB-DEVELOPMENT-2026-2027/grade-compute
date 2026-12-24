// The student side of the sign-in page's try-it hero (spec/features.md F1,
// T-12): a few criteria with their weights and scores and a target. A blank
// score is a criterion still to come; the card shows the grade so far and the
// average the blank ones need.
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { getStudentResult, isEntryInvalid, WEIGHT_MIN } from "@/features/auth/lib/tryIt";
import { formatGrade } from "@/lib/format";

const NUMBER_INPUT = "w-20 text-center tabular-nums";

// What the blank criteria need, in words, or null when there is nothing to
// work out.
function neededText({ status, required }) {
    if (status === "required") return formatGrade(required);
    if (status === "reached") return "Target already reached";
    if (status === "impossible") return "Out of reach (needs over 100%)";
    return null;
}

export function StudentTryIt({ criteria, target, onCriterionChange, onTargetChange }) {
    const result = getStudentResult(criteria, target);
    const needed = neededText(result);

    return (
        <div className="flex flex-col gap-4">
            <Table>
                <TableHeader>
                    <TableRow className="hover:bg-transparent">
                        <TableHead scope="col">Criterion</TableHead>
                        <TableHead scope="col" className="text-center">
                            Weight (%)
                        </TableHead>
                        <TableHead scope="col" className="text-center">
                            Score (%)
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {criteria.map(({ id, name, weight, score }) => (
                        <TableRow key={id} className="hover:bg-transparent">
                            <TableHead scope="row" className="font-normal">
                                {name}
                            </TableHead>
                            <TableCell className="text-center">
                                <Input
                                    className={NUMBER_INPUT}
                                    inputMode="decimal"
                                    aria-label={`${name} weight (%)`}
                                    aria-invalid={isEntryInvalid(weight, WEIGHT_MIN, 100)}
                                    value={weight}
                                    onChange={(event) =>
                                        onCriterionChange(id, "weight", event.target.value)
                                    }
                                />
                            </TableCell>
                            <TableCell className="text-center">
                                <Input
                                    className={NUMBER_INPUT}
                                    inputMode="decimal"
                                    placeholder="To come"
                                    aria-label={`${name} score (%)`}
                                    aria-invalid={isEntryInvalid(score, 0, 100)}
                                    value={score}
                                    onChange={(event) =>
                                        onCriterionChange(id, "score", event.target.value)
                                    }
                                />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            <Field orientation="horizontal" className="justify-between">
                <FieldLabel htmlFor="try-it-target">Target grade (%)</FieldLabel>
                <Input
                    id="try-it-target"
                    className={NUMBER_INPUT}
                    inputMode="decimal"
                    aria-invalid={isEntryInvalid(target, 0, 100)}
                    value={target}
                    onChange={(event) => onTargetChange(event.target.value)}
                />
            </Field>
            <dl
                className="m-0 grid gap-3 rounded-lg border border-primary/20 bg-secondary px-4 py-3 sm:grid-cols-2"
                aria-live="polite"
            >
                <div className="flex flex-col gap-0.5">
                    <dt className="type-small text-muted-foreground">Grade so far</dt>
                    <dd className="m-0 type-card-title">{formatGrade(result.gradeSoFar)}</dd>
                </div>
                {needed && (
                    <div className="flex flex-col gap-0.5">
                        <dt className="type-small text-muted-foreground">Needed on what's left</dt>
                        <dd className="m-0 type-card-title text-primary">{needed}</dd>
                    </div>
                )}
            </dl>
        </div>
    );
}
