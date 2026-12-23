// One student address in two views (F29): the Standard screen or the Simple
// one, by the account's choice. Both are page elements, each its own chunk.
import { useSimpleView } from "@/hooks/useSimpleView";

export function StudentView({ standard, simple }) {
    return useSimpleView() ? simple : standard;
}
