// @vitest-environment jsdom
// A parent's request that waits for the student, above their subjects in both
// views (F4, T-JM-195).
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppSidebarProvider } from "@/components/layout/AppSidebarProvider";
import { SimpleHome } from "@/pages/student/simple/SimpleHome";
import { SimpleSubjects } from "@/pages/student/simple/SimpleSubjects";
import { StudentDashboard } from "@/pages/student/StudentDashboard";
import { SubjectMenu } from "@/pages/student/SubjectMenu";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { ParentRequestNotices } from "./ParentRequestNotices";

setupBrowserTests();

const link = (id, name, status = "waiting_for_student") => ({
    id,
    relationship: "Mother",
    status,
    note: null,
    createdAt: "2026-11-10T02:00:00.000000Z",
    parent: { name, email: `parent${id}@example.com` },
});

const ASKS = "Rosa Ang asks to see your official grades as your mother.";

function serve(links) {
    return fakeApi({
        "GET /parent-links": () => ({ data: links }),
        "GET /enrolments": () => ({ data: [] }),
        "GET /semesters": () => ({
            data: [{ semester: "first", academicYear: "2026-2027", isCurrent: true }],
        }),
        "GET /semesters/current": () => ({
            data: { semester: "first", academicYear: "2026-2027" },
        }),
    });
}

function renderIn(children, address = "/student/dashboard") {
    return render(
        <MemoryRouter initialEntries={[address]}>
            <AppSidebarProvider>{children}</AppSidebarProvider>
        </MemoryRouter>,
    );
}

describe("ParentRequestNotices", () => {
    it("shows each waiting request, with Review to answer it in Settings", async () => {
        serve([link(1, "Rosa Ang"), link(2, "Ben Ang"), link(3, "Lito Ang", "approved")]);
        renderIn(<ParentRequestNotices />);
        expect(await screen.findByText(ASKS)).toBeTruthy();
        expect(screen.getAllByRole("listitem")).toHaveLength(2);
        expect(screen.queryByText(/Lito Ang/)).toBeNull();
        const review = screen.getByRole("link", { name: "Review Rosa Ang's request" });
        expect(review.getAttribute("href")).toBe("/settings?section=parents");
    });

    it.each([
        ["none waits", () => ({ data: [link(3, "Lito Ang", "rejected")] })],
        ["they can't be read", () => ({ status: 500, data: {} })],
    ])("shows nothing when %s", async (_, answer) => {
        const server = fakeApi({ "GET /parent-links": answer });
        const { container } = renderIn(<ParentRequestNotices />);
        await waitFor(() => expect(server.callsTo("GET", "/parent-links")).toHaveLength(1));
        await waitFor(() => expect(container.querySelector("ul")).toBeNull());
        expect(container.textContent).toBe("");
    });
});

describe("where the notice shows", () => {
    it.each([
        ["the Dashboard", <StudentDashboard key="page" />, "/student/dashboard"],
        ["My Subjects", <SubjectMenu key="page" />, "/student/subject"],
        ["Home in Simple view", <SimpleHome key="page" />, "/student/dashboard"],
        ["My Subjects in Simple view", <SimpleSubjects key="page" />, "/student/subject"],
    ])("shows it on %s", async (_, page, address) => {
        serve([link(1, "Rosa Ang")]);
        renderIn(page, address);
        expect(await screen.findByText(ASKS)).toBeTruthy();
    });
});
