// Renders client/public/og-image.png, the 1200x630 link-preview image (plan task Q10).
// Run from the repo root: node scripts/og-image.mjs   (uses the installed Chrome)
import { chromium } from '@playwright/test'
const out = process.argv[2] ?? 'client/public/og-image.png'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.setContent(`<!doctype html><html><head><style>
  body{margin:0;width:1200px;height:630px;background:#efeee9;font-family:'Segoe UI',Arial,sans-serif;color:#201f23;display:flex}
  .card{margin:56px;flex:1;background:#fff;border-radius:40px;padding:72px 80px;display:flex;flex-direction:column;justify-content:space-between}
  .brand{font-size:30px;color:#4c6c5a;font-weight:600;display:flex;align-items:center;gap:14px}
  .dot{width:16px;height:16px;border-radius:50%;background:#4c6c5a}
  h1{font-size:76px;line-height:1.05;margin:0;letter-spacing:-1.5px;font-weight:700}
  p{font-size:32px;margin:0;color:#55545a}
</style></head><body><div class="card">
  <div class="brand"><span class="dot"></span>Campus Nutrition Planner</div>
  <h1>Campus dining menus,<br>food log and meal plans</h1>
  <p>Plan balanced meals around your class schedule.</p>
</div></body></html>`)
await page.screenshot({ path: out })
await browser.close()
