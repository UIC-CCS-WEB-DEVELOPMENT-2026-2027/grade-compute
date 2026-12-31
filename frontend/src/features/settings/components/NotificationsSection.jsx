// A parent's Notifications in Settings (F14, spec/roles/parent.md §8): the weekly
// email, saved at once, and why nothing comes: an email that isn't confirmed yet, or the
// linked students who haven't agreed to it.
import { LoadError } from "@/components/LoadError";
import { useApiData } from "@/hooks/useApiData";
import { useNeedsEmail } from "@/hooks/useNeedsEmail";
import { fetchParentLinks } from "@/services/profile";
import { SettingSwitchRow } from "./SettingSwitchRow";

const NAMES = new Intl.ListFormat("en", { type: "conjunction" });

// weeklyEmail: whether the parent has it on. onToggle(): flips it.
export function NotificationsSection({ weeklyEmail, onToggle }) {
    const needsEmail = useNeedsEmail();
    const links = useApiData(["parent-links"], (signal) => fetchParentLinks({ signal }));
    const without = (links.data ?? []).filter(
        (link) => link.status === "approved" && !link.weeklyEmail,
    );

    return (
        <div className="flex flex-col gap-4">
            <SettingSwitchRow
                title="Weekly email about new scores"
                description="At most one email a week. It has no names or grades."
                checked={weeklyEmail}
                onToggle={onToggle}
            />
            {needsEmail && (
                <p className="m-0 type-small text-foreground">
                    To get these emails, confirm your email first, under Account.
                </p>
            )}
            {links.error && !links.data && (
                <LoadError what="Your students" error={links.error} onRetry={links.reload} />
            )}
            {without.length > 0 && (
                <p className="m-0 type-small wrap-anywhere text-foreground">
                    {NAMES.format(without.map((link) => link.student.name))}{" "}
                    {without.length === 1 ? "hasn't" : "haven't"} agreed to this email. Students
                    turn it on in their own Settings, under Parents and guardians.
                </p>
            )}
        </div>
    );
}
