// After a route change the page scrolls to the top and focus moves to the page's
// own heading, so a screen reader reads the new page out (AX5, WCAG 2.4.3).
// Only a new path counts: changing the query (Subject Detail's ?term=) keeps the
// place, and so does the first load. ?task= asks Subject Detail to scroll to a
// task itself (useSubjectDetail), so it's left alone.
import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

// The page's title is the h1 inside <main>; the login page has no shell.
const findHeading = () => document.querySelector("main h1") ?? document.querySelector("h1");

// A lazy page can still be loading when the path changes: wait this long for it.
const HEADING_WAIT_MS = 3000;

function focusHeading(heading) {
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
}

export function RouteChangeFocus() {
    const { pathname, search } = useLocation();
    const previousPathname = useRef(pathname);

    useEffect(() => {
        if (previousPathname.current === pathname) return;
        previousPathname.current = pathname;
        if (new URLSearchParams(search).has("task")) return;

        window.scrollTo(0, 0);
        const heading = findHeading();
        if (heading) {
            focusHeading(heading);
            return;
        }

        const observer = new MutationObserver(() => {
            const found = findHeading();
            if (!found) return;
            observer.disconnect();
            focusHeading(found);
        });
        observer.observe(document.body, { childList: true, subtree: true });
        const timer = window.setTimeout(() => observer.disconnect(), HEADING_WAIT_MS);
        return () => {
            observer.disconnect();
            window.clearTimeout(timer);
        };
    }, [pathname, search]);

    return null;
}
