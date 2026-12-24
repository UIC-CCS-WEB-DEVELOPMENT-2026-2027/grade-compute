// The one empty-state pattern every screen uses (F23, T-JM-20): a short title
// that states the fact, one sentence on how the area fills or what to do, and
// at most two buttons for the next step. The wording for each screen is in
// spec/features.md F23.
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";

// title: the fact ("No subjects yet"). description: one sentence.
// actions: up to two buttons or links. icon: an optional lucide icon
// component, shown above the title. className: layout only (for example a
// smaller padding inside a table).
export function EmptyState({ title, description, actions, icon: Icon, className }) {
    return (
        <Empty className={cn("border border-dashed border-border", className)}>
            <EmptyHeader>
                {Icon && (
                    <EmptyMedia variant="icon">
                        <Icon aria-hidden="true" />
                    </EmptyMedia>
                )}
                {title && <EmptyTitle className="type-body">{title}</EmptyTitle>}
                {description && <EmptyDescription>{description}</EmptyDescription>}
            </EmptyHeader>
            {actions && (
                <EmptyContent className="flex-row flex-wrap justify-center">{actions}</EmptyContent>
            )}
        </Empty>
    );
}
