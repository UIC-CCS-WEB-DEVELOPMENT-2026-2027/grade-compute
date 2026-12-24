// A row of choices in one rounded frame, with exactly one pressed: the term
// buttons, a chart's term, a rule's preview and breakdown.
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

// label: the group's name for screen readers. value: the pressed option's
// value. onChange(value): another option was pressed; pressing the same one
// again changes nothing. options: [{ value, label }]. size: "default" | "sm".
// className: extra classes, such as the frame's colour inside a card.
export function SegmentedToggle({ label, value, onChange, options, size = "default", className }) {
    return (
        <ToggleGroup
            aria-label={label}
            value={[value]}
            onValueChange={(values) => {
                if (values[0]) onChange(values[0]);
            }}
            size={size}
            spacing={0.5}
            className={cn(
                "flex-wrap rounded-3xl border border-border bg-card p-1 data-[size=sm]:rounded-3xl",
                className,
            )}
        >
            {options.map((option) => (
                <ToggleGroupItem
                    key={option.value}
                    value={option.value}
                    className="min-w-15 rounded-full px-3.5 font-normal text-muted-foreground hover:bg-secondary hover:text-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:shadow-button"
                >
                    {option.label}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}
