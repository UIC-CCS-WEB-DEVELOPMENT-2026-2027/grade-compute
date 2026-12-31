// "Your parent or guardian didn't agree" (F31, T-JM-128), for an account used before:
// when it will be deleted, and asking again.
import { formatDate } from "@/lib/format";
import { ParentEmailForm } from "./ParentEmailForm";

export function ConsentRefused({ user }) {
    return (
        <>
            <p className="m-0 type-body text-foreground">
                Your account is closed. We&apos;ll delete it, with everything in it, on{" "}
                <strong className="font-semibold">{formatDate(user.deletedOn)}</strong>. Until then,
                you can download your data, or ask again.
            </p>
            <ParentEmailForm user={user} label="Ask again" />
        </>
    );
}
