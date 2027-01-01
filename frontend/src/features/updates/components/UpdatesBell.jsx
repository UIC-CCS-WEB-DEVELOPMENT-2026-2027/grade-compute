// The header's bell for a student (F13, T-2): a dot while there are updates they
// haven't seen on any device, and all of Recent Updates (F2a) when it opens,
// which counts them as seen. Every student page has it, so it also moves the
// targets that follow the goal for a course (useTargetMoves).
import { useEffect, useRef, useState } from "react";
import { BellIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { markUpdatesSeen } from "@/services/updates";
import { useTargetMoves } from "../hooks/useTargetMoves";
import { useUpdates } from "../hooks/useUpdates";
import { UpdateFeed } from "./UpdateFeed";

export function UpdatesBell() {
    const read = useUpdates();
    useTargetMoves(read.data?.updates);
    const unseen = read.data?.unseen ?? 0;
    const [isOpen, setIsOpen] = useState(false);
    // An update's subject takes the focus itself, so the bell doesn't take it back.
    const isLeaving = useRef(false);

    useEffect(() => {
        if (!isOpen || unseen === 0) return;
        // If it fails they stay new, and opening the bell again tries again.
        markUpdatesSeen().catch(() => {});
    }, [isOpen, unseen]);

    function changeOpen(open) {
        setIsOpen(open);
        if (!open) return;
        isLeaving.current = false;
        // Counting them as seen reads them again too.
        if (unseen === 0) read.reload();
    }

    return (
        <Popover open={isOpen} onOpenChange={changeOpen}>
            <PopoverTrigger
                render={<Button variant="ghost" size="icon" className="relative" />}
                aria-label={unseen > 0 ? `Recent Updates, ${unseen} new` : "Recent Updates"}
            >
                <BellIcon className="size-5" aria-hidden="true" />
                {unseen > 0 && (
                    <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 size-2.5 rounded-full border-2 border-card bg-destructive"
                    />
                )}
            </PopoverTrigger>
            <PopoverContent
                align="end"
                finalFocus={() => !isLeaving.current}
                className="max-h-(--available-height) w-(--available-width) max-w-96 overflow-y-auto p-3"
                onClick={(event) => {
                    if (!event.target.closest?.("a")) return;
                    isLeaving.current = true;
                    setIsOpen(false);
                }}
            >
                <PopoverTitle className="m-0 px-3 type-card-title">Recent Updates</PopoverTitle>
                <UpdateFeed read={read} />
            </PopoverContent>
        </Popover>
    );
}
