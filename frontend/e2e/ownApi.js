// Where the end-to-end tests keep their data (T-JM-98): a SQLite file of their own,
// made again before each run, and an API on a port of its own. Nothing here touches
// the developer's database or an API that is already running.
import { fileURLToPath } from "node:url";

export const BACKEND = fileURLToPath(new URL("../../backend", import.meta.url));
// Git ignores it (backend/database/.gitignore).
export const DATABASE = fileURLToPath(
    new URL("../../backend/database/e2e.sqlite", import.meta.url),
);
export const API_PORT = 8099;
export const APP_PORT = 5199;

// These win over backend/.env, for the API and for every artisan command a test runs
// (playwright.config.js puts them in the environment).
export const API_ENV = {
    DB_CONNECTION: "sqlite",
    DB_DATABASE: DATABASE,
    DB_URL: "",
    SANCTUM_STATEFUL_DOMAINS: `localhost:${APP_PORT}`,
    // A file that doesn't exist: settings kept by `php artisan config:cache` would
    // otherwise be used instead, with the developer's database.
    APP_CONFIG_CACHE: "bootstrap/cache/e2e-config.php",
};
