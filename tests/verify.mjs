// Verify the generated entry in a clean browser first, then run the clocked
// desktop, touch and controller-only tests against the same artifact.
import { hostEntry } from '../tools/host.mjs'
const { url, server } = await hostEntry()
process.env.ABYSS_URL = url
try {
  for (const file of [
    'entry',
    'play',
    'touch',
    'graphics',
    'restore',
    'compatibility',
    'route',
    'variants',
    'shot-sim',
  ]) {
    console.log('\nChecking ' + file + '…')
    await import('./' + file + '.mjs')
  }
  console.log('\nAll checks passed.')
} finally {
  server.close()
}
