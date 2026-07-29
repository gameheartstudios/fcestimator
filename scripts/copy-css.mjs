// Copies the plain CSS stylesheet into dist/ after tsup builds the JS/types.
// Kept as a tiny, dependency-free, cross-platform script rather than a shell
// `cp` so `npm run build` works identically on macOS/Linux/Windows CI.
import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

mkdirSync(join(root, "dist"), { recursive: true });
copyFileSync(join(root, "src/styles/estimator.css"), join(root, "dist/styles.css"));

console.log("Copied src/styles/estimator.css -> dist/styles.css");
