import { Component } from "react";
import { TriangleAlertIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";

// The screen shown instead of a blank page when a screen fails to render.
// "Go to the Dashboard" is a full page load, so the app starts again cleanly
// (RequireStudent sends a signed-out visitor to the login page).
function ErrorScreen() {
    return (
        <main className="flex min-h-dvh bg-background p-6">
            <Empty role="alert">
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <TriangleAlertIcon aria-hidden="true" />
                    </EmptyMedia>
                    <h1 className="m-0 type-page-title">Something went wrong</h1>
                    <EmptyDescription className="type-body">
                        This screen ran into a problem. Reload the page, or go back to the
                        Dashboard.
                    </EmptyDescription>
                </EmptyHeader>
                <EmptyContent className="flex-row flex-wrap justify-center">
                    <Button type="button" onClick={() => window.location.reload()}>
                        Reload
                    </Button>
                    <a
                        href="/student/dashboard"
                        className={cn(buttonVariants({ variant: "outline" }), "no-underline")}
                    >
                        Go to the Dashboard
                    </a>
                </EmptyContent>
            </Empty>
        </main>
    );
}

// The app-wide error boundary (docs/archive/ERROR_HANDLING_REVIEW.md E6). React can
// only catch render errors in a class component, so this is the app's one
// class (AGENTS.md section 6). It catches errors while rendering, not in event
// handlers or async code.
export class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        console.error("CompUGrade: a screen failed to render.", error, info.componentStack);
    }

    render() {
        return this.state.hasError ? <ErrorScreen /> : this.props.children;
    }
}
