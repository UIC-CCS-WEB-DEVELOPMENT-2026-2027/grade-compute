// Makes a .zip, which is what an .xlsx file is, with the browser's own
// CompressionStream. zip.js opens one.
const FILE_START = 0x04034b50;
const DIRECTORY_ENTRY = 0x02014b50;
const END_OF_DIRECTORY = 0x06054b50;
const FILE_START_SIZE = 30;
const DIRECTORY_ENTRY_SIZE = 46;
const END_SIZE = 22;
const VERSION = 20;
const NAMES_ARE_UTF8 = 0x0800;
const DEFLATED = 8;
// The first day a zip can hold, as the files have no time of their own.
const FIRST_DAY = 0x21;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, start) => {
    let code = start;
    for (let bit = 0; bit < 8; bit += 1) code = code & 1 ? 0xedb88320 ^ (code >>> 1) : code >>> 1;
    return code;
});

function getCrc(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    return ~crc >>> 0;
}

async function deflate(bytes) {
    const stream = new CompressionStream("deflate-raw");
    const writer = stream.writable.getWriter();
    writer.write(bytes);
    writer.close();
    return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

// One of the zip's own records: fields is [[offset, bytes each, value], …].
function makeRecord(size, fields) {
    const view = new DataView(new ArrayBuffer(size));
    for (const [at, width, value] of fields) {
        if (width === 4) view.setUint32(at, value, true);
        else view.setUint16(at, value, true);
    }
    return new Uint8Array(view.buffer);
}

// What both of a file's records say about it, from byte "at" on.
const describe = (at, { crc, data, bytes, nameBytes }) => [
    [at, 2, VERSION],
    [at + 2, 2, NAMES_ARE_UTF8],
    [at + 4, 2, DEFLATED],
    [at + 8, 2, FIRST_DAY],
    [at + 10, 4, crc],
    [at + 14, 4, data.length],
    [at + 18, 4, bytes.length],
    [at + 22, 2, nameBytes.length],
];

// files: [["xl/workbook.xml", "<workbook/>"]]. Returns the zip's bytes.
export async function writeZip(files) {
    const encoder = new TextEncoder();
    const parts = [];
    const directory = [];
    let offset = 0;
    for (const [name, text] of files) {
        const bytes = encoder.encode(text);
        const nameBytes = encoder.encode(name);
        const data = await deflate(bytes);
        const file = { crc: getCrc(bytes), data, bytes, nameBytes };
        parts.push(
            makeRecord(FILE_START_SIZE, [[0, 4, FILE_START], ...describe(4, file)]),
            nameBytes,
            data,
        );
        directory.push(
            makeRecord(DIRECTORY_ENTRY_SIZE, [
                [0, 4, DIRECTORY_ENTRY],
                [4, 2, VERSION],
                ...describe(6, file),
                [42, 4, offset],
            ]),
            nameBytes,
        );
        offset += FILE_START_SIZE + nameBytes.length + data.length;
    }
    const end = makeRecord(END_SIZE, [
        [0, 4, END_OF_DIRECTORY],
        [8, 2, files.length],
        [10, 2, files.length],
        [12, 4, directory.reduce((total, { length }) => total + length, 0)],
        [16, 4, offset],
    ]);

    const all = [...parts, ...directory, end];
    const zip = new Uint8Array(all.reduce((total, { length }) => total + length, 0));
    let at = 0;
    for (const part of all) {
        zip.set(part, at);
        at += part.length;
    }
    return zip;
}
