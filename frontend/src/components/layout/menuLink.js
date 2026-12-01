// Every sidebar menu entry: a 44px row with a 20px icon. Minimized, it becomes
// an icon-only row of the same height; the label stays for screen readers and
// shows as a tooltip. Shared by every role's menu (Sidebar, RoleMenu).
export const MENU_LINK =
    "h-auto gap-3 rounded-xl p-3 type-small font-semibold text-sidebar-foreground no-underline hover:bg-sidebar-accent hover:text-sidebar-foreground data-active:bg-sidebar-accent data-active:text-sidebar-primary [&_svg]:size-5 group-data-[collapsible=icon]:h-11! group-data-[collapsible=icon]:w-full! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-3!";
