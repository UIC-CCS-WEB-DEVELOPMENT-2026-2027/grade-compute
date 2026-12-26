import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRightIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { useSidebarState } from "@/hooks/useSidebarState";
import { getEnrolledSubjects } from "@/lib/subjects";
import { cn } from "@/lib/utils";
import { MenuIcon } from "./MenuIcon";
import { MENU_LINK } from "./menuLink";

// The sidebar's subject lists while they load: their shape, as lines.
function SubjectsLoadingLines({ className }) {
    return (
        <div className={cn("flex flex-col gap-2", className)}>
            <span role="status" className="sr-only">
                Loading your subjects…
            </span>
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-3/5" />
        </div>
    );
}

// The sidebar's subject lists when they couldn't be read (F23's "couldn't
// load", as a line), with Try again.
function SubjectsErrorLine({ className, onRetry }) {
    return (
        <div className={cn("flex flex-col items-start gap-1 type-small", className)}>
            <p className="m-0 text-muted-foreground">Your subjects couldn&apos;t be loaded</p>
            <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-8 items-center font-semibold text-primary tap:min-h-11"
            >
                Try again
            </button>
        </div>
    );
}

// The sidebar's subject lists when there are none (F23): a line, not the full
// empty state, with a link that opens the add-subject form on My Subjects.
function SubjectsEmptyLine({ className }) {
    return (
        <div className={cn("flex flex-col items-start gap-1 type-small", className)}>
            <p className="m-0 text-muted-foreground">No subjects yet</p>
            <Link
                to="/student/subject?add=subject"
                className="inline-flex min-h-8 items-center font-semibold text-primary tap:min-h-11"
            >
                Add subject
            </Link>
        </div>
    );
}

// The student's part of the sidebar. The dialogs it opens belong to Sidebar:
// on phones this menu is unmounted when the menu closes.
// enrolmentsRead: the current semester's subjects (useApiData). onRemoveSubject
// (subject) and onOpenSandbox() ask for the confirmation and the picker.
export function StudentMenu({
    enrolmentsRead,
    isSubjectsOpen,
    onSubjectsOpenChange,
    onRemoveSubject,
    onOpenSandbox,
}) {
    const location = useLocation();
    const { minimized } = useSidebarState();
    const { isMobile } = useSidebar();
    // Minimized sidebar (not phones): My Subjects opens a pop-out subject list
    // (a Popover: Escape or a click outside closes it) instead of the page.
    const [isPopoutOpen, setIsPopoutOpen] = useState(false);
    const usePopout = minimized && !isMobile;
    // Expanding the sidebar closes it.
    if (isPopoutOpen && !usePopout) setIsPopoutOpen(false);

    const enrolledSubjects = getEnrolledSubjects(enrolmentsRead.data);
    // What a subject list shows when it has no rows: their shape while they
    // load, the error line, or the empty line.
    const subjectsFallback = (className) =>
        enrolmentsRead.isLoading ? (
            <SubjectsLoadingLines className={className} />
        ) : enrolmentsRead.error && !enrolmentsRead.data ? (
            <SubjectsErrorLine className={className} onRetry={enrolmentsRead.reload} />
        ) : (
            <SubjectsEmptyLine className={className} />
        );

    const dashboardActive = location.pathname.includes("/student/dashboard");
    const subjectsActive = location.pathname === "/student/subject";

    const subjectsButton = (
        <SidebarMenuButton
            render={<Link to="/student/subject" />}
            isActive={subjectsActive}
            tooltip="My Subjects"
            className={cn(MENU_LINK, "relative flex-1")}
            // With the pop-out, the button opens the list instead of the page
            // (the list links there).
            onClick={(event) => {
                if (usePopout) event.preventDefault();
            }}
        >
            <MenuIcon>
                <rect
                    x="4"
                    y="3"
                    width="16"
                    height="18"
                    rx="2"
                    stroke="currentColor"
                    strokeWidth="1.5"
                />
                <path
                    d="M8 8H16M8 12H16M8 16H13.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                />
            </MenuIcon>
            <span className="flex-1 truncate">My Subjects</span>
            <Badge className="min-w-6 rounded-md px-1.5 group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:top-1 group-data-[collapsible=icon]:right-1 group-data-[collapsible=icon]:h-4 group-data-[collapsible=icon]:min-w-4 group-data-[collapsible=icon]:px-1">
                {enrolmentsRead.data ? enrolledSubjects.length : "…"}
            </Badge>
        </SidebarMenuButton>
    );

    const popoutLink =
        "flex rounded-lg px-2.5 text-foreground no-underline outline-none hover:bg-secondary focus-visible:bg-secondary";
    const subjectsPopoutList = (
        <>
            <Link
                to="/student/subject"
                className={cn(popoutLink, "items-center justify-between py-2 font-semibold")}
            >
                My Subjects <Badge>{enrolmentsRead.data ? enrolledSubjects.length : "…"}</Badge>
            </Link>
            {enrolledSubjects.length > 0 ? (
                <ul className="mt-1 border-t border-border pt-1">
                    {enrolledSubjects.map((sub) => {
                        const linkPath = `/student/subject/${sub.enrolmentId}`;
                        return (
                            <li key={sub.enrolmentId}>
                                <Link
                                    to={linkPath}
                                    className={cn(
                                        popoutLink,
                                        "min-h-11 flex-col justify-center py-1.5",
                                        location.pathname === linkPath && "bg-secondary",
                                    )}
                                >
                                    <strong className="type-caption tracking-wide text-muted-foreground">
                                        {sub.subjectCode}
                                    </strong>
                                    <span className="truncate">{sub.subjectName}</span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                subjectsFallback("mt-1 border-t border-border px-2.5 pt-2")
            )}
        </>
    );

    return (
        <SidebarGroup className="gap-3 p-0">
            <SidebarGroupLabel className="mt-3 h-auto px-2 font-bold tracking-widest text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">
                YOUR ACADEMIC SPACE
            </SidebarGroupLabel>
            <SidebarMenu className="gap-1.5">
                <SidebarMenuItem>
                    <SidebarMenuButton
                        render={<Link to="/student/dashboard" />}
                        isActive={dashboardActive}
                        tooltip="Dashboard"
                        className={MENU_LINK}
                    >
                        <MenuIcon>
                            <rect
                                x="3.5"
                                y="3.5"
                                width="7"
                                height="7"
                                rx="1.2"
                                stroke="currentColor"
                                strokeWidth="1.5"
                            />
                            <rect
                                x="13.5"
                                y="3.5"
                                width="7"
                                height="4.5"
                                rx="1.2"
                                stroke="currentColor"
                                strokeWidth="1.5"
                            />
                            <rect
                                x="13.5"
                                y="11.5"
                                width="7"
                                height="9"
                                rx="1.2"
                                stroke="currentColor"
                                strokeWidth="1.5"
                            />
                            <rect
                                x="3.5"
                                y="13.5"
                                width="7"
                                height="7"
                                rx="1.2"
                                stroke="currentColor"
                                strokeWidth="1.5"
                            />
                        </MenuIcon>
                        <span>Dashboard</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 group-data-[collapsible=icon]:gap-0">
                        {usePopout ? (
                            <Popover open={isPopoutOpen} onOpenChange={setIsPopoutOpen}>
                                <PopoverTrigger render={subjectsButton} nativeButton={false} />
                                <PopoverContent
                                    side="right"
                                    align="start"
                                    sideOffset={10}
                                    aria-label="Your subjects"
                                    className="max-h-105 w-65 gap-0 overflow-y-auto p-2"
                                    onClick={(event) => {
                                        if (event.target.closest?.("a")) {
                                            setIsPopoutOpen(false);
                                        }
                                    }}
                                >
                                    {subjectsPopoutList}
                                </PopoverContent>
                            </Popover>
                        ) : (
                            subjectsButton
                        )}
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className="w-6 text-sidebar-foreground hover:bg-sidebar-accent aria-expanded:bg-transparent aria-expanded:text-sidebar-foreground aria-expanded:hover:bg-sidebar-accent group-data-[collapsible=icon]:hidden tap:size-11"
                            onClick={() => onSubjectsOpenChange(!isSubjectsOpen)}
                            aria-label={
                                isSubjectsOpen ? "Collapse subject list" : "Expand subject list"
                            }
                            aria-expanded={isSubjectsOpen}
                            aria-controls="sidebar-subject-list"
                        >
                            <ChevronRightIcon
                                aria-hidden="true"
                                className={cn(
                                    "transition-transform",
                                    isSubjectsOpen && "rotate-90",
                                )}
                            />
                        </Button>
                    </div>

                    {isSubjectsOpen && (
                        <SidebarMenuSub
                            id="sidebar-subject-list"
                            className="mx-0 ml-5 gap-0.5 border-sidebar-border px-0 py-1 pl-2"
                        >
                            {enrolledSubjects.length > 0 ? (
                                enrolledSubjects.map((sub) => {
                                    const linkPath = `/student/subject/${sub.enrolmentId}`;
                                    return (
                                        <SidebarMenuSubItem
                                            key={sub.enrolmentId}
                                            className="flex min-w-0"
                                        >
                                            <SidebarMenuSubButton
                                                render={<Link to={linkPath} />}
                                                isActive={location.pathname === linkPath}
                                                className="h-auto min-h-8 flex-1 items-start py-1.5 pr-8 no-underline tap:min-h-11 tap:items-center tap:pr-12 hover:bg-sidebar-accent data-active:bg-sidebar-accent data-active:text-sidebar-primary"
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className="text-sidebar-primary"
                                                >
                                                    ↳
                                                </span>
                                                <span className="min-w-0 whitespace-normal! wrap-anywhere">
                                                    {sub.subjectCode} - {sub.subjectName}
                                                </span>
                                            </SidebarMenuSubButton>
                                            {sub.canEdit && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon-xs"
                                                    className="pointer-events-none absolute top-1/2 right-0.5 -translate-y-1/2 bg-sidebar text-destructive opacity-0 group-focus-within/menu-sub-item:pointer-events-auto group-focus-within/menu-sub-item:opacity-100 group-hover/menu-sub-item:pointer-events-auto group-hover/menu-sub-item:opacity-100 hover:bg-destructive/10 hover:text-destructive tap:pointer-events-auto tap:size-11 tap:opacity-100 tap:[&_svg]:size-4"
                                                    aria-label={
                                                        sub.isOwnSubject
                                                            ? `Remove ${sub.subjectCode} - ${sub.subjectName} from your subjects`
                                                            : `Leave ${sub.subjectCode} - ${sub.subjectName}`
                                                    }
                                                    title={
                                                        sub.isOwnSubject
                                                            ? "Remove subject"
                                                            : "Leave class"
                                                    }
                                                    onClick={(event) => {
                                                        event.preventDefault();
                                                        event.stopPropagation();
                                                        onRemoveSubject(sub);
                                                    }}
                                                >
                                                    <svg
                                                        viewBox="0 0 16 16"
                                                        fill="none"
                                                        aria-hidden="true"
                                                    >
                                                        <path
                                                            d="M3 4.5h10M6 4.5V3h4v1.5m1.5 0-.5 8H5l-.5-8M6.5 7v3.5M9.5 7v3.5"
                                                            stroke="currentColor"
                                                            strokeWidth="1.2"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                        />
                                                    </svg>
                                                </Button>
                                            )}
                                        </SidebarMenuSubItem>
                                    );
                                })
                            ) : (
                                <li>{subjectsFallback("px-2 pt-2")}</li>
                            )}
                        </SidebarMenuSub>
                    )}
                </SidebarMenuItem>

                {/* Asks which subject to plan, then opens that subject's sandbox. */}
                <SidebarMenuItem>
                    <SidebarMenuButton
                        isActive={location.pathname.endsWith("/sandbox")}
                        tooltip="Target Grade Sandbox"
                        className={MENU_LINK}
                        onClick={onOpenSandbox}
                        aria-haspopup="dialog"
                    >
                        <MenuIcon>
                            <circle
                                cx="12"
                                cy="12"
                                r="8.5"
                                stroke="currentColor"
                                strokeWidth="1.5"
                            />
                            <circle
                                cx="12"
                                cy="12"
                                r="4.5"
                                stroke="currentColor"
                                strokeWidth="1.5"
                            />
                            <circle cx="12" cy="12" r="1" fill="currentColor" />
                        </MenuIcon>
                        <span>Target Grade Sandbox</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                    <SidebarMenuButton
                        render={<Link to="/student/rules" />}
                        isActive={location.pathname.startsWith("/student/rules")}
                        tooltip="Grade Rules"
                        className={MENU_LINK}
                    >
                        <MenuIcon>
                            <circle
                                cx="12"
                                cy="12"
                                r="8.5"
                                stroke="currentColor"
                                strokeWidth="1.5"
                            />
                            <circle
                                cx="12"
                                cy="12"
                                r="3.7"
                                stroke="currentColor"
                                strokeWidth="1.3"
                            />
                            <path
                                d="M9 12.3L11.1 14.2L15.5 9.5"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </MenuIcon>
                        <span>Grade Rules</span>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        </SidebarGroup>
    );
}
