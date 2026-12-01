// @vitest-environment jsdom
// "Requests awaiting verification" on My Subjects (F3, T-JM-53): waiting,
// proposed and rejected requests, and the student's answer to a proposed link.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { makeApiEnrolments } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { VerificationRequests } from "./VerificationRequests";

setupBrowserTests();

function enrolment(id, subjectCode, subjectName, verificationRequest) {
    const [base] = makeApiEnrolments();
    return {
        ...base,
        id,
        class: { ...base.class, id, subjectCode, subjectName, professorName: "Prof. Cruz" },
        verificationRequest,
    };
}

const PROPOSED = enrolment(201, "IT201", "Networking", {
    id: 21,
    status: "link_proposed",
    note: null,
    proposedClassId: 9,
});
const WAITING = enrolment(202, "IT202", "Databases", {
    id: 22,
    status: "pending",
    note: null,
    proposedClassId: null,
});
const REJECTED = enrolment(203, "IT203", "Web Design", {
    id: 23,
    status: "rejected",
    note: "No class with this code this semester.",
    proposedClassId: null,
});

function item(name) {
    return screen.getByRole("heading", { name }).closest("li");
}

describe("VerificationRequests", () => {
    it("shows nothing when no request needs listing", () => {
        const { container } = render(<VerificationRequests enrolments={makeApiEnrolments()} />);
        expect(container.textContent).toBe("");
    });

    it("lists each request with its status, a proposed link first", () => {
        fakeApi({});
        render(<VerificationRequests enrolments={[WAITING, REJECTED, PROPOSED]} />);

        expect(
            screen.getByRole("heading", { name: "Requests awaiting verification" }),
        ).toBeTruthy();
        const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
        expect(titles).toEqual(["Networking", "Databases", "Web Design"]);
        expect(within(item("Databases")).getByText("Waiting")).toBeTruthy();
        expect(within(item("Web Design")).getByText("Not verified")).toBeTruthy();
        expect(
            within(item("Web Design")).getByText("No class with this code this semester."),
        ).toBeTruthy();
        expect(
            within(item("Networking")).getByText(
                "Your professor has this subject in CompUGrade. Link it to see official scores?",
            ),
        ).toBeTruthy();
        expect(within(item("Databases")).queryByRole("button")).toBeNull();
    });

    it("links a proposed subject", async () => {
        const server = fakeApi({
            "POST /verification-requests/:id/accept-link": () => ({ data: { id: 301 } }),
        });
        render(<VerificationRequests enrolments={[PROPOSED]} />);

        fireEvent.click(screen.getByRole("button", { name: "Link it" }));

        expect(screen.getByRole("button", { name: "Linking…" }).disabled).toBe(true);
        await screen.findByRole("button", { name: "Link it" });
        expect(server.callsTo("POST", "/verification-requests/21/accept-link")).toHaveLength(1);
    });

    it("declines a proposed link", async () => {
        const server = fakeApi({
            "POST /verification-requests/:id/decline-link": () => ({
                data: { id: 21, status: "pending", note: null, proposedClassId: null },
            }),
        });
        render(<VerificationRequests enrolments={[PROPOSED]} />);

        fireEvent.click(screen.getByRole("button", { name: "Decline" }));

        await screen.findByRole("button", { name: "Decline" });
        expect(server.callsTo("POST", "/verification-requests/21/decline-link")).toHaveLength(1);
    });

    it("says when the link no longer waits for an answer", async () => {
        fakeApi({
            "POST /verification-requests/:id/accept-link": () => ({
                status: 409,
                data: { message: "This link is no longer waiting for your answer." },
            }),
        });
        render(<VerificationRequests enrolments={[PROPOSED]} />);

        fireEvent.click(screen.getByRole("button", { name: "Link it" }));

        expect(
            await screen.findByText("This link is no longer waiting for your answer."),
        ).toBeTruthy();
    });
});
