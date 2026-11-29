// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteChangeFocus } from "./RouteChangeFocus";

function Page({ title }) {
    return (
        <main>
            <h1>{title}</h1>
        </main>
    );
}

// Like a lazy page: the heading appears a moment after the path changes.
function SlowPage() {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setReady(true), 10);
        return () => clearTimeout(timer);
    }, []);
    return <main>{ready && <h1>Slow page</h1>}</main>;
}

function Nav() {
    const navigate = useNavigate();
    return (
        <nav>
            {["/b", "/b?task=AT-1", "/a?term=midterm", "/slow"].map((to) => (
                <button key={to} type="button" onClick={() => navigate(to)}>
                    {to}
                </button>
            ))}
        </nav>
    );
}

function renderApp() {
    render(
        <MemoryRouter initialEntries={["/a"]}>
            <RouteChangeFocus />
            <Nav />
            <Routes>
                <Route path="/a" element={<Page title="Page A" />} />
                <Route path="/b" element={<Page title="Page B" />} />
                <Route path="/slow" element={<SlowPage />} />
            </Routes>
        </MemoryRouter>,
    );
}

const go = (to) => fireEvent.click(screen.getByRole("button", { name: to }));

beforeEach(() => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe("RouteChangeFocus", () => {
    it("does nothing on the first load", () => {
        renderApp();

        expect(window.scrollTo).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(document.body);
    });

    it("scrolls to the top and focuses the new page's heading", () => {
        renderApp();
        go("/b");

        const heading = screen.getByRole("heading", { level: 1, name: "Page B" });
        expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
        expect(document.activeElement).toBe(heading);
        expect(heading.getAttribute("tabindex")).toBe("-1");
    });

    it("leaves ?task= to Subject Detail: no scroll and no focus", () => {
        renderApp();
        go("/b?task=AT-1");

        expect(window.scrollTo).not.toHaveBeenCalled();
        expect(document.activeElement).not.toBe(screen.getByRole("heading", { level: 1 }));
    });

    it("keeps the place when only the query changes", () => {
        renderApp();
        go("/a?term=midterm");

        expect(window.scrollTo).not.toHaveBeenCalled();
        expect(document.activeElement).not.toBe(screen.getByRole("heading", { level: 1 }));
    });

    it("waits for a page whose heading appears later", async () => {
        renderApp();
        go("/slow");

        const heading = await screen.findByRole("heading", { level: 1, name: "Slow page" });
        await act(() => Promise.resolve());
        expect(document.activeElement).toBe(heading);
    });
});
