// The sidebar menu of a professor or a parent (the role specs' Screens
// sections, T-JM-62). The student's menu stays in Sidebar.
import { Link, useLocation } from "react-router-dom";
import { Ruler, School, Users } from "lucide-react";
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar";
import { MENU_LINK } from "./menuLink";
import { ParentStudentList } from "./ParentStudentList";
import { ProfessorClassList } from "./ProfessorClassList";

// Each role's label and entries: where an entry goes, and the addresses that
// mark it as the current one (the entry's own, and those under it), and the
// list shown under it, if any.
const MENUS = {
    professor: {
        label: "YOUR TEACHING",
        items: [
            { to: "/professor/classes", label: "Classes", icon: School, List: ProfessorClassList },
            { to: "/professor/rules", label: "Grade Rules", icon: Ruler },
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

function isCurrent(pathname, { to, also }) {
    if (pathname === to) return true;
    return [to, also].some((path) => path && pathname.startsWith(`${path}/`));
}

// role: the signed-in user's role (not the student's).
export function RoleMenu({ role }) {
    const { pathname } = useLocation();
    const menu = MENUS[role];
    if (!menu) return null;

    return (
        <SidebarGroup className="gap-3 p-0">
            <SidebarGroupLabel className="mt-3 h-auto px-2 font-bold tracking-widest text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">
                {menu.label}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-1.5">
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
                            </SidebarMenuButton>
                            {List && <List />}
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}
