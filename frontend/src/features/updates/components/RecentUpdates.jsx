// The Dashboard's Recent Updates (F2a, T-1): the newest five. The header's bell
// has all of them, and only it counts them as seen.
import { useUpdates } from "../hooks/useUpdates";
import { UpdateFeed } from "./UpdateFeed";

const SHOWN = 5;

export function RecentUpdates({ className }) {
    const read = useUpdates();
    return (
        <section aria-labelledby="recent-updates-title" className={className}>
            <div className="mb-5">
                <h2 id="recent-updates-title" className="m-0 type-section-title text-foreground">
                    Recent Updates
                </h2>
                <p className="mt-1.5 type-small text-muted-foreground">
                    The latest from your professors.
                </p>
            </div>
            <UpdateFeed
                read={read}
                limit={SHOWN}
                className="rounded-xl border border-border bg-card p-2 shadow-card"
            />
        </section>
    );
}
