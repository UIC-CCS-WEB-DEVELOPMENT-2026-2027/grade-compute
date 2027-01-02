// Opens a .zip, which is what an .xlsx file is, with the browser's own
// DecompressionStream. The file is untrusted: what it unpacks to is counted as
// it comes out, so a small file can't swell and fill the memory.
import { FileProblem } from "./fileProblem.js";

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const END_SIZE = 22;
// The end record may be followed by a comment of up to 65,535 bytes.
const MAX_COMMENT = 0xffff;
const MAX_FILES = 2000;
const STORED = 0;
const DEFLATED = 8;

function findDirectoryEnd(view) {
    const last = view.byteLength - END_SIZE;
    for (let at = last; at >= Math.max(0, last - MAX_COMMENT); at -= 1) {
        if (view.getUint32(at, true) === END_OF_DIRECTORY) return at;
    }
    throw new FileProblem("damaged");
}

async function inflate(data, count) {
    const stream = new DecompressionStream("deflate-raw");
    const writer = stream.writable.getWriter();
    // A broken or cancelled stream fails these too; reading reports it below.
    writer.write(data).catch(() => {});
    writer.close().catch(() => {});

    const reader = stream.readable.getReader();
    const parts = [];
    let length = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        try {
            count(value.length);
        } catch (problem) {
            reader.cancel().catch(() => {});
            throw problem;
        }
        length += value.length;
        parts.push(value);
    }

    const whole = new Uint8Array(length);
    let at = 0;
    for (const part of parts) {
        whole.set(part, at);
        at += part.length;
    }
    return whole;
}

// The files in a zip: { has(name), read(name) }. read gives a file's bytes, and
// throws a FileProblem when it is broken or when everything read so far is over
// maxBytes.
export function openZip(bytes, maxBytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.byteLength < END_SIZE) throw new FileProblem("damaged");

    const entries = new Map();
    try {
        const end = findDirectoryEnd(view);
        const count = view.getUint16(end + 10, true);
        if (count > MAX_FILES) throw new FileProblem("big");
        let at = view.getUint32(end + 16, true);
        for (let index = 0; index < count; index += 1) {
            if (view.getUint32(at, true) !== DIRECTORY_ENTRY) throw new FileProblem("damaged");
            const nameLength = view.getUint16(at + 28, true);
            const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
            entries.set(name, {
                method: view.getUint16(at + 10, true),
                size: view.getUint32(at + 20, true),
                header: view.getUint32(at + 42, true),
            });
            at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
        }
    } catch (problem) {
        // A RangeError: the directory points outside the file.
        throw problem instanceof FileProblem ? problem : new FileProblem("damaged");
    }

    let unpacked = 0;
    function count(size) {
        unpacked += size;
        if (unpacked > maxBytes) throw new FileProblem("big");
    }

    async function read(name) {
        const entry = entries.get(name);
        try {
            const start =
                entry.header +
                30 +
                view.getUint16(entry.header + 26, true) +
                view.getUint16(entry.header + 28, true);
            const data = bytes.subarray(start, start + entry.size);
            if (data.length !== entry.size) throw new FileProblem("damaged");
            if (entry.method === DEFLATED) return await inflate(data, count);
            if (entry.method !== STORED) throw new FileProblem("damaged");
            count(data.length);
            return data;
        } catch (problem) {
            throw problem instanceof FileProblem ? problem : new FileProblem("damaged");
        }
    }

    return { has: (name) => entries.has(name), read };
}
