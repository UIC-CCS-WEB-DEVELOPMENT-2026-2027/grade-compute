// @vitest-environment jsdom
// The Axios instance (spec/api.md §6): the CSRF cookie before the first write,
// one retry for reads, none for writes, the session-expired handler and the
// timeouts for a host that may be waking up.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";

let apiModule;

// Each test gets a fresh module, so no answer or cookie carries over.
beforeEach(async () => {
    vi.resetModules();
    apiModule = await import("@/services/api");
});

function serve(routes) {
    return fakeApi(routes, { instance: apiModule.api });
}

describe("the instance", () => {
    it("sends cookies and the XSRF header to /api", () => {
        const { defaults } = apiModule.api;
        expect(defaults.baseURL).toBe("/api");
        expect(defaults.withCredentials).toBe(true);
        expect(defaults.withXSRFToken).toBe(true);
    });
});

describe("the CSRF cookie", () => {
    it("is fetched once, before the first write", async () => {
        const server = serve({
            "GET /user": () => ({ data: {} }),
            "POST /login": () => ({ data: {} }),
            "POST /logout": () => ({ status: 204 }),
        });
        await apiModule.api.get("/user");
        await apiModule.api.post("/login", {});
        await apiModule.api.post("/logout");

        expect(server.calls.map((call) => `${call.method} ${call.url}`)).toEqual([
            "GET /user",
            "GET /sanctum/csrf-cookie",
            "POST /login",
            "POST /logout",
        ]);
        expect(server.calls[1].config.baseURL).toBe("");
    });

    it("is fetched again after a 419", async () => {
        let expired = true;
        const server = serve({
            "PATCH /profile": () =>
                expired ? { status: 419, data: { message: "CSRF token mismatch." } } : { data: {} },
        });
        await expect(apiModule.api.patch("/profile", {})).rejects.toThrow();
        expired = false;
        await apiModule.api.patch("/profile", {});

        expect(server.callsTo("GET", "/sanctum/csrf-cookie")).toHaveLength(2);
    });
});

describe("retries", () => {
    it("retries a read once after a network error", async () => {
        let attempts = 0;
        const server = serve({
            "GET /enrolments": () => (++attempts === 1 ? NETWORK_ERROR : { data: [] }),
        });
        const response = await apiModule.api.get("/enrolments");
        expect(response.data).toEqual({ data: [] });
        expect(server.callsTo("GET", "/enrolments")).toHaveLength(2);
    });

    it.each([502, 503, 504])("retries a read once after a %i", async (status) => {
        const server = serve({ "GET /rules": () => ({ status, data: { message: "Down" } }) });
        await expect(apiModule.api.get("/rules")).rejects.toMatchObject({
            response: { status },
        });
        expect(server.callsTo("GET", "/rules")).toHaveLength(2);
    });

    it("doesn't retry a read after a 500 or a 404", async () => {
        const server = serve({ "GET /rules": () => ({ status: 500, data: {} }) });
        await expect(apiModule.api.get("/rules")).rejects.toThrow();
        await expect(apiModule.api.get("/rules/9")).rejects.toThrow();
        expect(server.calls.filter((call) => call.method === "GET")).toHaveLength(2);
    });

    it("never retries a write", async () => {
        const server = serve({ "POST /enrolments": () => NETWORK_ERROR });
        await expect(apiModule.api.post("/enrolments", {})).rejects.toMatchObject({
            code: "ERR_NETWORK",
        });
        expect(server.callsTo("POST", "/enrolments")).toHaveLength(1);
    });
});

describe("an expired session", () => {
    it("calls the handler on a 401 or a 419", async () => {
        serve({
            "GET /enrolments": () => ({ status: 401, data: { message: "Unauthenticated." } }),
            "POST /rules": () => ({ status: 419, data: { message: "CSRF token mismatch." } }),
        });
        const handler = vi.fn();
        apiModule.onSessionExpired(handler);

        await expect(apiModule.api.get("/enrolments")).rejects.toThrow();
        await expect(apiModule.api.post("/rules", {})).rejects.toThrow();
        expect(handler).toHaveBeenCalledTimes(2);
    });

    it("skips the handler for a request sent with skipSessionRedirect", async () => {
        serve({ "GET /user": () => ({ status: 401, data: { message: "Unauthenticated." } }) });
        const handler = vi.fn();
        apiModule.onSessionExpired(handler);

        await expect(apiModule.api.get("/user", { skipSessionRedirect: true })).rejects.toThrow();
        expect(handler).not.toHaveBeenCalled();
    });

    it("stops calling a handler once it's removed", async () => {
        serve({ "GET /user": () => ({ status: 401, data: {} }) });
        const handler = vi.fn();
        const remove = apiModule.onSessionExpired(handler);
        remove();

        await expect(apiModule.api.get("/user")).rejects.toThrow();
        expect(handler).not.toHaveBeenCalled();
    });

    it("doesn't call it for other errors", async () => {
        serve({ "GET /rules/1": () => ({ status: 403, data: { message: "No." } }) });
        const handler = vi.fn();
        apiModule.onSessionExpired(handler);

        await expect(apiModule.api.get("/rules/1")).rejects.toThrow();
        expect(handler).not.toHaveBeenCalled();
    });
});

describe("timeouts", () => {
    it("waits 90 seconds until the host has answered, then 20", async () => {
        const server = serve({ "GET /up": () => ({ data: {} }) });
        await apiModule.api.get("/up");
        await apiModule.api.get("/up");

        expect(server.calls.map((call) => call.config.timeout)).toEqual([90_000, 20_000]);
    });

    it("counts an error answer as the host being awake", async () => {
        const server = serve({ "GET /rules/1": () => ({ status: 404, data: {} }) });
        await expect(apiModule.api.get("/rules/1")).rejects.toThrow();
        await expect(apiModule.api.get("/rules/1")).rejects.toThrow();

        expect(server.calls.map((call) => call.config.timeout)).toEqual([90_000, 20_000]);
    });
});

describe("wakeHost", () => {
    it("asks for the CSRF cookie, which reaches the API through every proxy", async () => {
        const server = serve();
        apiModule.wakeHost();
        await vi.waitFor(() =>
            expect(server.callsTo("GET", "/sanctum/csrf-cookie")).toHaveLength(1),
        );
    });

    it("says nothing when the host doesn't answer", async () => {
        const server = serve({ "GET /sanctum/csrf-cookie": () => NETWORK_ERROR });
        apiModule.wakeHost();
        await vi.waitFor(() => expect(server.calls.length).toBeGreaterThan(0));
    });
});

describe("notifyDataChanged", () => {
    it("sends the data-changed event", () => {
        const listener = vi.fn();
        window.addEventListener(apiModule.DATA_CHANGED_EVENT, listener);
        apiModule.notifyDataChanged();
        window.removeEventListener(apiModule.DATA_CHANGED_EVENT, listener);

        expect(listener).toHaveBeenCalledTimes(1);
    });
});

describe("a reload while a write is on its way", () => {
    const KEY = "compugrade-api-writing";
    beforeEach(() => sessionStorage.removeItem(KEY));

    it("is noted while the write still waits for the CSRF cookie", async () => {
        let during;
        serve({
            "GET /sanctum/csrf-cookie": () => {
                during = sessionStorage.getItem(KEY);
                return { status: 204 };
            },
            "PATCH /profile": () => ({ data: {} }),
        });
        await apiModule.api.patch("/profile", {});
        expect(during).toBe("1");
        expect(sessionStorage.getItem(KEY)).toBeNull();
    });

    it("isn't noted any more once the CSRF cookie couldn't be read", async () => {
        const server = serve({ "GET /sanctum/csrf-cookie": () => NETWORK_ERROR });
        await expect(apiModule.api.patch("/profile", {})).rejects.toThrow();
        expect(server.callsTo("PATCH", "/profile")).toHaveLength(0);
        expect(sessionStorage.getItem(KEY)).toBeNull();
    });

    it("is noted from the write's start to its answer, whatever it is", async () => {
        const seen = [];
        const during = (answer) => () => {
            seen.push(sessionStorage.getItem(KEY));
            return answer;
        };
        serve({
            "GET /user": during({ data: {} }),
            "PATCH /profile": during({ data: {} }),
            "DELETE /user": during({ status: 422, data: { message: "No" } }),
            "POST /logout": during(NETWORK_ERROR),
        });
        await apiModule.api.get("/user");
        for (const [method, path] of [
            ["patch", "/profile"],
            ["delete", "/user"],
            ["post", "/logout"],
        ]) {
            await apiModule.api[method](path).catch(() => {});
            expect(sessionStorage.getItem(KEY)).toBeNull();
        }
        expect(seen).toEqual([null, "1", "1", "1"]);
    });

    it("has the screens read again a moment after the reload, once", async () => {
        sessionStorage.setItem(KEY, "1");
        vi.useFakeTimers();
        const heard = vi.fn();
        window.addEventListener("compugrade-data-changed", heard);
        vi.resetModules();
        await import("@/services/api");
        expect(heard).not.toHaveBeenCalled();
        vi.advanceTimersByTime(3000);
        expect(heard).toHaveBeenCalledTimes(1);
        expect(sessionStorage.getItem(KEY)).toBeNull();
        window.removeEventListener("compugrade-data-changed", heard);
    });
});
