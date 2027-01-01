// A rule's settings for every school level (spec/grading-rules.md §4, T-JM-63)
// on the rule page: how a score becomes a percentage, component totals, empty
// tasks, rounding, the passing grade, a grade scale and descriptors. Editable
// while the rule is being edited; otherwise a read-only summary.
import { useId } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";

const CONVERSION_LABELS = {
    none: "None: score ÷ maximum × 100",
    linear: "Linear base: lifts every score toward 100",
    table: "Table: turns the term's initial grade into its grade",
};
const EMPTY_TASK_LABELS = { skip: "Not counted", zero: "Counted as zero" };
const ROUNDING_LABELS = { none: "None", whole: "To a whole number" };

// The three kinds of table: the row value's field and how it is labelled.
const TABLES = {
    conversionTable: { valueKey: "grade", valueLabel: "Grade", numeric: true },
    gradeScale: { valueKey: "value", valueLabel: "Shown as", numeric: false },
    descriptors: { valueKey: "label", valueLabel: "Word", numeric: false },
};

// A number typed in a box: the number, or the text while it isn't one yet.
function toNumberOrText(text) {
    return text.trim() !== "" && Number.isFinite(Number(text)) ? Number(text) : text;
}

// One table's rows: from which grade each row starts, and its value.
function RowsEditor({ name, legend, rows, onChange, error, disabled }) {
    const id = useId();
    const { valueKey, valueLabel, numeric } = TABLES[name];
    const setRow = (index, key, value) =>
        onChange(rows.map((row, at) => (at === index ? { ...row, [key]: value } : row)));

    return (
        <FieldSet data-invalid={Boolean(error)}>
            <FieldLegend variant="label">{legend}</FieldLegend>
            <FieldDescription>
                Each row starts at a grade; the first row starts at 0.
            </FieldDescription>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {rows.map((row, index) => (
                    <li key={index} className="flex flex-wrap items-end gap-2">
                        <Field className="w-28">
                            <FieldLabel htmlFor={`${id}-min-${index}`}>From</FieldLabel>
                            <Input
                                id={`${id}-min-${index}`}
                                inputMode="decimal"
                                value={row.min ?? ""}
                                disabled={disabled}
                                aria-invalid={Boolean(error)}
                                onChange={(event) =>
                                    setRow(index, "min", toNumberOrText(event.target.value))
                                }
                            />
                        </Field>
                        <Field className="w-36">
                            <FieldLabel htmlFor={`${id}-value-${index}`}>{valueLabel}</FieldLabel>
                            <Input
                                id={`${id}-value-${index}`}
                                inputMode={numeric ? "decimal" : undefined}
                                value={row[valueKey] ?? ""}
                                disabled={disabled}
                                aria-invalid={Boolean(error)}
                                onChange={(event) =>
                                    setRow(
                                        index,
                                        valueKey,
                                        numeric
                                            ? toNumberOrText(event.target.value)
                                            : event.target.value,
                                    )
                                }
                            />
                        </Field>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={disabled}
                            aria-label={`Remove row ${index + 1} of ${legend}`}
                            onClick={() => onChange(rows.filter((_, at) => at !== index))}
                        >
                            <XIcon aria-hidden="true" />
                        </Button>
                    </li>
                ))}
            </ul>
            <Button
                type="button"
                variant="outline"
                className="self-start"
                disabled={disabled}
                onClick={() => onChange([...rows, { min: rows.length ? "" : 0, [valueKey]: "" }])}
            >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Add row
            </Button>
            {error && <FieldError>{error}</FieldError>}
        </FieldSet>
    );
}

// Beside a setting that a class record file said nothing about.
function NotInFile({ show }) {
    return (
        show && (
            <FieldDescription className="text-highlight-text">
                Not in your file. Check this.
            </FieldDescription>
        )
    );
}

function rowsSummary(rows, valueKey) {
    return rows.map((row) => `${row.min}+ → ${row[valueKey]}`).join(", ");
}

// The settings as sentences, for a rule that isn't being edited.
function SettingsSummary({ settings }) {
    const lines = [
        [
            "Score conversion",
            settings.conversion === "linear"
                ? `Linear base ${settings.conversionBase}`
                : settings.conversion === "table"
                  ? `Table (${settings.conversionTable.length} rows)`
                  : "None",
        ],
        [
            "Criterion grade",
            settings.componentTotals ? "Total score ÷ total maximum" : "Mean of its tasks",
        ],
        ["Empty tasks", EMPTY_TASK_LABELS[settings.emptyTasks]],
        ["Rounding", ROUNDING_LABELS[settings.rounding]],
        ["Passing grade", `${settings.passingGrade}`],
        [
            "Grade scale",
            settings.gradeScale.length ? rowsSummary(settings.gradeScale, "value") : "None",
        ],
        [
            "Descriptors",
            settings.descriptors.length
                ? rowsSummary(settings.descriptors, "label")
                : "Passing, Below passing, No grades yet",
        ],
    ];
    return (
        <div className="@container">
            <dl className="m-0 grid gap-3 @md:grid-cols-2 @3xl:grid-cols-3">
                {lines.map(([term, value]) => (
                    <div
                        key={term}
                        className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted px-4 py-3"
                    >
                        <dt className="type-small text-muted-foreground">{term}</dt>
                        <dd className="m-0 type-small font-semibold text-foreground wrap-anywhere">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

// settings: the rule's settings (getRuleSettings). isEditing: the fields can be
// changed. onChange(name, value): one setting changed. errors: the editor's
// errors, with "settings.<name>" keys. disabled: a save is on its way. notInFile:
// the settings to mark, for a rule made from a file that doesn't show them.
export function RuleSettingsEditor({
    settings,
    isEditing,
    onChange,
    errors = {},
    disabled,
    notInFile = [],
}) {
    const id = useId();
    if (!isEditing) return <SettingsSummary settings={settings} />;
    const error = (name) => errors[`settings.${name}`];

    return (
        <FieldGroup>
            <Field data-invalid={Boolean(error("conversion"))}>
                <FieldLabel htmlFor={`${id}-conversion`}>Score conversion</FieldLabel>
                <NativeSelect
                    id={`${id}-conversion`}
                    value={settings.conversion}
                    disabled={disabled}
                    onChange={(event) => onChange("conversion", event.target.value)}
                >
                    {Object.entries(CONVERSION_LABELS).map(([value, label]) => (
                        <NativeSelectOption key={value} value={value}>
                            {label}
                        </NativeSelectOption>
                    ))}
                </NativeSelect>
                <NotInFile show={notInFile.includes("conversion")} />
                {error("conversion") && <FieldError>{error("conversion")}</FieldError>}
            </Field>
            {settings.conversion === "linear" && (
                <Field data-invalid={Boolean(error("conversionBase"))} className="max-w-60">
                    <FieldLabel htmlFor={`${id}-base`}>Base</FieldLabel>
                    <Input
                        id={`${id}-base`}
                        inputMode="decimal"
                        value={settings.conversionBase ?? ""}
                        disabled={disabled}
                        aria-invalid={Boolean(error("conversionBase"))}
                        onChange={(event) =>
                            onChange("conversionBase", toNumberOrText(event.target.value))
                        }
                    />
                    <FieldDescription>
                        With 40, a score of 0 counts as 40 and a full score as 100.
                    </FieldDescription>
                    {error("conversionBase") && <FieldError>{error("conversionBase")}</FieldError>}
                </Field>
            )}
            {settings.conversion === "table" && (
                <RowsEditor
                    name="conversionTable"
                    legend="Conversion table"
                    rows={settings.conversionTable}
                    onChange={(rows) => onChange("conversionTable", rows)}
                    error={error("conversionTable")}
                    disabled={disabled}
                />
            )}
            <Field orientation="horizontal">
                <Switch
                    id={`${id}-totals`}
                    checked={settings.componentTotals}
                    disabled={disabled}
                    onCheckedChange={(checked) => onChange("componentTotals", checked)}
                    // A 44px touch area, as Settings' switches have.
                    className="tap:after:-inset-y-3.5"
                />
                <FieldContent>
                    <FieldLabel htmlFor={`${id}-totals`}>Add up each criterion's scores</FieldLabel>
                    <FieldDescription>
                        A criterion's grade is its total score over its total maximum, instead of
                        the mean of its tasks.
                    </FieldDescription>
                    <NotInFile show={notInFile.includes("componentTotals")} />
                </FieldContent>
            </Field>
            <div className="grid gap-5 sm:grid-cols-3">
                <Field>
                    <FieldLabel htmlFor={`${id}-empty`}>Empty tasks</FieldLabel>
                    <NativeSelect
                        id={`${id}-empty`}
                        value={settings.emptyTasks}
                        disabled={disabled}
                        onChange={(event) => onChange("emptyTasks", event.target.value)}
                    >
                        {Object.entries(EMPTY_TASK_LABELS).map(([value, label]) => (
                            <NativeSelectOption key={value} value={value}>
                                {label}
                            </NativeSelectOption>
                        ))}
                    </NativeSelect>
                    <NotInFile show={notInFile.includes("emptyTasks")} />
                </Field>
                <Field>
                    <FieldLabel htmlFor={`${id}-rounding`}>Rounding</FieldLabel>
                    <NativeSelect
                        id={`${id}-rounding`}
                        value={settings.rounding}
                        disabled={disabled}
                        onChange={(event) => onChange("rounding", event.target.value)}
                    >
                        {Object.entries(ROUNDING_LABELS).map(([value, label]) => (
                            <NativeSelectOption key={value} value={value}>
                                {label}
                            </NativeSelectOption>
                        ))}
                    </NativeSelect>
                    <NotInFile show={notInFile.includes("rounding")} />
                </Field>
                <Field data-invalid={Boolean(error("passingGrade"))}>
                    <FieldLabel htmlFor={`${id}-passing`}>Passing grade</FieldLabel>
                    <Input
                        id={`${id}-passing`}
                        inputMode="decimal"
                        value={settings.passingGrade ?? ""}
                        disabled={disabled}
                        aria-invalid={Boolean(error("passingGrade"))}
                        onChange={(event) =>
                            onChange("passingGrade", toNumberOrText(event.target.value))
                        }
                    />
                    <NotInFile show={notInFile.includes("passingGrade")} />
                    {error("passingGrade") && <FieldError>{error("passingGrade")}</FieldError>}
                </Field>
            </div>
            <RowsEditor
                name="gradeScale"
                legend="Grade scale"
                rows={settings.gradeScale}
                onChange={(rows) => onChange("gradeScale", rows)}
                error={error("gradeScale")}
                disabled={disabled}
            />
            <RowsEditor
                name="descriptors"
                legend="Descriptors"
                rows={settings.descriptors}
                onChange={(rows) => onChange("descriptors", rows)}
                error={error("descriptors")}
                disabled={disabled}
            />
        </FieldGroup>
    );
}
