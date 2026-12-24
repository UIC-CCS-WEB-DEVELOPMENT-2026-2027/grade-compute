// A Settings row with a switch: the setting's name and a line about it, and
// the switch with its On or Off. Used by Notifications and Display.
import { Switch } from "@/components/ui/switch";
import { SettingText } from "./SettingText";

// checked: whether it is on. onToggle(): flips it.
export function SettingSwitchRow({ title, description, checked, onToggle }) {
    return (
        // A click anywhere on the row flips its switch, as before. The switch
        // is the keyboard control; the row only widens the mouse target.
        <div
            className="flex cursor-pointer items-center justify-between gap-4 border-0 border-b border-solid border-border py-4 first:pt-0 last:border-b-0 last:pb-0 max-sm:gap-3"
            onClick={(event) => {
                if (event.target.closest("button, [role='switch'], input, label, a")) {
                    return;
                }
                onToggle();
            }}
        >
            <SettingText title={title} description={description} />
            <span className="flex shrink-0 items-center gap-2 max-md:min-h-11">
                {/* The word the old toggle showed; the switch states it too. */}
                <span aria-hidden="true" className="type-small text-muted-foreground">
                    {checked ? "On" : "Off"}
                </span>
                <Switch
                    checked={checked}
                    onCheckedChange={() => onToggle()}
                    aria-label={title}
                    className="tap:after:-inset-y-3.5"
                />
            </span>
        </div>
    );
}
