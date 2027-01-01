// Rebuild with node scripts/stock.mjs. Google Noto Emoji, Apache 2.0, see public/credits/noto.txt.
import { readFileSync, writeFileSync } from "node:fs";
const { icons } = JSON.parse(
  readFileSync("node_modules/@iconify-json/noto/icons.json", "utf8"),
);
const items = {};
for (const line of readFileSync("scripts/stock.txt", "utf8")
  .trim()
  .split(/\r?\n/)) {
  const [pack, keys] = line.split(":");
  for (const key of keys.split(" ")) {
    const svg = icons[key].body;
    if (
      items[key] ||
      /<(?:script|foreignObject|style|image)|\bon\w+\s*=|href="(?!#)|url\((?!#)/i.test(
        svg,
      )
    )
      throw Error(key);
    items[key] = { pack, svg };
  }
}
writeFileSync("lib/stock.json", JSON.stringify(items) + "\n");
