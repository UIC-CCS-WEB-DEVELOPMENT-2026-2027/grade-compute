// Consent to the Privacy Notice (spec/api.md §5.1, F31, T-JM-128).
import { api } from "@/services/api";
import { replaceUser } from "@/services/auth";

// POST /api/user/consent: the signed-in person agrees, or a student under 18 has a
// parent or guardian asked (lib/consent's toConsentFields). The account then opens,
// or waits.
export async function saveConsent(fields) {
    const response = await api.post("/user/consent", fields);
    replaceUser(response.data.data);
}

// A parent's or guardian's link works without an account, so what it's refused for
// says nothing about who is signed in on this browser.
const WITHOUT_ACCOUNT = { skipSessionRedirect: true };

// POST /api/consent/check: { student, agreedAt }, agreedAt null until they agree.
export async function checkConsentLink(token) {
    const response = await api.post("/consent/check", { token }, WITHOUT_ACCOUNT);
    return response.data.data;
}

// POST /api/consent/agree
export async function agreeAsParent({ token, name, relationship, accepted }) {
    await api.post("/consent/agree", { token, name, relationship, accepted }, WITHOUT_ACCOUNT);
}

// POST /api/consent/refuse: also takes an agreement back.
export async function refuseAsParent(token) {
    await api.post("/consent/refuse", { token }, WITHOUT_ACCOUNT);
}
