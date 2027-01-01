// Serves the build with the tests' own API behind it (playwright.config.js).
import { preview } from "vite";
import { API_PORT, APP_PORT } from "./ownApi.js";

const api = `http://127.0.0.1:${API_PORT}`;
await preview({
    preview: { port: APP_PORT, strictPort: true, proxy: { "/api": api, "/sanctum": api } },
});
