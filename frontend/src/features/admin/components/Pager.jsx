// Previous and Next for an administrator's list, 25 to a page (spec/api.md §1,
// §5.8, T-JM-71). Shown only when there is more than one page.
import { Button } from "@/components/ui/button";

// page, lastPage, total: from the list. onPage(page).
export function Pager({ page, lastPage, total, onPage }) {
    if (lastPage <= 1) return null;
    return (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 type-small text-muted-foreground">
                Page {page} of {lastPage} · {total} in all
            </p>
            <div className="flex gap-2">
                <Button variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
                    Previous
                </Button>
                <Button
                    variant="outline"
                    disabled={page >= lastPage}
                    onClick={() => onPage(page + 1)}
                >
                    Next
                </Button>
            </div>
        </nav>
    );
}
