import { useState } from "react";

import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { ChevronRightIcon, XIcon } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
    Sidebar as SidebarRoot,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    useSidebar,
} from "@/components/ui/sidebar";
import { getEnrolledSubjects } from "@/lib/subjects";
import { toTermKey } from "@/lib/terms";
import { signOut } from "@/services/auth";
import { fetchEnrolments, removeEnrolment } from "@/services/enrolments";
import { SandboxSubjectPicker } from "@/components/SandboxSubjectPicker";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { useSession } from "@/hooks/useSession";
import { useSidebarState } from "@/hooks/useSidebarState";
import { MENU_LINK } from "./menuLink";
import { RoleMenu } from "./RoleMenu";

function MenuIcon({ children }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            {children}
        </svg>
    );
}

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

// The app's sidebar. A student's menu is below; a professor or a
// parent gets their own (RoleMenu, T-JM-62). Settings and Logout are
// everyone's; Help is the student's.
export function Sidebar() {
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useSession();
    const role = user?.role ?? "student";
    const isStudent = role === "student";
    // The current semester's subjects, read again after any write in the app.
    const enrolmentsRead = useApiData(isStudent ? ["enrolments", "current"] : null, (signal) =>
        fetchEnrolments({}, { signal }),
    );
    const removal = useApiAction(removeEnrolment);
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const [subjectToRemove, setSubjectToRemove] = useState(null);
    const [isSandboxPickerOpen, setIsSandboxPickerOpen] = useState(false);
    const [isSubjectsOpen, setIsSubjectsOpen] = useState(() =>
        location.pathname.includes("/student/subject"),
    );
    const { minimized } = useSidebarState();
    const { isMobile, setOpenMobile, toggleSidebar } = useSidebar();
    // Minimized sidebar (not phones): My Subjects opens a pop-out subject list
    // (a Popover: Escape or a click outside closes it) instead of the page.
    const [isPopoutOpen, setIsPopoutOpen] = useState(false);
    const usePopout = minimized && !isMobile;

    // The subject stays set while the confirmation closes, so its text
    // doesn't disappear during the closing animation.
    const [isRemoveOpen, setIsRemoveOpen] = useState(false);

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
    const onSettings = location.pathname.includes("/settings");

    const removeSubjectEnrollment = async ({ enrolmentId }) => {
        const result = await removal.run(enrolmentId);
        if (!result.ok) return;
        setIsRemoveOpen(false);
        if (location.pathname.startsWith(`/student/subject/${enrolmentId}`)) {
            navigate("/student/dashboard");
        }
    };

    // On phones, picking any page closes the menu.
    const closeMenuOnLink = (event) => {
        if (event.target.closest?.("a")) setOpenMobile(false);
    };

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
        <>
            <SidebarRoot
                id="app-sidebar"
                aria-label="Main menu"
                collapsible="icon"
                className="z-(--z-sidebar) border-sidebar-border"
            >
                <SidebarHeader className="flex-row items-center justify-between gap-2 px-5 pt-5 pb-5 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-3 group-data-[collapsible=icon]:px-3">
                    <div className="mt-0.5 flex min-w-0 items-center gap-3" aria-label="CompUGrade">
                        <BrandMark />
                        <span className="brand-name group-data-[collapsible=icon]:hidden">
                            CompUGrade<span className="brand-name-dot">.</span>
                        </span>
                    </div>
                    {/* Wider screens: minimize to icons, or expand again. */}
                    <Button
                        variant="ghost"
                        size="icon"
                        className="hidden size-9 text-sidebar-foreground tap:size-11 hover:bg-sidebar-accent aria-expanded:bg-transparent aria-expanded:text-sidebar-foreground aria-expanded:hover:bg-sidebar-accent md:inline-flex [&_svg]:size-5"
                        onClick={() => {
                            setIsPopoutOpen(false);
                            toggleSidebar();
                        }}
                        aria-label={minimized ? "Expand sidebar" : "Minimize sidebar"}
                        aria-expanded={!minimized}
                        aria-controls="app-sidebar"
                        title={minimized ? "Expand sidebar" : "Minimize sidebar"}
                    >
                        <MenuIcon>
                            <rect
                                x="3.5"
                                y="4.5"
                                width="17"
                                height="15"
                                rx="2.5"
                                stroke="currentColor"
                                strokeWidth="1.5"
                            />
                            <path d="M9.5 4.5v15" stroke="currentColor" strokeWidth="1.5" />
                            <path
                                d={minimized ? "M13 10l2 2-2 2" : "M16 10l-2 2 2 2"}
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </MenuIcon>
                    </Button>
                    {/* Phones: close the slide-in menu. */}
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 text-sidebar-foreground hover:bg-sidebar-accent md:hidden [&_svg]:size-5"
                        onClick={() => setOpenMobile(false)}
                        aria-label="Close menu"
                    >
                        <MenuIcon>
                            <path
                                d="M6 6l12 12M18 6L6 18"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                            />
                        </MenuIcon>
                    </Button>
                </SidebarHeader>

                <SidebarContent
                    className="px-5 group-data-[collapsible=icon]:px-3"
                    onClick={closeMenuOnLink}
                >
                    <nav aria-label="Sidebar navigation">
                        {isStudent ? (
                            <SidebarGroup className="gap-4 p-0">
                                <SidebarGroupLabel className="mt-1 h-auto px-1 font-bold tracking-widest text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">
                                    YOUR ACADEMIC SPACE
                                </SidebarGroupLabel>
                                <SidebarMenu className="gap-4">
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
                                                <Popover
                                                    open={isPopoutOpen}
                                                    onOpenChange={setIsPopoutOpen}
                                                >
                                                    <PopoverTrigger
                                                        render={subjectsButton}
                                                        nativeButton={false}
                                                    />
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
                                                onClick={() =>
                                                    setIsSubjectsOpen((isOpen) => !isOpen)
                                                }
                                                aria-label={
                                                    isSubjectsOpen
                                                        ? "Collapse subject list"
                                                        : "Expand subject list"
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
                                                                    isActive={
                                                                        location.pathname ===
                                                                        linkPath
                                                                    }
                                                                    className="h-auto min-h-8 flex-1 items-start py-1.5 pr-8 no-underline tap:min-h-11 tap:items-center tap:pr-12 hover:bg-sidebar-accent data-active:bg-sidebar-accent data-active:text-sidebar-primary"
                                                                >
                                                                    <span
                                                                        aria-hidden="true"
                                                                        className="text-sidebar-primary"
                                                                    >
                                                                        ↳
                                                                    </span>
                                                                    <span className="min-w-0 whitespace-normal! wrap-anywhere">
                                                                        {sub.subjectCode} -{" "}
                                                                        {sub.subjectName}
                                                                    </span>
                                                                </SidebarMenuSubButton>
                                                                {sub.canEdit && (
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon-xs"
                                                                        className="pointer-events-none absolute top-1/2 right-0.5 -translate-y-1/2 bg-sidebar text-destructive opacity-0 group-focus-within/menu-sub-item:pointer-events-auto group-focus-within/menu-sub-item:opacity-100 group-hover/menu-sub-item:pointer-events-auto group-hover/menu-sub-item:opacity-100 hover:bg-destructive/10 hover:text-destructive tap:pointer-events-auto tap:size-11 tap:opacity-100 tap:[&_svg]:size-4"
                                                                        aria-label={`Remove ${sub.subjectCode} - ${sub.subjectName} from your subjects`}
                                                                        title="Remove subject"
                                                                        onClick={(event) => {
                                                                            event.preventDefault();
                                                                            event.stopPropagation();
                                                                            setOpenMobile(false);
                                                                            setSubjectToRemove(sub);
                                                                            setIsRemoveOpen(true);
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
                                            onClick={() => {
                                                setOpenMobile(false);
                                                setIsSandboxPickerOpen(true);
                                            }}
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
                                            isActive={location.pathname.startsWith(
                                                "/student/rules",
                                            )}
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
                        ) : (
                            <RoleMenu role={role} />
                        )}
                    </nav>
                </SidebarContent>

                <SidebarFooter
                    className="mx-5 gap-2 border-t border-sidebar-border px-0 py-4 group-data-[collapsible=icon]:mx-3"
                    onClick={closeMenuOnLink}
                >
                    <SidebarMenu className="gap-2">
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                render={<Link to="/settings" />}
                                tooltip="Settings"
                                className={cn(
                                    MENU_LINK,
                                    onSettings &&
                                        "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                                )}
                            >
                                <MenuIcon>
                                    <path
                                        d="M12 3.75V5.25M12 18.75V20.25M4.85 4.85L5.8 5.8M18.2 18.2L19.15 19.15M3.75 12H5.25M18.75 12H20.25M4.85 19.15L5.8 18.2M18.2 5.8L19.15 4.85"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                    />
                                    <circle
                                        cx="12"
                                        cy="12"
                                        r="3.5"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                    />
                                </MenuIcon>
                                <span>Settings</span>
                            </SidebarMenuButton>
                        </SidebarMenuItem>

                        {isStudent && (
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    tooltip="Help & Resources"
                                    className={MENU_LINK}
                                    onClick={() => {
                                        setOpenMobile(false);
                                        setIsHelpOpen(true);
                                    }}
                                >
                                    <MenuIcon>
                                        <circle
                                            cx="12"
                                            cy="12"
                                            r="8.5"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                        />
                                        <path
                                            d="M9.7 9.4C9.7 8.1 10.7 7.3 12 7.3C13.5 7.3 14.4 8.1 14.4 9.2C14.4 10.1 13.9 10.7 12.7 11.3C11.9 11.7 11.4 12.2 11.4 13V13.2"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                        />
                                        <circle cx="12" cy="16.3" r="0.7" fill="currentColor" />
                                    </MenuIcon>
                                    <span>Help &amp; Resources</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        )}

                        <SidebarMenuItem>
                            <SidebarMenuButton
                                render={
                                    <Link
                                        to="/"
                                        onClick={(event) => {
                                            // Signed out first, so the login page doesn't
                                            // find the old session still there.
                                            event.preventDefault();
                                            signOut().then(() => navigate("/"));
                                        }}
                                    />
                                }
                                tooltip="Logout"
                                className={cn(
                                    MENU_LINK,
                                    "justify-center bg-warning text-warning-foreground hover:bg-warning/90 hover:text-warning-foreground",
                                )}
                            >
                                <MenuIcon>
                                    <path
                                        d="M14 4.5H17.5C18.6 4.5 19.5 5.4 19.5 6.5V17.5C19.5 18.6 18.6 19.5 17.5 19.5H14"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                    />
                                    <path
                                        d="M10.5 8L6.5 12L10.5 16M6.5 12H15"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </MenuIcon>
                                <span>Logout</span>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarFooter>
            </SidebarRoot>

            {/* The dialogs sit outside the sidebar: on phones its content is
                unmounted when the menu closes. */}
            {/* Help: the close button, Escape or a backdrop click close it. */}
            <Dialog open={isHelpOpen} onOpenChange={setIsHelpOpen}>
                <DialogContent showCloseButton={false} className="p-6 sm:max-w-xs">
                    <DialogClose
                        render={
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                className="absolute top-2 right-2 text-muted-foreground"
                            />
                        }
                        aria-label="Close help and resources"
                    >
                        <XIcon aria-hidden="true" />
                    </DialogClose>
                    <DialogHeader>
                        <DialogTitle>Help &amp; resources</DialogTitle>
                        <DialogDescription className="text-foreground">
                            CompuGrade helps you track courses and understand your progress.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col gap-1">
                        <h3 className="type-small font-semibold">Getting started</h3>
                        <p>
                            Add your courses, review your grades, and use the grade simulator to
                            explore future outcomes. Export your gradebook anytime as a CSV.
                        </p>
                    </div>
                </DialogContent>
            </Dialog>

            {isSandboxPickerOpen && (
                <SandboxSubjectPicker
                    subjects={enrolledSubjects}
                    currentEnrolmentId={
                        enrolledSubjects.find((item) =>
                            [
                                `/student/subject/${item.enrolmentId}`,
                                `/student/subject/${item.enrolmentId}/sandbox`,
                            ].includes(location.pathname),
                        )?.enrolmentId ?? null
                    }
                    termKey={
                        new URLSearchParams(location.search).has("term")
                            ? toTermKey(new URLSearchParams(location.search).get("term"))
                            : null
                    }
                    onClose={() => setIsSandboxPickerOpen(false)}
                />
            )}

            {/* Remove-subject confirmation. Cancel, Escape or a backdrop click
                keep the subject; focus starts on "No, keep it". */}
            <AlertDialog
                open={isRemoveOpen}
                onOpenChange={(open) => {
                    if (removal.pending) return;
                    setIsRemoveOpen(open);
                    removal.clearError();
                }}
            >
                <AlertDialogContent
                    onOverlayClick={() => {
                        if (removal.pending) return;
                        setIsRemoveOpen(false);
                        removal.clearError();
                    }}
                >
                    <AlertDialogHeader>
                        <AlertDialogMedia className="bg-destructive/10 text-destructive">
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path
                                    d="M12 8v5m0 3.5h.01M10.3 3.9 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3l-7.5-13.1a2 2 0 0 0-3.4 0Z"
                                    stroke="currentColor"
                                    strokeWidth="1.7"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </AlertDialogMedia>
                        <AlertDialogTitle>Remove this subject?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Remove “{subjectToRemove?.subjectCode} - {subjectToRemove?.subjectName}”
                            and its personal grade records from your list? Other students will not
                            be affected.
                        </AlertDialogDescription>
                        {removal.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {removal.error.message}
                            </p>
                        )}
                        <ServerStartingNotice show={removal.isSlow} className="m-0" />
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={removal.pending}>
                            No, keep it
                        </AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={removal.pending}
                            onClick={() => removeSubjectEnrollment(subjectToRemove)}
                        >
                            {removal.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {removal.pending ? "Removing…" : "Yes, remove it"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
