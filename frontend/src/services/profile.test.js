// @vitest-environment jsdom
// Parents and guardians through the API (spec/api.md §5.2, §5.7).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import {
    addGuardian,
    allowParentLink,
    createParentLinkCode,
    declineParentLink,
    fetchGuardians,
    fetchParentLinks,
    removeGuardian,
    removeParentLink,
    saveWeeklyEmail,
    updateGuardian,
} from "./profile.js";

const GUARDIAN = { id: 4, name: "Rosa Ang", relationship: "Mother", email: "rosa@example.com" };
const LINK = {
    id: 9,
    relationship: "Mother",
    status: "waiting_for_student",
    note: null,
    createdAt: "2026-11-30T01:00:00.000000Z",
    parent: { name: "Rosa Ang", email: "rosa@example.com" },
};

describe("guardian details", () => {
    it("reads, adds, changes and removes them", async () => {
        const server = fakeApi({
            "GET /guardians": () => ({ data: [GUARDIAN] }),
            "POST /guardians": ({ body }) => ({ status: 201, data: { data: { id: 5, ...body } } }),
            "PATCH /guardians/:id": ({ body }) => ({ data: { ...GUARDIAN, ...body } }),
            "DELETE /guardians/:id": () => ({ status: 204 }),
        });

        await expect(fetchGuardians()).resolves.toEqual([GUARDIAN]);
        await expect(
            addGuardian({ name: "Ben Ang", relationship: "Father", email: "ben@example.com" }),
        ).resolves.toMatchObject({ id: 5, name: "Ben Ang" });
        await expect(updateGuardian(4, { relationship: "Guardian" })).resolves.toMatchObject({
            relationship: "Guardian",
        });
        await removeGuardian(4);

        expect(server.callsTo("PATCH", "/guardians/4")[0].body).toEqual({
            relationship: "Guardian",
        });
        expect(server.callsTo("DELETE", "/guardians/4")).toHaveLength(1);
    });
});

describe("parent link code", () => {
    it("makes a new code", async () => {
        fakeApi({
            "POST /parent-link-codes": () => ({
                status: 201,
                data: { data: { code: "AB12CD34", expiresAt: "2026-12-03T01:00:00.000000Z" } },
            }),
        });

        await expect(createParentLinkCode()).resolves.toEqual({
            code: "AB12CD34",
            expiresAt: "2026-12-03T01:00:00.000000Z",
        });
    });

    it("sends what the parent can get", async () => {
        const server = fakeApi({
            "POST /parent-link-codes": () => ({ status: 201, data: { data: {} } }),
        });
        await createParentLinkCode({ weeklyEmail: true });
        expect(server.callsTo("POST", "/parent-link-codes")[0].body).toEqual({ weeklyEmail: true });
    });
});

describe("the weekly email of a linked parent (T-JM-196)", () => {
    it("is chosen when allowing, and changed later", async () => {
        const server = fakeApi({
            "POST /parent-links/:id/allow": () => ({ data: LINK }),
            "PATCH /parent-links/:id": ({ body }) => ({ data: { ...LINK, ...body } }),
        });
        await allowParentLink(9, { weeklyEmail: false });
        expect(server.callsTo("POST", "/parent-links/9/allow")[0].body).toEqual({
            weeklyEmail: false,
        });
        await expect(saveWeeklyEmail(9, true)).resolves.toEqual({ ...LINK, weeklyEmail: true });
        expect(server.callsTo("PATCH", "/parent-links/9")[0].body).toEqual({ weeklyEmail: true });
    });
});

describe("parent links", () => {
    it("reads the links and answers or removes one", async () => {
        const server = fakeApi({
            "GET /parent-links": () => ({ data: [LINK] }),
            "POST /parent-links/:id/allow": () => ({ data: { ...LINK, status: "approved" } }),
            "POST /parent-links/:id/decline": () => ({ data: { ...LINK, status: "rejected" } }),
            "DELETE /parent-links/:id": () => ({ status: 204 }),
        });

        await expect(fetchParentLinks()).resolves.toEqual([LINK]);
        await expect(allowParentLink(9)).resolves.toMatchObject({ status: "approved" });
        await expect(declineParentLink(9)).resolves.toMatchObject({ status: "rejected" });
        await removeParentLink(9);

        expect(server.callsTo("POST", "/parent-links/9/allow")).toHaveLength(1);
        expect(server.callsTo("POST", "/parent-links/9/decline")).toHaveLength(1);
        expect(server.callsTo("DELETE", "/parent-links/9")).toHaveLength(1);
    });
});
