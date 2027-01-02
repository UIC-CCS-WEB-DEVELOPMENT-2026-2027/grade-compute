// The choices of one conflict as cards with a radio button. Nothing is chosen in
// advance (spec/roles/professor.md §12, "Conflicts").
import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { OTHER, TYPED } from "@/features/professor/import/lib/conflictChoices";
import { cn } from "@/lib/utils";

// labelledBy: the id of the question. choices: getChoices'. draft: toDraft's.
// error: what is wrong with a typed number, a date or the list, or "".
// onChange(draft).
export function ConflictChoices({ labelledBy, choices, draft, error, onChange }) {
    const id = useId();
    const describedBy = error ? `${id}-error` : undefined;
    return (
        <>
            <RadioGroup
                aria-labelledby={labelledBy}
                value={draft.key}
                onValueChange={(key) => onChange({ ...draft, key })}
                className={cn(choices.length === 2 && "md:grid-cols-2")}
            >
                {choices.map(({ key, title, lines, list, input }) => (
                    <div
                        key={key}
                        className="flex flex-col gap-2 rounded-lg border border-input px-4 py-2.5 transition-colors hover:border-primary has-data-checked:border-primary has-data-checked:bg-secondary"
                    >
                        <Label className="min-h-9 cursor-pointer items-start gap-3 font-normal tap:min-h-11">
                            <RadioGroupItem value={key} className="mt-0.5" />
                            <span className="flex min-w-0 flex-col gap-0.5 type-small wrap-anywhere">
                                <strong className="font-semibold text-foreground">{title}</strong>
                                {lines.map((line) => (
                                    <span key={line} className="text-muted-foreground">
                                        {line}
                                    </span>
                                ))}
                            </span>
                        </Label>
                        {key === TYPED && (
                            <Input
                                aria-label={title}
                                aria-describedby={describedBy}
                                aria-invalid={Boolean(error) && draft.key === TYPED}
                                type={input === "date" ? "date" : "text"}
                                inputMode={input === "date" ? undefined : "numeric"}
                                autoComplete="off"
                                value={draft.text}
                                onChange={(event) =>
                                    onChange({ ...draft, key: TYPED, text: event.target.value })
                                }
                                className={cn("ml-7 bg-card", input === "date" ? "w-44" : "w-28")}
                            />
                        )}
                        {key === OTHER && (
                            <NativeSelect
                                aria-label={title}
                                aria-describedby={describedBy}
                                aria-invalid={Boolean(error) && draft.key === OTHER}
                                value={draft.other}
                                onChange={(event) =>
                                    onChange({ ...draft, key: OTHER, other: event.target.value })
                                }
                                className="ml-7 w-auto max-w-full self-start bg-card"
                            >
                                <NativeSelectOption value="" disabled>
                                    Choose one
                                </NativeSelectOption>
                                {list.map(({ value, name, detail }) => (
                                    <NativeSelectOption key={value} value={String(value)}>
                                        {detail ? `${name} (${detail})` : name}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        )}
                    </div>
                ))}
            </RadioGroup>
            {error && (
                <p id={`${id}-error`} role="alert" className="m-0 type-small text-destructive">
                    {error}
                </p>
            )}
        </>
    );
}
