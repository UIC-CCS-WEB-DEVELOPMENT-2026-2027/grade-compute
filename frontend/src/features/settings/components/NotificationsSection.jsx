// The Notifications section of Settings. The switches change for this visit
// only; they aren't saved (docs/AUDIT.md B3). The state stays in
// GlobalSettings, so it lives on while another section is open.
import { SettingSwitchRow } from "./SettingSwitchRow";

const ROWS = [
    {
        key: "email",
        title: "Email notifications",
        description: "Receive important updates through email.",
    },
    {
        key: "system",
        title: "Important system notifications",
        description: "Platform alerts for deadlines, outages, and account changes.",
    },
    {
        key: "assignments",
        title: "Assignment and grade notifications",
        description: "Get reminded when tasks are graded or submitted.",
    },
];

// notifications: { email, system, assignments } booleans.
// onToggle(key): flips one of them.
export function NotificationsSection({ notifications, onToggle }) {
    return (
        <div className="flex flex-col">
            {ROWS.map(({ key, title, description }) => (
                <SettingSwitchRow
                    key={key}
                    title={title}
                    description={description}
                    checked={notifications[key]}
                    onToggle={() => onToggle(key)}
                />
            ))}
        </div>
    );
}
