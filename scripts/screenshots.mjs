// Regenerates docs/screenshots (README) from the synthetic test menu. A separate
// command so normal test runs and CI skip the screenshot spec.
import { spawnSync } from 'node:child_process'

const result = spawnSync(
  'npx',
  ['playwright', 'test', 'e2e/screenshots.spec.js', '--project=chrome', '--workers=1'],
  {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, SCREENSHOTS: '1' },
  },
)
process.exit(result.status ?? 1)
