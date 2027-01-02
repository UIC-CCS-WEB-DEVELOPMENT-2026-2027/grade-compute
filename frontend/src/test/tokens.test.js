// The design tokens in index.css: the redesign's values
// (docs/archive/proposals/ui-redesign.md §3.1), and the contrast of every pair the
// screens draw together (WCAG AA: 4.5:1 for text, 3:1 for control outlines).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const tokens = {};
for (const [, name, value] of css.matchAll(/^\s+--([\w-]+):\s*([^;]+);/gm)) {
    // The first value is the default; the touch sizes come later.
    tokens[name] ??= value.trim();
}

// A token's colour as [red, green, blue, opacity], following var().
function readColor(name) {
    const value = tokens[name] ?? tokens[`color-${name}`];
    const reference = value?.match(/^var\(--([\w-]+)\)$/);
    if (reference) return readColor(reference[1]);
    const [, hex, alpha] = value?.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i) ?? [];
    if (!hex) throw new Error(`--${name} is not a colour: ${value}`);
    const channels = hex.match(/../g).map((part) => parseInt(part, 16));
    return [...channels, alpha ? parseInt(alpha, 16) / 255 : 1];
}

// Colours listed from the top down, laid over each other: "record-selected
// over muted". The lowest one is opaque.
function layColors(names) {
    return names
        .split(" over ")
        .map(readColor)
        .reduceRight((below, [red, green, blue, opacity]) =>
            [red, green, blue].map((channel, i) => channel * opacity + below[i] * (1 - opacity)),
        );
}

function getLuminance(channels) {
    const [red, green, blue] = channels.map((channel) => {
        const part = channel / 255;
        return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getContrast(text, surface) {
    const [darker, lighter] = [layColors(text), layColors(surface)]
        .map(getLuminance)
        .sort((a, b) => a - b);
    return (lighter + 0.05) / (darker + 0.05);
}

const pair = (texts, surfaces) =>
    texts.flatMap((text) => surfaces.map((surface) => [text, surface]));

const TEXT_PAIRS = [
    ...pair(
        ["foreground", "primary", "muted-foreground", "success", "destructive"],
        ["background", "card", "secondary"],
    ),
    ...pair(["foreground", "primary", "muted-foreground"], ["sidebar"]),
    ["primary", "sidebar-accent"],
    ["primary-foreground", "primary"],
    ["destructive", "warning-soft"],
    ["highlight-text", "highlight-soft"],
    ["warning-foreground", "warning"],
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`criteria-${n}-on`, `criteria-${n}`]),
    // The class record's sheet: its cells, headings and computed columns, each
    // also in a selected block, and the chosen cell's name and heading.
    ...pair(
        ["foreground", "record-muted-foreground"],
        ["card", "muted", "record-calm"].flatMap((name) => [name, `record-selected over ${name}`]),
    ),
    ...pair(["foreground"], ["border", "record-selected over border"]),
];

describe("design tokens", () => {
    it("uses the redesign's colours", () => {
        const expected = {
            foreground: "#202638",
            official: "#202638",
            "card-foreground": "#202638",
            "popover-foreground": "#202638",
            "warning-foreground": "#202638",
            "highlight-foreground": "#202638",
            "sidebar-foreground": "#202638",
            primary: "#3c64a1",
            "secondary-foreground": "#3c64a1",
            "accent-foreground": "#3c64a1",
            "sidebar-primary": "#3c64a1",
            "sidebar-accent-foreground": "#3c64a1",
            "color-criteria-1": "#3c64a1",
            background: "#f2f5f9",
            secondary: "#eaf0f9",
            accent: "#eaf0f9",
            border: "#dce3ed",
            sidebar: "#fff49a",
            highlight: "#fff49a",
            "sidebar-accent": "#fffbd1",
            destructive: "#a84d42",
            "color-criteria-3": "#5594e8",
            "color-criteria-3-on": "#202638",
            "record-calm": "#fafbfd",
            "record-selected": "#3c64a11a",
        };
        expect(Object.fromEntries(Object.keys(expected).map((key) => [key, tokens[key]]))).toEqual(
            expected,
        );
        expect(css).not.toMatch(/#(2c2c2c|406093)/i);
    });

    it("uses the redesign's corners and sidebar width", () => {
        expect(tokens.radius).toBe("0.625rem");
        expect(tokens["radius-xl"]).toBe("calc(var(--radius) + 6px)");
        expect(tokens["radius-2xl"]).toBe("calc(var(--radius) + 10px)");
        expect(tokens["radius-3xl"]).toBe("calc(var(--radius) + 18px)");
        expect(tokens["sidebar-width"]).toBe("16.5rem");
    });

    it.each(TEXT_PAIRS)("%s on %s is at least 4.5:1", (text, surface) => {
        expect(getContrast(text, surface)).toBeGreaterThanOrEqual(4.5);
    });

    it.each(["background", "card", "secondary"])("keeps control outlines at 3:1 on %s", (name) => {
        expect(getContrast("input", name)).toBeGreaterThanOrEqual(3);
    });
});
