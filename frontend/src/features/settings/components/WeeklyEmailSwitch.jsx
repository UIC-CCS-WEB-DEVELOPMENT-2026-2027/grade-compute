// The weekly email of one linked parent, which the student turns on or off
// (spec/roles/parent.md §8). It's saved at once, and changes only once it is.
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useApiAction } from "@/hooks/useApiAction";
import { saveWeeklyEmail } from "@/services/profile";

// link: an approved link. onSaved(link): the link as the API answers it.
export function WeeklyEmailSwitch({ link, onSaved }) {
    const save = useApiAction(saveWeeklyEmail);
    const id = `weekly-email-${link.id}`;

    async function toggle(isOn) {
        const result = await save.run(link.id, isOn);
        if (result.ok) onSaved(result.data);
    }

    return (
        <div className="flex flex-col gap-3">
            <Field orientation="horizontal" data-disabled={save.pending || undefined}>
                <FieldContent>
                    <FieldLabel htmlFor={id} className="text-foreground">
                        Weekly email
                    </FieldLabel>
                    <FieldDescription className="m-0">
                        Says that there are new scores, never which.
                    </FieldDescription>
                </FieldContent>
                <Switch
                    id={id}
                    aria-label={`Weekly email to ${link.parent.name}`}
                    checked={link.weeklyEmail}
                    disabled={save.pending}
                    onCheckedChange={toggle}
                    className="tap:after:-inset-y-3.5"
                />
            </Field>
            <ServerStartingNotice show={save.isSlow} className="m-0 empty:-mt-3" />
            {save.error && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">
                        {save.error.message}
                    </AlertDescription>
                </Alert>
            )}
        </div>
    );
}
