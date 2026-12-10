// Renders the PWA / home-screen icons from public/icons/icon.svg.
// Run after editing the SVG: node scripts/generate-pwa-icons.mjs
import sharp from "sharp";
import { readFile } from "node:fs/promises";

const svg = await readFile("public/icons/icon.svg");
const outputs = [
  ["public/icons/icon-192.png", 192],
  ["public/icons/icon-512.png", 512],
  ["public/apple-touch-icon.png", 180],
  ["public/favicon-192.png", 192],
];
for (const [file, size] of outputs) {
  await sharp(svg, { density: 300 }).resize(size, size).png().toFile(file);
  console.log("wrote", file);
}
