// Usage : node build.mjs "Le texte de l'indice final"
// Sans texte, reprend celui de secrets.json. Les QR codes ne changent jamais.
import fs from 'node:fs';
import { createHash, randomBytes, webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const qrcode = require('qrcode-generator');
const URL_SITE = 'https://psemsari.github.io/noel/';
const ici = f => new URL(f, import.meta.url);

let s = fs.existsSync(ici('secrets.json')) ? JSON.parse(fs.readFileSync(ici('secrets.json'), 'utf8'))
  : { tokens: [1, 2, 3].map(() => randomBytes(9).toString('base64url')), indice: '' };
if (process.argv[2]) s.indice = process.argv[2];
if (!s.indice) throw new Error('Texte de l’indice manquant');
fs.writeFileSync(ici('secrets.json'), JSON.stringify(s, null, 2));

const sha = t => createHash('sha256').update(t).digest();
const iv = randomBytes(12);
const cle = await webcrypto.subtle.importKey('raw', sha(s.tokens.join('|')), 'AES-GCM', false, ['encrypt']);
const texte = Buffer.from(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, Buffer.from(s.indice)));
const data = { ids: s.tokens.map(t => sha(t).toString('hex')), iv: iv.toString('base64'), texte: texte.toString('base64') };
const lib = fs.readFileSync(require.resolve('qrcode-generator'), 'utf8').replaceAll('</script', '<\\/script');
fs.writeFileSync(ici('index.html'), fs.readFileSync(ici('template.html'), 'utf8')
  .replace('/*QRLIB*/', () => lib).replace('/*DATA*/', () => JSON.stringify(data)));

const svg = u => { const q = qrcode(0, 'M'); q.addData(u); q.make(); return q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); };
fs.writeFileSync(ici('cartes.html'), `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>QR codes à imprimer</title>
<meta name="claude:search" content="Planche de trois QR codes à imprimer, découper et cacher pour une chasse de Noël. Trois cartes numérotées sur fond blanc.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{color-scheme:light}*{box-sizing:border-box}
body{margin:0;background:#fff;color:#4a0c16;font:18px/1.4 Georgia,serif;text-align:center}
main{max-width:420px;margin:auto;padding:16px}
section{border:2px dashed #8f1a2b;padding:14px;margin-bottom:18px;break-inside:avoid}
h2{font-size:24px;font-weight:400;margin:0}p{margin:0}
section svg{display:block;width:210px;height:210px;margin:auto}
@page{margin:8mm}
</style></head><body><main>
${s.tokens.map((t, i) => `<section><h2>Scannez-moi !</h2>${svg(URL_SITE + '#' + t)}<p>QR code ${i + 1} sur 3</p></section>`).join('\n')}
</main></body></html>`);
console.log('OK : index.html et cartes.html');
