import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { XIcon } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { SandboxSubjectPicker } from "@/components/SandboxSubjectPicker";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Sidebar as SidebarRoot,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from "@/components/ui/sidebar";
import { RemoveSubjectDialog } from "@/features/subjects/components/RemoveSubjectDialog";
import { useApiData } from "@/hooks/useApiData";
import { useSession } from "@/hooks/useSession";
import { useSidebarState } from "@/hooks/useSidebarState";
import { getEnrolledSubjects } from "@/lib/subjects";
import { toTermKey } from "@/lib/terms";
import { cn } from "@/lib/utils";
import { signOut } from "@/services/auth";
import { fetchEnrolments } from "@/services/enrolments";
import { MenuIcon } from "./MenuIcon";
import { MENU_LINK } from "./menuLink";
import { RoleMenu } from "./RoleMenu";
import { StudentMenu } from "./StudentMenu";

// The app's sidebar. A student's menu is StudentMenu; a professor or a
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
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const [subjectToRemove, setSubjectToRemove] = useState(null);
    const [isSandboxPickerOpen, setIsSandboxPickerOpen] = useState(false);
    const [isSubjectsOpen, setIsSubjectsOpen] = useState(() =>
        location.pathname.includes("/student/subject"),
    );
    const { minimized } = useSidebarState();
    const { setOpenMobile, toggleSidebar } = useSidebar();

    // The subject stays set while the confirmation closes, so its text
    // doesn't disappear during the closing animation.
    const [isRemoveOpen, setIsRemoveOpen] = useState(false);

    const enrolledSubjects = getEnrolledSubjects(enrolmentsRead.data);
    const onSettings = location.pathname.includes("/settings");

    // On phones, picking any page closes the menu.
    const closeMenuOnLink = (event) => {
        if (event.target.closest?.("a")) setOpenMobile(false);
    };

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
                        onClick={toggleSidebar}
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
                            <StudentMenu
                                enrolmentsRead={enrolmentsRead}
                                isSubjectsOpen={isSubjectsOpen}
                                onSubjectsOpenChange={setIsSubjectsOpen}
                                onRemoveSubject={(subject) => {
                                    setOpenMobile(false);
                                    setSubjectToRemove(subject);
                                    setIsRemoveOpen(true);
                                }}
                                onOpenSandbox={() => {
                                    setOpenMobile(false);
                                    setIsSandboxPickerOpen(true);
                                }}
                            />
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

            <RemoveSubjectDialog
                subject={subjectToRemove}
                open={isRemoveOpen}
                onOpenChange={setIsRemoveOpen}
                onRemoved={(enrolmentId) => {
                    if (location.pathname.startsWith(`/student/subject/${enrolmentId}`)) {
                        navigate("/student/dashboard");
                    }
                }}
            />
        </>
    );
}
