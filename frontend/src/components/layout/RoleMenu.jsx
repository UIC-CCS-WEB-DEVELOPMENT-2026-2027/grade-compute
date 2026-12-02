// The sidebar menu of a professor, an administrator or a parent (the role
// specs' Screens sections, T-JM-62). The student's menu stays in Sidebar.
import { Link, useLocation } from "react-router-dom";
import {
    BookOpen,
    History,
    Inbox,
    LayoutDashboard,
    Link2,
    Ruler,
    School,
    UserCheck,
    Users,
} from "lucide-react";
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { useApiData } from "@/hooks/useApiData";
import { fetchAdminSummary } from "@/services/admin";
import { MENU_LINK } from "./menuLink";
import { ParentStudentList } from "./ParentStudentList";
import { ProfessorClassList } from "./ProfessorClassList";

// Each role's label and entries: where an entry goes, and the addresses that
// mark it as the current one (the entry's own, and those under it), the list
// shown under it, if any, and the summary's waiting count it shows (T-JM-71).
const MENUS = {
    professor: {
        label: "YOUR TEACHING",
        items: [
            { to: "/professor/classes", label: "Classes", icon: School, List: ProfessorClassList },
            { to: "/professor/rules", label: "Grade Rules", icon: Ruler },
        ],
    },
    admin: {
        label: "ADMINISTRATION",
        items: [
            { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
            {
                to: "/admin/professors",
                label: "Professors",
                icon: UserCheck,
                count: "waitingProfessors",
            },
            { to: "/admin/requests", label: "Requests", icon: Inbox, count: "waitingRequests" },
            { to: "/admin/classes", label: "Classes", icon: School },
            {
                to: "/admin/parent-links",
                label: "Parent links",
                icon: Link2,
                count: "waitingParentLinks",
            },
            { to: "/admin/accounts", label: "Accounts", icon: Users },
            { to: "/admin/subjects", label: "Subjects", icon: BookOpen },
            { to: "/admin/activity", label: "Activity", icon: History },
        ],
    },
    parent: {
        label: "YOUR STUDENTS",
        items: [
            {
                to: "/parent",
                label: "Students",
                icon: Users,
                also: "/parent/students",
                List: ParentStudentList,
            },
        ],
    },
};

function isCurrent(pathname, { to, exact, also }) {
    if (pathname === to) return true;
    if (exact) return false;
    return [to, also].some((path) => path && pathname.startsWith(`${path}/`));
}

// role: the signed-in user's role (not the student's).
export function RoleMenu({ role }) {
    const { pathname } = useLocation();
    // An administrator's waiting counts (spec/roles/admin.md §11).
    const summary = useApiData(role === "admin" ? ["admin", "summary"] : null, (signal) =>
        fetchAdminSummary({ signal }),
    ).data;
    const menu = MENUS[role];
    if (!menu) return null;

    return (
        <SidebarGroup className="gap-4 p-0">
            <SidebarGroupLabel className="mt-1 h-auto px-1 font-bold tracking-widest text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">
                {menu.label}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-2">
                {menu.items.map((item) => {
                    const Icon = item.icon;
                    const List = item.List;
                    return (
                        <SidebarMenuItem key={item.to} className="flex flex-col gap-1">
                            <SidebarMenuButton
                                render={<Link to={item.to} />}
                                isActive={isCurrent(pathname, item)}
                                tooltip={item.label}
                                className={MENU_LINK}
                            >
                                <Icon aria-hidden="true" />
                                <span className="flex-1 truncate">{item.label}</span>
                                {item.count && summary?.[item.count] > 0 && (
                                    <Badge
                                        aria-label={`${summary[item.count]} waiting`}
                                        className="min-w-6 rounded-md px-1.5 group-data-[collapsible=icon]:hidden"
                                    >
                                        {summary[item.count]}
                                    </Badge>
                                )}
                            </SidebarMenuButton>
                            {List && <List />}
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}
