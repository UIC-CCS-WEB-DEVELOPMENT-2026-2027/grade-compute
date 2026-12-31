// Consent to the Privacy Notice (spec/api.md §5.1, F31, T-JM-128).
import { api, sendWithNewToken } from "@/services/api";
import { replaceUser } from "@/services/auth";

// POST /api/user/consent: the signed-in person agrees, or a student under 18 has a
// parent or guardian asked (lib/consent's toConsentFields). The account then opens,
// or waits.
export async function saveConsent(fields) {
    const response = await api.post("/user/consent", fields);
    replaceUser(response.data.data);
}

// A parent's or guardian's link works without an account, so what it's refused for
// says nothing about who is signed in on this browser, and a page left open for hours
// still sends their answer.
function sendAsParent(action, fields) {
    return sendWithNewToken(() =>
        api.post(`/consent/${action}`, fields, { skipSessionRedirect: true }),
    );
}

// POST /api/consent/check: { student, agreedAt }, agreedAt null until they agree.
export async function checkConsentLink(token) {
    const response = await sendAsParent("check", { token });
    return response.data.data;
}

// POST /api/consent/agree
export async function agreeAsParent({ token, name, relationship, accepted }) {
    await sendAsParent("agree", { token, name, relationship, accepted });
}

// POST /api/consent/refuse: also takes an agreement back.
export async function refuseAsParent(token) {
    await sendAsParent("refuse", { token });
}
