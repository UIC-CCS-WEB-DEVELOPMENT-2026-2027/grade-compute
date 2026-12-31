// An icon button of the class record's bar (spec/roles/professor.md §11),
// with its name as its tooltip.
import { memo } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// label: its name. icon: the icon's component. keys: its keyboard shortcut,
// named in the tooltip. The rest goes to the button.
export const RecordToolButton = memo(function RecordToolButton({
    label,
    icon: Icon,
    keys,
    variant = "ghost",
    ...props
}) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        type="button"
                        variant={variant}
                        size="icon-sm"
                        aria-label={label}
                        {...props}
                    />
                }
            >
                <Icon aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>{keys ? `${label} (${keys})` : label}</TooltipContent>
        </Tooltip>
    );
});
