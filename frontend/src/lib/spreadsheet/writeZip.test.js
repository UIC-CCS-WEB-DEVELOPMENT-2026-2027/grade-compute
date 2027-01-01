import { expect, test } from "vitest";
import { writeZip } from "./writeZip";

// Excel calls a file damaged when a checksum is wrong; our own reader doesn't look.
test("each file in a zip has its checksum, in both of its records", async () => {
    const zip = await writeZip([["a.txt", "123456789"]]);
    const view = new DataView(zip.buffer);
    const KNOWN = 0xcbf43926; // CRC-32 of "123456789", the one every description gives.
    const places = Array.from({ length: zip.length - 3 }, (_, at) => at).filter(
        (at) => view.getUint32(at, true) === KNOWN,
    );
    expect(places).toHaveLength(2);
    expect(places[0]).toBe(14);
});
