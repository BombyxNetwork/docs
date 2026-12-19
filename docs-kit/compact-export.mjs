import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = 'out';
for (const name of readdirSync(out, { recursive: true })) {
  const path = join(out, name);
  if (!name.endsWith('.html') || statSync(path).size <= 300_000) continue;
  const html = readFileSync(path, 'utf8');
  const scripts = [...html.matchAll(/<script>(\(?self\.__next_f[^<]*)<\/script>/g)];
  const inline = scripts.map(match => match[0]).join('');
  if (!inline || !html.includes(inline)) throw new Error(`Unexpected Next script layout in ${name}`);
  const source = scripts.map(match => match[1]).join(';\n');
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
  const url = `/_next/static/chunks/page-${hash}.js`;
  writeFileSync(join(out, url), source);
  writeFileSync(path, html.replace(inline, `<script src="${url}"></script>`));
}
