// The class record as an .xlsx file. DownloadDialog loads this, and the code that
// writes files, only when a file is asked for.
import {
    buildRecordWorkbook,
    getFileName,
} from "@/features/professor/export/lib/buildRecordWorkbook";
import { writeWorkbook } from "@/lib/spreadsheet/writeWorkbook";

// saved and options: buildRecordWorkbook's. Returns { name, bytes }.
export async function makeRecordFile(saved, options) {
    const savedAt = `${new Date().toISOString().slice(0, 19)}Z`;
    return {
        name: getFileName(saved.schoolClass),
        bytes: await writeWorkbook(buildRecordWorkbook(saved, options), { savedAt }),
    };
}
