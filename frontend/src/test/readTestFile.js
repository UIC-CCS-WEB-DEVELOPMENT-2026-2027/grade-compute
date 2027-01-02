// The bytes of a file in src/test/files/, for tests that read a real one.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

export function readTestFile(name) {
    return new Uint8Array(readFileSync(join(process.cwd(), "src/test/files", name)));
}
