// Every sidebar menu entry: a 48px row with a 20px icon. Minimized, it becomes
// a 44px icon-only row; the label stays for screen readers and
// shows as a tooltip. Shared by every role's menu (Sidebar, RoleMenu).
export const MENU_LINK =
    "h-auto min-h-12 gap-3 rounded-lg px-3 py-2 type-small font-semibold text-sidebar-foreground no-underline hover:bg-sidebar-accent hover:text-sidebar-foreground data-active:bg-sidebar-accent data-active:text-sidebar-primary data-active:shadow-row-active [&_svg]:size-5 group-data-[collapsible=icon]:h-11! group-data-[collapsible=icon]:min-h-11! group-data-[collapsible=icon]:w-full! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-3!";
