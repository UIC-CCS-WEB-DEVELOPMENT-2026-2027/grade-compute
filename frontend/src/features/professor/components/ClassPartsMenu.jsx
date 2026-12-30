// The class's menu in the class record's bar in full screen
// (spec/roles/professor.md §11, T-JM-96), where the class's tabs aren't in
// sight: it names the class and opens its other parts.
import { memo } from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const PARTS = [
    ["students", "Students"],
    ["scores", "Class record"],
    ["settings", "Class settings"],
    ["grades", "Final grades"],
];

// subjectCode, section: the class's. onOpenPart(tab): opens one of its parts.
export const ClassPartsMenu = memo(function ClassPartsMenu({ subjectCode, section, onOpenPart }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        // On a phone a long code is cut short before a button is.
                        className="min-w-0 shrink"
                        aria-label={`${subjectCode} ${section}: the class's parts`}
                    />
                }
            >
                <span className="truncate">
                    {subjectCode}
                    <span className="hidden lg:inline"> · {section}</span>
                </span>
                <ChevronDownIcon data-icon="inline-end" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-auto">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>
                        {subjectCode} {section}
                    </DropdownMenuLabel>
                    {PARTS.map(([part, label]) => (
                        <DropdownMenuItem key={part} onClick={() => onOpenPart(part)}>
                            {label}
                            {part === "scores" && (
                                <CheckIcon data-icon="inline-end" aria-label="(this part)" />
                            )}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
});
