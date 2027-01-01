// Reads XML in one pass, without building the whole document in memory as
// DOMParser does. It knows tags, attributes and text: all an .xlsx file needs.
// A DOCTYPE is refused, because the names it defines can be made to swell
// without end.
import { FileProblem } from "./fileProblem.js";

const ENTITIES = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
// A word without a value is matched too, and passed over: trying again from each of
// its letters would take a very long one for ever.
const ATTRIBUTE = /([\w:.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;

function decode(text) {
    if (!text.includes("&")) return text;
    return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|\w{1,8});/gi, (match, name) => {
        if (name[0] !== "#") return ENTITIES[name] ?? match;
        const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
        return code <= 0x10ffff ? String.fromCodePoint(code) : match;
    });
}

// The ">" that ends a tag. One inside an attribute's quotes doesn't.
function findTagEnd(xml, from) {
    let quote = "";
    for (let at = from; at < xml.length; at += 1) {
        const character = xml[at];
        if (quote) {
            if (character === quote) quote = "";
        } else if (character === '"' || character === "'") quote = character;
        else if (character === ">") return at;
    }
    throw new FileProblem("damaged");
}

function findEnd(xml, text, from) {
    const at = xml.indexOf(text, from);
    if (at === -1) throw new FileProblem("damaged");
    return at;
}

function readAttributes(source) {
    const attributes = {};
    for (const match of source.matchAll(ATTRIBUTE)) {
        const value = match[2] ?? match[3];
        if (value !== undefined) attributes[match[1]] = decode(value);
    }
    return attributes;
}

// Calls open(name, attributes), close(name) and text(text) as it reads. Names
// come without their prefix ("x:row" is "row"). Each handler is optional.
export function scanXml(xml, { open, close, text }) {
    let at = 0;
    while (at < xml.length) {
        const start = xml.indexOf("<", at);
        if (start === -1) break;
        if (start > at) text?.(decode(xml.slice(at, start)));

        if (xml.startsWith("<!--", start)) {
            at = findEnd(xml, "-->", start + 4) + 3;
        } else if (xml.startsWith("<![CDATA[", start)) {
            const end = findEnd(xml, "]]>", start + 9);
            text?.(xml.slice(start + 9, end));
            at = end + 3;
        } else if (xml[start + 1] === "?") {
            at = findEnd(xml, "?>", start + 2) + 2;
        } else if (xml[start + 1] === "!") {
            throw new FileProblem("damaged");
        } else {
            const end = findTagEnd(xml, start + 1);
            const closes = xml[start + 1] === "/";
            const closesItself = xml[end - 1] === "/";
            const source = xml.slice(start + (closes ? 2 : 1), closesItself ? end - 1 : end);
            const nameEnd = source.search(/\s/);
            const fullName = nameEnd === -1 ? source : source.slice(0, nameEnd);
            const name = fullName.slice(fullName.indexOf(":") + 1);
            if (closes) close?.(name);
            else {
                open?.(name, nameEnd === -1 ? {} : readAttributes(source.slice(nameEnd)));
                if (closesItself) close?.(name);
            }
            at = end + 1;
        }
    }
}
