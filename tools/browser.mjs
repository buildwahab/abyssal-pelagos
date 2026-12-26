import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
export async function browser() {
  const executablePath =
    process.env.CHROME_PATH ||
    [
      '/usr/bin/chromium',
      '/usr/bin/google-chrome',
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ].find(existsSync)
  return chromium.launch({
    executablePath,
    headless: true,
    args:
      process.env.HARDWARE === '1'
        ? []
        : [
            '--use-gl=angle',
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
            '--disable-dev-shm-usage',
          ],
  })
}
export function logErrors(p, errors = []) {
  p.on('pageerror', (err) => {
    errors.push(String(err))
    console.error(err)
  })
  p.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
    if (['warning', 'error'].includes(msg.type())) console.log(msg.text())
  })
  return errors
}
