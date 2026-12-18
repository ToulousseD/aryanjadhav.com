// Lists every remaining placeholder ("PH: " strings and <PH> blocks) with file and line.
// Run: npm run placeholders
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const roots = ['src/content'];
const files = [];
const walk = (d) =>
  readdirSync(d).forEach((f) => {
    const p = join(d, f);
    statSync(p).isDirectory() ? walk(p) : /\.(json|mdx?)$/.test(f) && files.push(p);
  });
roots.forEach(walk);

let count = 0;
for (const f of files) {
  readFileSync(f, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      const hits = [...line.matchAll(/PH: ([^"'<]*)|<PH>(.*?)<\/PH>/g)];
      for (const h of hits) {
        count++;
        console.log(`${f}:${i + 1}  ${(h[1] ?? h[2]).trim()}`);
      }
    });
}
console.log(`\n${count} placeholders left.`);
