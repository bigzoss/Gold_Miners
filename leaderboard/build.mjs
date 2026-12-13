// Standalone Worker bundle using the same physics as the GitHub Pages game.
import { stripTypeScriptTypes } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const game = stripTypeScriptTypes(readFileSync('src/game.ts', 'utf8'))
const worker = readFileSync('leaderboard/worker.mjs', 'utf8').replace(/^import .*game\.ts['"];?/m, '')
mkdirSync('dist/server', { recursive: true })
writeFileSync('dist/server/index.js', game + '\n' + worker)
