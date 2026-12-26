import { writeFileSync } from 'node:fs'
import { buildCss } from './src/css.ts'

writeFileSync(new URL('./theme.css', import.meta.url), buildCss())
