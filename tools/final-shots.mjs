// Captures the entry's screenshots as JPEGs into screenshots/ through Chrome's DevTools protocol,
// at exactly 1280x720 so the long side is 1280 and the short side 720. The first by name is the
// cover, so the cover scene goes first.
//
//   node tools/final-shots.mjs [baseUrl]

import { launch } from './cdp.mjs';

const base = process.argv[2] ?? 'http://localhost:8081';
const scenes = [
  ['1-cover', 'cover'],
  ['2-tide-plan', 'planner'],
  ['3-market-fork', 'fork'],
  ['4-season-proof', 'proof'],
];

const page = await launch(`${base}/?shot=cover&seed=7`, { width: 1280, height: 720 });
try {
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  for (const [name, scene] of scenes) {
    await page.send('Page.navigate', { url: `${base}/?shot=${scene}&seed=7` });
    await page.wait(1500);
    await page.screenshot(`screenshots/${name}.jpg`, { format: 'jpeg', quality: 88 });
    console.log(`screenshots/${name}.jpg`);
  }
} finally {
  page.close();
}
