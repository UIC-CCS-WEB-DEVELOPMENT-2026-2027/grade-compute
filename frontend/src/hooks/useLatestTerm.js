import { useState } from "react";
import { getLatestTermKey } from "@/lib/simpleView";
import { isFresh } from "@/services/apiCache";

// The last term of a subject that has a score, for a screen opened without
// ?term= (F7, F9, F29). It's chosen once for a subject, so a saved or cleared
// score doesn't move the page to another term. While the screen still shows an
// older answer, kept until a newer one loads, the term can change with it.
//
// enrolment: the subject, read as ["enrolment", id], or nothing until it's
// there. terms: its class's. pick: which term, getPlanTermKey on the goal pages
// (the last open one with a score).
export function useLatestTerm(enrolment, terms, pick = getLatestTermKey) {
    const [openedOn, setOpenedOn] = useState(null);
    if (!enrolment) return undefined;
    if (openedOn?.id === enrolment.id) return openedOn.termKey;

    const termKey = pick(enrolment, terms);
    if (isFresh(JSON.stringify(["enrolment", enrolment.id]))) {
        setOpenedOn({ id: enrolment.id, termKey });
    }
    return termKey;
}
