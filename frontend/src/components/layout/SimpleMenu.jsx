// The student's menu in Simple view (F29): Home, My Subjects and My Goal.
// Settings, Help and Log out are Sidebar's, as in every menu.
import { Link, useLocation } from "react-router-dom";
import { BookOpenIcon, HouseIcon, TargetIcon } from "lucide-react";
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar";
import { MENU_LINK } from "./menuLink";

const isGoal = (path) => path === "/student/goal" || path.endsWith("/sandbox");

const ITEMS = [
    {
        label: "Home",
        to: "/student/dashboard",
        icon: HouseIcon,
        isActive: (path) => path === "/student/dashboard",
    },
    {
        label: "My Subjects",
        to: "/student/subject",
        icon: BookOpenIcon,
        isActive: (path) => path.startsWith("/student/subject") && !isGoal(path),
    },
    { label: "My Goal", to: "/student/goal", icon: TargetIcon, isActive: isGoal },
];

export function SimpleMenu() {
    const { pathname } = useLocation();
    return (
        <SidebarGroup className="gap-3 p-0">
            <SidebarGroupLabel className="mt-3 h-auto px-2 font-bold tracking-widest text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">
                MY SCHOOL SPACE
            </SidebarGroupLabel>
            <SidebarMenu className="gap-1.5">
                {ITEMS.map(({ label, to, icon: Icon, isActive }) => (
                    <SidebarMenuItem key={to}>
                        <SidebarMenuButton
                            render={<Link to={to} />}
                            isActive={isActive(pathname)}
                            tooltip={label}
                            className={MENU_LINK}
                        >
                            <Icon aria-hidden="true" />
                            <span>{label}</span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}
