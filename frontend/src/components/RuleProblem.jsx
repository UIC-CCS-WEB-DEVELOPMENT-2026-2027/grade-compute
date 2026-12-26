// Shown in a subject's place when its grading rule can't be read (ruleProblem,
// lib/rules.js withReadableRule): there is no grade until the rule is fixed.
import { TriangleAlertIcon } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";

// Who can fix the rule, said to each reader.
const WAYS = {
    owner: "Its scores are safe, but its grades can't be worked out. On Grade Rules, open the rule, enter its criteria again and save it, or delete it and choose another.",
    member: "Your scores are safe, but your grades can't be worked out. Ask your professor to check the class's rule.",
    parent: "The scores are safe, but the grades can't be worked out until the rule is fixed.",
    professor:
        "The scores are safe, but the grades can't be worked out. Choose another rule in Class settings.",
};

// reader: "owner" (a student's own subject), "member" (a professor's class),
// "parent" or "professor". actions: as EmptyState's.
export function RuleProblem({ reader, actions }) {
    return (
        <EmptyState
            icon={TriangleAlertIcon}
            title="This subject's grading rule can't be read"
            description={WAYS[reader]}
            actions={actions}
        />
    );
}
