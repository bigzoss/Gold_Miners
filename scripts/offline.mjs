// Pack local assets into a portable page for file:// use.
import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync('dist/' + path, 'utf8')
const html = read('index.html')
  .replace(
    /<script type="module"[^>]*src="([^"]+)"><\/script>/,
    (_, src) => '<script type="module">' + read(src).replaceAll('</script>', '<\\/script>') + '</script>',
  )
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)">/, (_, href) => '<style>' + read(href) + '</style>')
if (html.includes('="./assets/')) throw new Error('Unexpected external dependency')
writeFileSync('dist/逐光号.html', html)
