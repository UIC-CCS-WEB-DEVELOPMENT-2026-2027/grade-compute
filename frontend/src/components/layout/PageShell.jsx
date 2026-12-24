import { Header } from "@/components/layout/Header";
import { PageFooter } from "@/components/layout/PageFooter";
import { Sidebar } from "@/components/layout/Sidebar";
import { StaleNotice } from "@/components/StaleNotice";
import { cn } from "@/lib/utils";

// The layout every signed-in page shares (AUDIT G2): the Sidebar, and to its
// right a column with the Header, the page content and the PageFooter. The
// column takes the remaining width, so the header and content always line
// up with the sidebar. Pages without a header or footer today keep that
// through showHeader / showFooter; headerProps go to the Header.
//
// fill: the page is the window's height and its content fills what's left,
// so one part of it can scroll on its own (the class record, T-JM-96); the
// page still scrolls when the window is too short for it. bare: full screen,
// only the content, without the sidebar, header and footer. Both keep the
// same elements around the content, so nothing inside is drawn afresh when
// they change.
export function PageShell({
    children,
    showHeader = true,
    showFooter = true,
    headerProps,
    fill = false,
    bare = false,
}) {
    return (
        <div className={cn("flex w-full bg-background", fill || bare ? "h-dvh" : "min-h-screen")}>
            {!bare && <Sidebar />}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                {showHeader && !bare && <Header {...headerProps} />}
                <main
                    className={cn(
                        "box-border w-full min-w-0 flex-1",
                        bare ? "p-2" : "px-4 py-6 md:px-8 md:py-8 lg:px-10",
                        (fill || bare) && "flex min-h-0 flex-col overflow-auto",
                    )}
                >
                    <StaleNotice />
                    {children}
                </main>
                {showFooter && !bare && <PageFooter />}
            </div>
        </div>
    );
}
