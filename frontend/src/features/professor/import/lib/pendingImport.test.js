// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
    forgetImport,
    getHeldImport,
    holdImport,
} from "@/features/professor/import/lib/pendingImport";
import { signIn, signOut } from "@/services/auth";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser";

setupBrowserTests();

const PENDING = { path: "/professor/classes/4?tab=scores", name: "record.xlsx" };
const signInAs = async (id) => {
    fakeApi({
        "POST /login": () => ({ data: { id, role: "professor" } }),
        "POST /logout": () => ({ data: null }),
    });
    await signIn({ email: "maria@compugrade.edu", password: "password123" });
};

describe("the import that waits for a rule", () => {
    beforeEach(() => forgetImport());

    it("is found by its id only, until it is forgotten or another one is kept", () => {
        const id = holdImport(PENDING);
        expect(getHeldImport(id)).toMatchObject(PENDING);
        expect(getHeldImport(id)).toMatchObject(PENDING);
        expect(getHeldImport("another")).toBeNull();
        expect(getHeldImport(undefined)).toBeNull();
        const next = holdImport(PENDING);
        expect(getHeldImport(id)).toBeNull();
        forgetImport();
        expect(getHeldImport(next)).toBeNull();
        expect(getHeldImport(undefined)).toBeNull();
    });

    it("is gone once the professor signs out", async () => {
        await signInAs(2);
        const id = holdImport(PENDING);
        await signOut();
        expect(getHeldImport(id)).toBeNull();
    });

    it("is never shown to another account", async () => {
        await signInAs(2);
        const id = holdImport(PENDING);
        await signInAs(2);
        expect(getHeldImport(id)).not.toBeNull();
        await signInAs(3);
        expect(getHeldImport(id)).toBeNull();
    });
});
