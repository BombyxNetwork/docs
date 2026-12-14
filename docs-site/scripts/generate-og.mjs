import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('next/package.json'))('sharp');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fontfile = path.join(root, 'public/fonts/archivo.woff2');
const logo = readFileSync(path.join(root, 'public/brand/bombyx-logo.svg'), 'utf8').match(/<path[\s\S]*?\/>/)[0].replace('fill="#000000"', 'fill="#f3efe6"');
const config = {"section": "DOCUMENTATION", "lines": ["Build with", "Bombyx."], "subtitle": "Guides. APIs. Protocol specifications.", "domain": "docs.bombyx.network"};
const threads = Array.from({length:42}, (_,i) => {
  const d = (i-21)*2.2;
  return `<path d="M ${970+d} 108 C ${805+d*.3} ${123+d*.5} ${780+d*.4} ${389-d*.4} ${921+d*.4} 495 C ${1032-d*.4} ${555+d*.2} ${1125-d*.3} ${393+d*.4} ${1081-d*.3} 261 C ${1062-d*.3} 199 ${1043-d*.5} 169 ${1021-d*.5} 151" fill="none" stroke="url(#silk)" stroke-width=".8" opacity="${.18+Math.sin(i/41*Math.PI)*.42}"/>`;
}).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="silk" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f3efe6"/><stop offset=".65" stop-color="#d7ccb8"/><stop offset="1" stop-color="#423d35"/></linearGradient></defs><rect width="1200" height="630" fill="#0a0a0b"/>${threads}<svg x="62" y="49" width="40" height="40" viewBox="102 102 820 820">${logo}</svg><svg x="895" y="258" width="135" height="135" viewBox="102 102 820 820" opacity=".85">${logo}</svg><path d="M64 552H1136" stroke="#302d28"/></svg>`;
const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
async function text(value, size, color, left, top, weight='Light') {
  const input = await sharp({text:{text:`<span foreground="${color}">${escape(value)}</span>`,font:`Archivo ${weight} ${size}`,fontfile,rgba:true,dpi:72}}).png().toBuffer();
  return { input, left, top };
}
const overlays = await Promise.all([
  text('bombyx',28,'#f3efe6',116,53),
  text(config.section,14,'#a29e94',64,158,'Regular'),
  text(config.lines[0],78,'#f3efe6',60,224),
  text(config.lines[1],78,'#f3efe6',60,316),
  text(config.subtitle,24,'#a29e94',64,444,'Regular'),
  text(config.domain,17,'#a29e94',64,580,'Regular'),
]);
mkdirSync(path.join(root,'public'),{recursive:true});
await sharp(Buffer.from(svg)).composite(overlays).png().toFile(path.join(root,'public/og.png'));
console.log(`Generated ${config.domain} 1200×630 Open Graph card.`);
