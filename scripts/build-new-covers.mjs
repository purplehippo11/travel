import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// New listing covers only. Existing cover files and their provenance are kept.
// Albums supply the verified full-size source; no image is enlarged.
const additions = ["59787", "96876", "76874", "71093", "30209", "97078", "103325", "103129"];
const root = new URL("../", import.meta.url).pathname;
const records = {};

for (const id of additions) {
  const albumDirectory = path.join(root, "assets", "stays", "albums", id);
  const source = JSON.parse(fs.readFileSync(path.join(albumDirectory, "source.json"), "utf8"));
  const cover = source.images[0];
  if (!cover || cover.width <= 0 || cover.height <= 0) throw new Error(`${id}: missing verified cover`);

  for (const width of [640, 320]) {
    if (width <= cover.width) {
      execFileSync("cwebp", ["-quiet", "-q", "84", "-resize", String(width), "0",
        path.join(albumDirectory, cover.desktop), "-o", path.join(root, "assets", "stays", `${id}-${width}.webp`)]);
    } else {
      execFileSync("cwebp", ["-quiet", "-q", "84", path.join(albumDirectory, cover.desktop),
        "-o", path.join(root, "assets", "stays", `${id}-${width}.webp`)]);
    }
    const dimensions = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight",
      path.join(root, "assets", "stays", `${id}-${width}.webp`)], { encoding: "utf8" });
    const actualWidth = Number(dimensions.match(/pixelWidth: (\d+)/)?.[1]);
    const actualHeight = Number(dimensions.match(/pixelHeight: (\d+)/)?.[1]);
    if (!actualWidth || !actualHeight || actualWidth > width || actualWidth > cover.width) {
      throw new Error(`${id} ${width}: invalid derivative dimensions`);
    }
    fs.writeFileSync(path.join(root, "assets", "stays", `${id}-${width}.webp.json`), `${JSON.stringify({
      id,
      origin: "Public Worldpackers host listing",
      listing: `https://www.worldpackers.com/positions/${id}/details`,
      sourcePhoto: cover.source,
      sourceWidth: cover.sourceWidth || cover.width,
      sourceHeight: cover.sourceHeight || cover.height,
      derivativeWidth: actualWidth,
      derivativeHeight: actualHeight,
      alt: cover.alt,
      attribution: "Worldpackers / host listing; no reuse license stated.",
      checkedAt: source.checkedAt,
    }, null, 2)}\n`);
    if (width === 640) records[id] = { actualWidth, actualHeight, cover };
  }

  const desktop = records[id];
  records[id] = {
    src: `./assets/stays/${id}-640.webp`,
    srcSet: `./assets/stays/${id}-320.webp ${desktop.actualWidth < 640 ? Math.round(desktop.actualWidth / 2) : 320}w, ./assets/stays/${id}-640.webp ${desktop.actualWidth}w`,
    width: desktop.actualWidth,
    height: desktop.actualHeight,
    alt: desktop.cover.alt,
  };
}

console.log(JSON.stringify(records, null, 2));
console.error("Created 16 verified local cover derivatives and 16 provenance sidecars for 8 new stays.");
