import { readFile, mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const root = new URL('../store/android/', import.meta.url);
await mkdir(root, { recursive: true });
// Render the original vector source; do not alter product screenshots.
const icon = await readFile(new URL('../apps/mobile-expo/assets/icon.svg', import.meta.url));
await sharp(icon).resize(512, 512).removeAlpha().png().toFile(fileURLToPath(new URL('icon-512.png', root)));
const ios = JSON.parse(await readFile(new URL('../store/ios/zh-Hans.json', import.meta.url), 'utf8'));
await writeFile(new URL('full-description.txt', root), ios.description + '\n');
const listing = JSON.parse(await readFile(new URL('zh-CN.json', root), 'utf8'));
const manifest = [];
for (const file of listing.screenshots) {
  const metadata = await sharp(fileURLToPath(new URL(`../store/screenshots/android/zh-CN/${file}`, import.meta.url))).metadata();
  if (metadata.width !== 1080 || metadata.height !== 1920 || metadata.hasAlpha) throw Error(`Invalid Play screenshot: ${file}`);
  manifest.push({ file, width: metadata.width, height: metadata.height, hasAlpha: metadata.hasAlpha });
}
await writeFile(new URL('assets.json', root), JSON.stringify({
  source: listing.screenCaptureSource,
  screenshots: manifest,
  icon: { file: 'icon-512.png', width: 512, height: 512 },
}, null, 2) + '\n');
console.log('Prepared Play icon, description and four verified product screenshots.');
