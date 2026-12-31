// The app shows the Privacy Notice in the spec's words (F31, T-JM-128): people
// agree to what is written there, so nothing may differ.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NOTICE, NOTICE_VERSION } from "./notice";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const onOneLine = (text) => text.replace(/\s+/g, " ").trim();

function toMarkdown({ title, updated, sections }) {
    const parts = sections.map(({ heading, text, list }) =>
        [`**${heading}**`, text, ...(list ?? []).map((item) => `- ${item}`)]
            .filter(Boolean)
            .join(" "),
    );
    return [`# ${title}`, updated, ...parts].join(" ");
}

describe("the Privacy Notice", () => {
    it("has the spec's words, every one of them", () => {
        expect(toMarkdown(NOTICE)).toBe(onOneLine(read("../../../../../spec/privacy-notice.md")));
    });

    it("is the version the API records", () => {
        expect(read("../../../../../backend/app/Support/PrivacyConsent.php")).toContain(
            `VERSION = '${NOTICE_VERSION}'`,
        );
        expect(NOTICE.updated).toContain(`Version ${NOTICE_VERSION},`);
    });
});
