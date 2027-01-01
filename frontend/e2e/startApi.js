// Makes the tests' database with the seed data, then starts the API on it
// (playwright.config.js).
import { execFileSync, spawn } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { API_ENV, API_PORT, BACKEND, DATABASE } from "./ownApi.js";

const options = { cwd: BACKEND, env: { ...process.env, ...API_ENV } };
const artisan = (...args) =>
    execFileSync("php", ["artisan", ...args], {
        ...options,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "inherit"],
    });

rmSync(DATABASE, { force: true });
writeFileSync(DATABASE, "");

// migrate:fresh empties the database it is given, so be sure which one that is.
const answer = artisan(
    "tinker",
    "--execute",
    "echo json_encode([DB::connection()->getDriverName(), DB::connection()->getDatabaseName()]);",
);
const [driver, name] = JSON.parse(answer.trim().split(/\r?\n/).at(-1));
if (driver !== "sqlite" || name !== DATABASE) {
    throw new Error(
        `Nothing was run: the API uses ${driver} ${name}, not the tests' own database.`,
    );
}
artisan("migrate:fresh", "--seed", "--force");

// --no-reload: without it, artisan serve hides these settings from the server it starts.
const api = spawn("php", ["artisan", "serve", "--no-reload", `--port=${API_PORT}`], {
    ...options,
    stdio: "inherit",
});
api.on("exit", (code) => process.exit(code ?? 1));
