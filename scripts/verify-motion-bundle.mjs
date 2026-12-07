import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const bundleUrl = new URL("../assets/vendor/motion-15.0.1.js", import.meta.url);
const bundlePath = fileURLToPath(bundleUrl);
const expectedExports = ["animate", "inView", "scroll", "stagger"];

const source = await readFile(bundleUrl, "utf8");

// A successful data: URL import proves there are no bare or relative imports:
// Node cannot resolve either from a data: URL. The checks below make the
// requirement explicit, including import/export-from syntax that could sit in
// unreachable code.
if (/\bimport\s*(?:\(|["'{*]|[$_\p{ID_Start}])/u.test(source)) {
  throw new Error("Bundle contains an import (including a dynamic import).");
}
if (
  /\bexport\s*(?:\*|\{[^}]*\})\s*(?:as\s+[$\w]+\s*)?from\s*["']/.test(source)
) {
  throw new Error("Bundle contains an export-from statement.");
}

const moduleUrl =
  "data:text/javascript;base64," + Buffer.from(source, "utf8").toString("base64");
const loaded = await import(moduleUrl);
const actualExports = Object.keys(loaded).sort();

if (JSON.stringify(actualExports) !== JSON.stringify(expectedExports)) {
  throw new Error(
    `Unexpected exports. Expected ${expectedExports.join(", ")}; got ${actualExports.join(", ")}.`,
  );
}

const size = Buffer.byteLength(source);
const hash = createHash("sha256").update(source).digest("hex");
console.log(`Verified ${bundlePath}`);
console.log(`  size:   ${size} bytes`);
console.log(`  sha256: ${hash}`);
console.log(`  exports: ${actualExports.join(", ")}`);
