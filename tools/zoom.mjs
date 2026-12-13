// Captures a magnified clip of one screen for close inspection.
//
//   node tools/zoom.mjs <scene> <x> <y> <w> <h> <out.png> [scale]

import { writeFileSync } from 'node:fs';
import { launch } from './cdp.mjs';

const [scene, x, y, w, h, out, scale = '3'] = process.argv.slice(2);
const page = await launch(`http://localhost:8081/?shot=${scene}&seed=7`, { width: 1280, height: 720 });
try {
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await page.wait(1200);
  const { data } = await page.send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: +x, y: +y, width: +w, height: +h, scale: +scale },
  });
  writeFileSync(out, Buffer.from(data, 'base64'));
  console.log(out);
} finally {
  page.close();
}
