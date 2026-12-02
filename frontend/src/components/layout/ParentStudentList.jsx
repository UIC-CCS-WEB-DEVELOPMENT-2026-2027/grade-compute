// The parent's linked students, listed under Students in the sidebar
// (spec/roles/parent.md §6, T-JM-77), as the professor's sidebar lists their
// classes. While they load, their shape; if they can't be read, a line with
// Try again; with none, nothing.
import { Link, useLocation } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem } from "@/components/ui/sidebar";
import { useApiData } from "@/hooks/useApiData";
import { fetchParentLinks } from "@/services/profile";

export function ParentStudentList() {
    const { pathname } = useLocation();
    const read = useApiData(["parent-links"], (signal) => fetchParentLinks({ signal }));

    if (read.isLoading) {
        return (
            <div className="ml-5 flex flex-col gap-2 py-1 pl-2 group-data-[collapsible=icon]:hidden">
                <span role="status" className="sr-only">
                    Loading your students…
                </span>
                <Skeleton className="h-4 w-4/5" />
            </div>
        );
    }
    if (read.error && !read.data) {
        return (
            <div className="ml-5 flex flex-col items-start gap-1 pl-2 type-small group-data-[collapsible=icon]:hidden">
                <p className="m-0 text-muted-foreground">Your students couldn&apos;t be loaded</p>
                <button
                    type="button"
                    onClick={read.reload}
                    className="inline-flex min-h-8 items-center font-semibold text-primary tap:min-h-11"
                >
                    Try again
                </button>
            </div>
        );
    }
    const linked = (read.data ?? []).filter((link) => link.status === "approved");
    if (linked.length === 0) return null;

    return (
        <SidebarMenuSub
            aria-label="Your linked students"
            className="mx-0 ml-5 gap-0.5 border-sidebar-border px-0 py-1 pl-2"
        >
            {linked.map((link) => {
                const path = `/parent/students/${link.student.id}`;
                return (
                    <SidebarMenuSubItem key={link.id} className="flex min-w-0">
                        <SidebarMenuSubButton
                            render={<Link to={path} />}
                            isActive={pathname === path}
                            className="h-auto min-h-8 flex-1 items-start py-1.5 no-underline tap:min-h-11 tap:items-center hover:bg-sidebar-accent data-active:bg-sidebar-accent data-active:text-sidebar-primary"
                        >
                            <span aria-hidden="true" className="text-sidebar-primary">
                                ↳
                            </span>
                            <span className="min-w-0 whitespace-normal! wrap-anywhere">
                                {link.student.name}
                            </span>
                        </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                );
            })}
        </SidebarMenuSub>
    );
}
