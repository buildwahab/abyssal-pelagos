import { parseArgs } from 'node:util'
import { hostEntry } from './host.mjs'
const { values } = parseArgs({ options: { host: { type: 'string' }, port: { type: 'string' } } })
const { url } = await hostEntry(
  values.host || process.env.HOST || '127.0.0.1',
  Number(values.port || process.env.PORT || 3000)
)
console.log('ABYSSAL  ' + url)
