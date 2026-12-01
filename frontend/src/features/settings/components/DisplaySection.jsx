// The Display section of Settings: the reading preferences (F21), saved on
// the account at once. Easier reading is the only option so far.
import { Card, CardContent } from "@/components/ui/card";
import { SettingSwitchRow } from "./SettingSwitchRow";

// easierReading: whether it is on. onToggleEasierReading(): flips it.
export function DisplaySection({ easierReading, onToggleEasierReading }) {
    return (
        <Card className="gap-0">
            <CardContent className="flex flex-col">
                <SettingSwitchRow
                    title="Easier reading"
                    description="More space between letters, words and lines, and headings in the body font."
                    checked={easierReading}
                    onToggle={onToggleEasierReading}
                />
            </CardContent>
        </Card>
    );
}
