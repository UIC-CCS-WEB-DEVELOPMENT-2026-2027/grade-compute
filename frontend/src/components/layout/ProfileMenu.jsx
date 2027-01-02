// The menu beside the name (F13, T-2), for every role: Settings, Help and Log
// out, as at the foot of the sidebar.
import { Link, useNavigate } from "react-router-dom";
import { ChevronDownIcon, CircleQuestionMarkIcon, LogOutIcon, SettingsIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/services/auth";

export function ProfileMenu({ className }) {
    const navigate = useNavigate();
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon-sm" className={className} />}
                aria-label="Open profile menu"
            >
                <ChevronDownIcon className="size-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-40">
                <DropdownMenuItem render={<Link to="/settings" />} className="no-underline">
                    <SettingsIcon aria-hidden="true" />
                    Settings
                </DropdownMenuItem>
                <DropdownMenuItem render={<Link to="/help" />} className="no-underline">
                    <CircleQuestionMarkIcon aria-hidden="true" />
                    Help
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => signOut().then((ok) => ok && navigate("/"))}>
                    <LogOutIcon aria-hidden="true" />
                    Log out
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
