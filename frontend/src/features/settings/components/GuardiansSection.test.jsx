// @vitest-environment jsdom
// "Parents and guardians" in Settings (F14, T-JM-55): guardian details, the
// parent link code, and the parents' links and requests.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { GuardiansSection } from "./GuardiansSection";

setupBrowserTests();

const ROSA = { id: 4, name: "Rosa Ang", relationship: "Mother", email: "rosa@example.com" };

function link(overrides) {
    return {
        id: 9,
        relationship: "Mother",
        status: "approved",
        note: null,
        createdAt: "2026-11-30T01:00:00.000000Z",
        parent: { name: "Rosa Ang", email: "rosa@example.com" },
        ...overrides,
    };
}

// A fake API that keeps the guardians and links, so the read after a write
// shows what was written, as the real one does.
function serve({ guardians = [], links = [] } = {}, routes = {}) {
    let storedGuardians = structuredClone(guardians);
    let storedLinks = structuredClone(links);
    const server = fakeApi({
        "GET /guardians": () => ({ data: storedGuardians }),
        "POST /guardians": ({ body }) => {
            const guardian = { id: 50 + storedGuardians.length, ...body };
            storedGuardians = [...storedGuardians, guardian];
            return { status: 201, data: { data: guardian } };
        },
        "PATCH /guardians/:id": ({ params, body }) => {
            storedGuardians = storedGuardians.map((item) =>
                item.id === Number(params.id) ? { ...item, ...body } : item,
            );
            return { data: storedGuardians.find((item) => item.id === Number(params.id)) };
        },
        "DELETE /guardians/:id": ({ params }) => {
            storedGuardians = storedGuardians.filter((item) => item.id !== Number(params.id));
            return { status: 204 };
        },
        "GET /parent-links": () => ({ data: storedLinks }),
        "POST /parent-links/:id/allow": ({ params }) => {
            storedLinks = storedLinks.map((item) =>
                item.id === Number(params.id) ? { ...item, status: "approved" } : item,
            );
            return { data: storedLinks[0] };
        },
        "POST /parent-links/:id/decline": ({ params }) => {
            storedLinks = storedLinks.map((item) =>
                item.id === Number(params.id) ? { ...item, status: "rejected" } : item,
            );
            return { data: storedLinks[0] };
        },
        "DELETE /parent-links/:id": ({ params }) => {
            storedLinks = storedLinks.filter((item) => item.id !== Number(params.id));
            return { status: 204 };
        },
        "POST /parent-link-codes": () => ({
            status: 201,
            data: { data: { code: "K7M2QX9P", expiresAt: "2026-12-03T02:00:00.000000Z" } },
        }),
        ...routes,
    });
    render(<GuardiansSection />);
    return server;
}

function section(name) {
    return within(screen.getByRole("heading", { name }).closest("section"));
}

describe("GuardiansSection guardian details", () => {
    it("adds the first guardian, checking the fields first", async () => {
        const server = serve();

        fireEvent.click(await screen.findByRole("button", { name: "Add a guardian" }));
        const form = within(screen.getByRole("form", { name: "Add a guardian" }));
        fireEvent.change(form.getByLabelText("Email"), { target: { value: "rosa@" } });
        fireEvent.click(form.getByRole("button", { name: "Add guardian" }));

        expect(form.getByText("Full name is required.")).toBeTruthy();
        expect(form.getByText("Relationship is required.")).toBeTruthy();
        expect(form.getByText("Enter a valid email address.")).toBeTruthy();
        expect(server.callsTo("POST", "/guardians")).toHaveLength(0);

        fireEvent.change(form.getByLabelText("Full name"), { target: { value: " Rosa Ang " } });
        fireEvent.change(form.getByLabelText("Relationship"), { target: { value: "Mother" } });
        fireEvent.change(form.getByLabelText("Email"), {
            target: { value: "rosa@example.com" },
        });
        fireEvent.click(form.getByRole("button", { name: "Add guardian" }));

        expect(await section("Guardian details").findByText("Rosa Ang")).toBeTruthy();
        expect(server.callsTo("POST", "/guardians")[0].body).toEqual({
            name: "Rosa Ang",
            relationship: "Mother",
            email: "rosa@example.com",
        });
    });

    it("shows the API's message under its field", async () => {
        serve(
            {},
            {
                "POST /guardians": () => ({
                    status: 422,
                    data: {
                        message: "Use 30 characters or fewer.",
                        errors: { relationship: ["Use 30 characters or fewer."] },
                    },
                }),
            },
        );

        fireEvent.click(await screen.findByRole("button", { name: "Add a guardian" }));
        const form = within(screen.getByRole("form", { name: "Add a guardian" }));
        fireEvent.change(form.getByLabelText("Full name"), { target: { value: "Rosa Ang" } });
        fireEvent.change(form.getByLabelText("Relationship"), { target: { value: "Mother" } });
        fireEvent.change(form.getByLabelText("Email"), { target: { value: "rosa@example.com" } });
        fireEvent.click(form.getByRole("button", { name: "Add guardian" }));

        expect(await form.findByText("Use 30 characters or fewer.")).toBeTruthy();
        expect(form.getByLabelText("Relationship").getAttribute("aria-invalid")).toBe("true");
    });

    it("changes a guardian's details", async () => {
        const server = serve({ guardians: [ROSA] });

        fireEvent.click(await screen.findByRole("button", { name: "Change Rosa Ang's details" }));
        const form = within(screen.getByRole("form", { name: "Change Rosa Ang's details" }));
        fireEvent.change(form.getByLabelText("Relationship"), { target: { value: "Guardian" } });
        fireEvent.click(form.getByRole("button", { name: "Save changes" }));

        expect(
            await section("Guardian details").findByText(/Guardian · rosa@example.com/),
        ).toBeTruthy();
        expect(server.callsTo("PATCH", "/guardians/4")).toHaveLength(1);
    });

    it("removes a guardian after a confirmation", async () => {
        const server = serve({ guardians: [ROSA] });

        fireEvent.click(await screen.findByRole("button", { name: "Remove Rosa Ang's details" }));
        const dialog = within(screen.getByRole("alertdialog"));
        expect(dialog.getByText("Remove these guardian details?")).toBeTruthy();
        fireEvent.click(dialog.getByRole("button", { name: "Yes, remove" }));

        expect(await screen.findByText("No guardian details yet")).toBeTruthy();
        expect(server.callsTo("DELETE", "/guardians/4")).toHaveLength(1);
    });
});

describe("GuardiansSection link for a parent (T-JM-195)", () => {
    const LINK = `${window.location.origin}/link#code=K7M2QX9P`;

    async function createLink() {
        serve();
        fireEvent.click(screen.getByRole("button", { name: "Create a link" }));
        await screen.findByText("K7M2QX9P");
    }

    function allowCopying(writeText) {
        Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    }

    it("shows a QR code, the link and the code once, with when they stop working", async () => {
        await createLink();

        expect(screen.getByText(LINK)).toBeTruthy();
        expect(await screen.findByRole("img", { name: "QR code of the link" })).toBeTruthy();
        expect(screen.getByText(/Works until Dec 3, 2026/)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Create a new link" })).toBeTruthy();
    });

    it("says who to give it to, before one is made", () => {
        serve();
        expect(
            screen.getByText(
                /Anyone you give this to can follow your official grades\. Give it only to your parent or guardian\./,
            ),
        ).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Copy link" })).toBeNull();
    });

    it("copies the link", async () => {
        const writeText = vi.fn(() => Promise.resolve());
        allowCopying(writeText);
        await createLink();
        fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
        expect(await screen.findByText("Link copied.")).toBeTruthy();
        expect(writeText).toHaveBeenCalledWith(LINK);
    });

    it("says so when the browser doesn't let it copy", async () => {
        allowCopying(() => Promise.reject(new Error("denied")));
        await createLink();
        fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
        expect(await screen.findByText("Select the link and copy it yourself.")).toBeTruthy();
    });
});

describe("GuardiansSection links and requests", () => {
    it("says when no parent has asked yet", async () => {
        serve();

        expect(await screen.findByText("No parents linked yet")).toBeTruthy();
    });

    it("lets the student allow a request that waits for them", async () => {
        const server = serve({ links: [link({ status: "waiting_for_student" })] });

        expect(
            await screen.findByText("Rosa Ang asks to see your official grades as your mother."),
        ).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Allow" }));

        expect(await screen.findByText("Linked")).toBeTruthy();
        expect(screen.getByText("They can see your official grades.")).toBeTruthy();
        expect(server.callsTo("POST", "/parent-links/9/allow")).toHaveLength(1);
    });

    it("lets the student decline it", async () => {
        const server = serve({ links: [link({ status: "waiting_for_student" })] });

        fireEvent.click(await screen.findByRole("button", { name: "Decline" }));

        expect(await screen.findByText("Not approved")).toBeTruthy();
        expect(server.callsTo("POST", "/parent-links/9/decline")).toHaveLength(1);
        // It stays, so the parent can't ask again (T-JM-169).
        expect(screen.queryByRole("button", { name: /Remove Rosa Ang's/ })).toBeNull();
    });

    it("lets the student remove a request that the old approval step ended", async () => {
        const server = serve({
            links: [link({ status: "rejected", note: "Ask the student for a new link." })],
        });

        fireEvent.click(await screen.findByRole("button", { name: "Remove Rosa Ang's request" }));
        fireEvent.click(
            within(screen.getByRole("alertdialog")).getByRole("button", { name: "Yes, remove" }),
        );

        await waitFor(() => expect(screen.getByText("No parents linked yet")).toBeTruthy());
        expect(server.callsTo("DELETE", "/parent-links/9")).toHaveLength(1);
    });

    it("says when a request no longer waits for an answer", async () => {
        serve(
            { links: [link({ status: "waiting_for_student" })] },
            {
                "POST /parent-links/:id/allow": () => ({
                    status: 409,
                    data: { message: "This request isn't waiting for your answer." },
                }),
            },
        );

        fireEvent.click(await screen.findByRole("button", { name: "Allow" }));

        expect(await screen.findByText("This request isn't waiting for your answer.")).toBeTruthy();
    });

    it("removes a linked parent after a confirmation", async () => {
        const server = serve({ links: [link()] });

        expect(await screen.findByText("Linked")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Remove Rosa Ang's link" }));
        const dialog = within(screen.getByRole("alertdialog"));
        expect(dialog.getByText("Rosa Ang won't see your official grades any more.")).toBeTruthy();
        fireEvent.click(dialog.getByRole("button", { name: "Yes, remove" }));

        await waitFor(() => expect(screen.getByText("No parents linked yet")).toBeTruthy());
        expect(server.callsTo("DELETE", "/parent-links/9")).toHaveLength(1);
    });
});
