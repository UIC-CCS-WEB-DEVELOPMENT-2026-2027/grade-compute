// The Display section of Settings, saved on the account at once: Easier reading
// (F21), and Simple view (F29) for a student.
import { SettingSwitchRow } from "./SettingSwitchRow";

// easierReading, simpleView: whether each is on. onToggle…(): flips it.
// hasSimpleView: whether the account can use Simple view.
export function DisplaySection({
    easierReading,
    onToggleEasierReading,
    hasSimpleView,
    simpleView,
    onToggleSimpleView,
}) {
    return (
        <div className="flex flex-col">
            <SettingSwitchRow
                title="Easier reading"
                description="More space between letters, words and lines, and headings in the body font."
                checked={easierReading}
                onToggle={onToggleEasierReading}
            />
            {hasSimpleView && (
                <SettingSwitchRow
                    title="Simple view"
                    description="Bigger text and simpler screens, one thing at a time."
                    checked={simpleView}
                    onToggle={onToggleSimpleView}
                />
            )}
        </div>
    );
}
