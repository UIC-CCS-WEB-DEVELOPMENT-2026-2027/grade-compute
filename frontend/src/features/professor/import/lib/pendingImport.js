// The import a professor leaves for a moment to make a rule from its file
// (spec/roles/professor.md §12, T-JM-226). It is kept only here, in the open page:
// a reload forgets it, and so does signing out or another account.
import { getSession, subscribeSession } from "@/services/auth";

let held = null;
let count = 0;
let stopListening = () => {};

export function forgetImport() {
    held = null;
    stopListening();
    stopListening = () => {};
}

// pending: { path (the class record's address), className, name, workbook, shown,
// choices }. Returns its id, for the address's state.
export function holdImport(pending) {
    forgetImport();
    const userId = getSession().user?.id;
    // Never the id of one from before a reload, which the address may still have.
    held = { ...pending, id: `${Date.now()}-${(count += 1)}` };
    stopListening = subscribeSession(() => {
        const { status, user } = getSession();
        const isOut = status === "signedOut" || status === "signingOut";
        if (isOut || (user && user.id !== userId)) forgetImport();
    });
    return held.id;
}

// The one with this id while it is still kept, or null.
export const getHeldImport = (id) => (id && held?.id === id ? held : null);
