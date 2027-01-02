// Zip files for tests, made with Node's own zlib.
import { Buffer } from "node:buffer";
import { crc32, deflateRawSync } from "node:zlib";

const toBytes = (content) =>
    typeof content === "string" ? new TextEncoder().encode(content) : content;

// files: { "xl/workbook.xml": "<workbook/>" }. Returns the zip's bytes.
export function makeZip(files) {
    const parts = [];
    const directory = [];
    let offset = 0;
    for (const [name, content] of Object.entries(files)) {
        const bytes = toBytes(content);
        const data = deflateRawSync(bytes);
        const nameBytes = Buffer.from(name);
        const sizes = Buffer.alloc(12);
        sizes.writeUInt32LE(crc32(bytes), 0);
        sizes.writeUInt32LE(data.length, 4);
        sizes.writeUInt32LE(bytes.length, 8);
        // Version 2.0, no flags, deflated, no time.
        const common = Buffer.from([20, 0, 0, 0, 8, 0, 0, 0, 0x21, 0]);
        const lengths = Buffer.alloc(4);
        lengths.writeUInt16LE(nameBytes.length, 0);
        const local = Buffer.concat([
            Buffer.from("PK\x03\x04", "latin1"),
            common,
            sizes,
            lengths,
            nameBytes,
        ]);
        const rest = Buffer.alloc(16);
        rest.writeUInt32LE(offset, 12);
        directory.push(
            Buffer.concat([
                Buffer.from("PK\x01\x02\x14\x00", "latin1"),
                common,
                sizes,
                lengths.subarray(0, 2),
                rest,
                nameBytes,
            ]),
        );
        parts.push(local, data);
        offset += local.length + data.length;
    }
    const entries = Buffer.concat(directory);
    const end = Buffer.alloc(22);
    end.write("PK\x05\x06", 0, "latin1");
    end.writeUInt16LE(directory.length, 8);
    end.writeUInt16LE(directory.length, 10);
    end.writeUInt32LE(entries.length, 12);
    end.writeUInt32LE(offset, 16);
    return new Uint8Array(Buffer.concat([...parts, entries, end]));
}

// A small .xlsx with one sheet whose XML is given, for a file no spreadsheet
// program would save.
export function makeXlsx(sheetXml, more = {}) {
    return makeZip({
        "xl/workbook.xml":
            '<workbook xmlns:r="r"><sheets><sheet name="Sheet1" r:id="rId1"/></sheets></workbook>',
        "xl/_rels/workbook.xml.rels":
            '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
        "xl/worksheets/sheet1.xml": sheetXml,
        ...more,
    });
}
