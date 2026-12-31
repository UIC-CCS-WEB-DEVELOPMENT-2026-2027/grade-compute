// @vitest-environment jsdom
// What a student lets a parent get (spec/roles/parent.md §8, T-JM-196), in Settings,
// "Parents and guardians": asked before making a link and before allowing a request, and
// changed later beside each linked parent.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { GuardiansSection } from "./GuardiansSection";

setupBrowserTests();

const QUESTION = "What can this parent get?";
const WITH_EMAIL = "Grades, and a weekly email when there are new scores";
const GRADES_ONLY = "Grades only";
const CHOOSE = "Choose what this parent can get.";

const ROSA = {
    id: 9,
    relationship: "Mother",
    status: "approved",
    note: null,
    weeklyEmail: false,
    parent: { name: "Rosa Ang", email: "rosa@example.com" },
};
const WAITING = { ...ROSA, status: "waiting_for_student", weeklyEmail: undefined };

// A fake API that keeps the links, so a read after a write shows what was written.
async function serve({ emailCode = true, links = [], routes = {} } = {}) {
    let stored = links;
    const change = (id, changes) => {
        stored = stored.map((link) => (link.id === Number(id) ? { ...link, ...changes } : link));
        return { data: stored.find((link) => link.id === Number(id)) };
    };
    const server = fakeApi({
        "GET /register/options": () => ({ data: { professorCode: false, emailCode } }),
        "GET /guardians": () => ({ data: [] }),
        "GET /parent-links": () => ({ data: stored }),
        "POST /parent-links/:id/allow": ({ params, body }) =>
            change(params.id, { status: "approved", weeklyEmail: body?.weeklyEmail ?? false }),
        "PATCH /parent-links/:id": ({ params, body }) => change(params.id, body),
        "POST /parent-link-codes": () => ({
            status: 201,
            data: { data: { code: "K7M2QX9P", expiresAt: "2026-12-03T02:00:00.000000Z" } },
        }),
        ...routes,
    });
    await act(async () => {
        render(<GuardiansSection />);
    });
    return server;
}

const linkForParent = () => within(screen.getByRole("region", { name: "Link for a parent" }));
const requests = () => within(screen.getByRole("region", { name: "Links and requests" }));

async function click(element) {
    await act(async () => {
        fireEvent.click(element);
    });
}

const refusal = { status: 422, data: { message: CHOOSE, errors: { weeklyEmail: [CHOOSE] } } };

describe("making a link", () => {
    it("asks first, with nothing chosen", async () => {
        const server = await serve();
        const answers = linkForParent().getAllByRole("radio");
        expect(linkForParent().getByRole("radiogroup", { name: QUESTION })).toBeTruthy();
        expect(answers.map((radio) => radio.getAttribute("aria-checked"))).toEqual([
            "false",
            "false",
        ]);

        await click(linkForParent().getByRole("button", { name: "Create a link" }));
        expect(linkForParent().getByText(CHOOSE)).toBeTruthy();
        expect(document.activeElement).toBe(answers[0]);
        expect(server.callsTo("POST", "/parent-link-codes")).toHaveLength(0);
    });

    it.each([
        [WITH_EMAIL, true, "This parent gets your grades, and a weekly email."],
        [GRADES_ONLY, false, "This parent gets your grades only."],
    ])("sends the answer and says it: %s", async (label, weeklyEmail, line) => {
        const server = await serve();
        await click(linkForParent().getByRole("radio", { name: label }));
        await click(linkForParent().getByRole("button", { name: "Create a link" }));
        expect(server.callsTo("POST", "/parent-link-codes")[0].body).toEqual({ weeklyEmail });
        expect(linkForParent().getByText(line)).toBeTruthy();
    });

    it("asks again for the next link", async () => {
        const server = await serve();
        await click(linkForParent().getByRole("radio", { name: WITH_EMAIL }));
        await click(linkForParent().getByRole("button", { name: "Create a link" }));
        await click(linkForParent().getByRole("button", { name: "Create a new link" }));
        expect(linkForParent().getByText(CHOOSE)).toBeTruthy();
        expect(server.callsTo("POST", "/parent-link-codes")).toHaveLength(1);
        // The link that was made stays: it can't be shown again.
        expect(linkForParent().getByText("K7M2QX9P")).toBeTruthy();
    });

    it("isn't asked where the site can't send emails", async () => {
        const server = await serve({ emailCode: false });
        expect(screen.queryByText(QUESTION)).toBeNull();
        await click(linkForParent().getByRole("button", { name: "Create a link" }));
        expect(server.callsTo("POST", "/parent-link-codes")).toHaveLength(1);
        expect(linkForParent().getByText("K7M2QX9P")).toBeTruthy();
        expect(linkForParent().queryByText(/This parent gets/)).toBeNull();
    });

    it("asks when the API wants an answer before the site is known to send emails", async () => {
        await serve({
            routes: {
                "GET /register/options": () => new Promise(() => {}),
                "POST /parent-link-codes": () => refusal,
            },
        });
        expect(screen.queryByText(QUESTION)).toBeNull();
        await click(linkForParent().getByRole("button", { name: "Create a link" }));
        expect(linkForParent().getByRole("radiogroup", { name: QUESTION })).toBeTruthy();
        expect(linkForParent().getAllByText(CHOOSE)).toHaveLength(1);
    });

    it("keeps asking once the API wanted an answer, and sends it", async () => {
        const answers = [
            refusal,
            {
                status: 201,
                data: { data: { code: "K7M2QX9P", expiresAt: "2026-12-03T02:00:00Z" } },
            },
        ];
        const server = await serve({
            routes: {
                "GET /register/options": () => new Promise(() => {}),
                "POST /parent-link-codes": () => answers.shift(),
            },
        });
        await click(linkForParent().getByRole("button", { name: "Create a link" }));
        await click(linkForParent().getByRole("radio", { name: WITH_EMAIL }));
        expect(
            linkForParent().getByRole("radio", { name: WITH_EMAIL }).getAttribute("aria-checked"),
        ).toBe("true");
        await click(linkForParent().getByRole("button", { name: "Create a link" }));
        expect(server.callsTo("POST", "/parent-link-codes")[1].body).toEqual({ weeklyEmail: true });
        // Asked again for the next link, without the last one's error.
        expect(linkForParent().getByRole("radiogroup", { name: QUESTION })).toBeTruthy();
        expect(linkForParent().queryByText(CHOOSE)).toBeNull();
    });
});

describe("allowing a request", () => {
    it("asks first", async () => {
        const server = await serve({ links: [WAITING] });
        await click(requests().getByRole("button", { name: "Allow" }));
        expect(requests().getByText(CHOOSE)).toBeTruthy();
        expect(document.activeElement).toBe(requests().getAllByRole("radio")[0]);
        expect(server.callsTo("POST", "/parent-links/9/allow")).toHaveLength(0);
    });

    it("sends the answer, and the link shows it", async () => {
        const server = await serve({ links: [WAITING] });
        await click(requests().getByRole("radio", { name: WITH_EMAIL }));
        await click(requests().getByRole("button", { name: "Allow" }));
        expect(server.callsTo("POST", "/parent-links/9/allow")[0].body).toEqual({
            weeklyEmail: true,
        });
        const weekly = await requests().findByRole("switch", { name: "Weekly email to Rosa Ang" });
        expect(weekly.getAttribute("aria-checked")).toBe("true");
    });

    it("needs no answer to decline", async () => {
        const server = await serve({
            links: [WAITING],
            routes: { "POST /parent-links/:id/decline": () => ({ data: WAITING }) },
        });
        await click(requests().getByRole("button", { name: "Decline" }));
        expect(server.callsTo("POST", "/parent-links/9/decline")).toHaveLength(1);
        expect(requests().queryByText(CHOOSE)).toBeNull();
    });
});

describe("a linked parent", () => {
    const weekly = () => requests().getByRole("switch", { name: "Weekly email to Rosa Ang" });

    it("gets the email once the student turns it on, and off again", async () => {
        const server = await serve({ links: [ROSA] });
        expect(weekly().getAttribute("aria-checked")).toBe("false");
        await click(weekly());
        await waitFor(() => expect(weekly().getAttribute("aria-checked")).toBe("true"));
        await click(weekly());
        await waitFor(() => expect(weekly().getAttribute("aria-checked")).toBe("false"));
        expect(server.callsTo("PATCH", "/parent-links/9").map(({ body }) => body)).toEqual([
            { weeklyEmail: true },
            { weeklyEmail: false },
        ]);
    });

    it("keeps one parent's change when another's is saved after it", async () => {
        const LITO = {
            ...ROSA,
            id: 10,
            weeklyEmail: true,
            parent: { name: "Lito Ang", email: "lito@example.com" },
        };
        // The server saves each at once, and answers when the test says so.
        const stored = { 9: { ...ROSA, weeklyEmail: true }, 10: LITO };
        const answer = {};
        await serve({
            routes: {
                "GET /parent-links": () => ({ data: Object.values(stored) }),
                "PATCH /parent-links/:id": ({ params: { id }, body }) => {
                    stored[id] = { ...stored[id], ...body };
                    return new Promise((resolve) => {
                        answer[id] = () => resolve({ data: stored[id] });
                    });
                },
            },
        });
        const isOn = (name) =>
            requests()
                .getByRole("switch", { name: `Weekly email to ${name}` })
                .getAttribute("aria-checked");
        await click(weekly());
        await click(requests().getByRole("switch", { name: "Weekly email to Lito Ang" }));
        await act(async () => answer[9]());
        await act(async () => answer[10]());
        await waitFor(() => expect(isOn("Lito Ang")).toBe("false"));
        expect(isOn("Rosa Ang")).toBe("false");
    });

    it("keeps the switch and says why when it isn't saved", async () => {
        await serve({
            links: [ROSA],
            routes: {
                "PATCH /parent-links/:id": () => ({ status: 500, data: {} }),
            },
        });
        await click(weekly());
        expect(await requests().findByRole("alert")).toBeTruthy();
        expect(weekly().getAttribute("aria-checked")).toBe("false");
    });

    it("has no switch where the site can't send emails", async () => {
        await serve({ emailCode: false, links: [ROSA] });
        expect(requests().getByText("Linked")).toBeTruthy();
        expect(requests().queryByRole("switch")).toBeNull();
    });
});
