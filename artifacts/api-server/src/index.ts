import path from "path";
import { fileURLToPath } from "url";
import { config as loadEnv } from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.join(__dirname, "..", ".env") });

const { default: app } = await import("./app");

const rawPort = process.env["PORT"];
const fallbackPort = 8080;

let port = Number(rawPort);
if (!Number.isInteger(port) || port <= 0) {
  const fallbackRaw = process.env["API_PORT"] || process.env["API_SERVER_PORT"];
  const fallback = Number(fallbackRaw);
  if (Number.isInteger(fallback) && fallback > 0) {
    port = fallback;
    console.warn(`Invalid PORT "${rawPort}" provided. Falling back to ${port}.`);
  } else if (!rawPort) {
    port = fallbackPort;
    console.warn(`PORT not set. Falling back to default port ${port}.`);
  } else {
    port = fallbackPort;
    console.warn(`Invalid PORT "${rawPort}" provided. Falling back to ${port}.`);
  }
}

app.listen(port, "0.0.0.0", () => {
  console.log(`Server listening on 0.0.0.0:${port}`);
});
