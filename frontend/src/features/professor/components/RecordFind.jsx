// Find a student (spec/roles/professor.md §11, T-JM-202): a field over the
// headings of the class record's sheet. The sheet follows as a name is typed,
// while the focus stays here; Enter and Shift+Enter, or the arrows on a touch
// screen, go through the matches.
import { useEffect } from "react";
import { ChevronDownIcon, ChevronUpIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const LABEL = "Find a student";

// text: what's typed. count: how many names have it; place: which of them the
// sheet is on, from 0; name: that student's. onStep(1 or -1): the next or the
// previous match.
export function RecordFind({ inputRef, text, place, count, name, onText, onStep, onClose }) {
    useEffect(() => inputRef.current?.focus(), [inputRef]);
    const isTyped = text.trim() !== "";
    const isMissing = isTyped && count === 0;
    const buttons = [
        { label: "Previous match", icon: ChevronUpIcon, onClick: () => onStep(-1), needs: true },
        { label: "Next match", icon: ChevronDownIcon, onClick: () => onStep(1), needs: true },
        { label: `Close ${LABEL}`, icon: XIcon, onClick: onClose },
    ];
    return (
        <div
            role="search"
            aria-label={LABEL}
            className="absolute top-1 right-4 z-20 flex w-96 flex-wrap items-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-dialog max-sm:left-1 max-sm:w-auto tap:top-12 tap:right-1"
            onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                // Only this closes, not full screen.
                event.preventDefault();
                event.stopPropagation();
                onClose();
            }}
        >
            <Input
                ref={inputRef}
                type="text"
                aria-label={LABEL}
                placeholder={LABEL}
                autoComplete="off"
                enterKeyHint="next"
                className="h-control-sm min-w-0 flex-1 rounded-md"
                value={text}
                onChange={(event) => onText(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key !== "Enter") return;
                    event.preventDefault();
                    onStep(event.shiftKey ? -1 : 1);
                }}
            />
            <span
                role="status"
                aria-label="Students found"
                className={cn(
                    "shrink-0 type-small text-muted-foreground",
                    isTyped && "px-1.5",
                    // On a phone it has its own line, so what's typed stays in view.
                    isMissing && "max-sm:order-last max-sm:w-full",
                )}
            >
                {isMissing && "No student matches."}
                {count > 0 && `${place + 1} of ${count}`}
                {count > 0 && <span className="sr-only">: {name}</span>}
            </span>
            {buttons.map(({ label, icon: Icon, onClick, needs }) => (
                <Button
                    key={label}
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={label}
                    title={label}
                    disabled={needs && count === 0}
                    onClick={onClick}
                >
                    <Icon aria-hidden="true" />
                </Button>
            ))}
        </div>
    );
}
