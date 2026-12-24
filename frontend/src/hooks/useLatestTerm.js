import { useState } from "react";
import { getLatestTermKey } from "@/lib/simpleView";

// The last term of a subject that has a score, for a screen opened without
// ?term= (F29). It's chosen once for a subject, so a saved or cleared score
// doesn't move the page to another term.
//
// enrolment: the subject, or nothing until it's there. terms: its class's.
export function useLatestTerm(enrolment, terms) {
    const [openedOn, setOpenedOn] = useState(null);
    if (enrolment && openedOn?.id !== enrolment.id) {
        setOpenedOn({ id: enrolment.id, termKey: getLatestTermKey(enrolment, terms) });
    }
    return openedOn?.termKey;
}
