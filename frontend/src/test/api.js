// A fake Laravel API for tests. It answers the app's Axios instance from a
// table of routes, so no request leaves the test and no extra package is
// needed (it replaces the instance's adapter, the part that sends requests).
//
//   const server = fakeApi({
//       "GET /enrolments": () => ({ data: [enrolment] }),
//       "PUT /enrolments/:id/scores/:taskId": ({ params, body }) => ({ data: … }),
//       "DELETE /enrolments/:id": () => ({ status: 204 }),
//   });
//   server.calls  // [{ method, url, params, query, body }], in order
//
// A handler returns { status, data } or just the body (status 200), may
// return a promise that never settles (a request still on its way), or
// return NETWORK_ERROR (no answer). A route that isn't listed answers 404.
// Unless they're listed, the CSRF cookie answers, GET /user is the
// seed student signed in (TEST_STUDENT), GET /profile is their profile,
// the site has no professor code and can't send emails,
// POST /logout signs out, nobody has asked about a score, and there are no
// updates, no invitations and no former students.
import axios from "axios";
import { api } from "@/services/api";

export const NETWORK_ERROR = Symbol("network error");

// The seed student, as GET /api/user returns them (backend/database/seeders).
export const TEST_STUDENT = {
    id: 1,
    name: "Ysa Ang",
    email: "ysa@student.edu",
    emailConfirmed: true,
    role: "student",
    status: "active",
    mustChangePassword: false,
    consent: "given",
    isMinor: false,
    hasPhoto: false,
};

export const TEST_PROFILE = {
    name: "Ysa Ang",
    email: "ysa@student.edu",
    username: null,
    phone: null,
    studentNumber: null,
    program: null,
    yearLevel: null,
    programSection: "BSIT-2A",
    bio: null,
    hasPhoto: false,
    emailNotifications: true,
    systemNotifications: true,
    gradeNotifications: true,
};

const DEFAULT_ROUTES = {
    "GET /sanctum/csrf-cookie": () => ({ status: 204 }),
    "GET /user": () => ({ data: TEST_STUDENT }),
    "GET /profile": () => ({ data: TEST_PROFILE }),
    "GET /register/options": () => ({ data: { professorCode: false, emailCode: false } }),
    "POST /logout": () => ({ status: 204 }),
    "GET /invitations": () => ({ data: [] }),
    "GET /updates": () => ({ data: { updates: [], unseen: 0 } }),
    "GET /classes/:id/invitations": () => ({ data: [] }),
    "GET /classes/:id/former-students": () => ({ data: { students: [], deletedAccounts: [] } }),
    "GET /enrolments/:id/questions": () => ({ data: [] }),
    "GET /classes/:id/questions": () => ({ data: [] }),
};

function toPattern(path) {
    const names = [];
    const source = path.replace(/:(\w+)/g, (_, name) => {
        names.push(name);
        return "([^/]+)";
    });
    return { regex: new RegExp(`^${source}$`), names };
}

function parseBody(data) {
    if (typeof data !== "string") return data;
    try {
        return JSON.parse(data);
    } catch {
        return data;
    }
}

function answer(config, status, data) {
    const response = { status, statusText: String(status), data, headers: {}, config };
    if (status >= 200 && status < 300) return response;
    const code = status >= 500 ? "ERR_BAD_RESPONSE" : "ERR_BAD_REQUEST";
    throw new axios.AxiosError(
        `Request failed with status code ${status}`,
        code,
        config,
        null,
        response,
    );
}

export function fakeApi(routes = {}, { instance = api } = {}) {
    const table = Object.entries({ ...DEFAULT_ROUTES, ...routes }).map(([route, handler]) => {
        const [method, path] = route.split(" ");
        return { method, ...toPattern(path), handler };
    });
    const calls = [];

    instance.defaults.adapter = async (config) => {
        const method = config.method.toUpperCase();
        const url = config.url;
        const body = parseBody(config.data);
        const query = config.params ?? {};
        const route = table.find((item) => item.method === method && item.regex.test(url));
        const params = {};
        if (route) {
            const values = route.regex.exec(url).slice(1);
            route.names.forEach((name, index) => {
                params[name] = decodeURIComponent(values[index]);
            });
        }
        calls.push({ method, url, params, query, body, config });

        if (config.signal?.aborted) throw new axios.CanceledError(undefined, undefined, config);
        if (!route) return answer(config, 404, { message: "Not Found" });

        const result = await new Promise((resolve, reject) => {
            config.signal?.addEventListener?.("abort", () =>
                reject(new axios.CanceledError(undefined, undefined, config)),
            );
            Promise.resolve(route.handler({ params, query, body, config })).then(resolve, reject);
        });
        if (result === NETWORK_ERROR) {
            throw new axios.AxiosError("Network Error", "ERR_NETWORK", config);
        }
        const isAnswer = result && typeof result === "object" && "status" in result;
        return answer(config, isAnswer ? result.status : 200, isAnswer ? result.data : result);
    };

    return {
        calls,
        // The calls to one route, for example server.callsTo("PUT", "/rules/3").
        callsTo: (method, url) =>
            calls.filter((call) => call.method === method && call.url === url),
    };
}
