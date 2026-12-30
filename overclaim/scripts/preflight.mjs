// Lists what still stands between this site and its first sale.
// `--open` also lets search engines index it, once every required item passes.
import { readFile, writeFile } from 'node:fs/promises';
import { config as c } from '../assets/config.js';

const root = new URL('../', import.meta.url);
const pages = ['index.html', 'method.html', 'privacy.html', 'terms.html'];
const NOINDEX = '<meta name="robots" content="noindex">\n';
const https = (u) => /^https:\/\//.test(u);
const secret = /sk_(live|test)_|rk_(live|test)_|sb_secret_/;
const legacyServiceKey = (k) => {
  try { return JSON.parse(Buffer.from(k.split('.')[1], 'base64url').toString()).role === 'service_role'; } catch { return false; }
};

const required = [
  ['Legal name', Boolean(c.legalName)],
  ['Postal address', Boolean(c.address)],
  ['Contact email', /^\S+@\S+\.\S+$/.test(c.email)],
  ['VAT note beside the price', Boolean(c.vatNote)],
  ['Checkout link is https, if set', !c.checkoutUrl || https(c.checkoutUrl)],
  ['Supabase URL and key are both set, or both empty', Boolean(c.supabase.url) === Boolean(c.supabase.publishableKey)],
  ['No secret keys in the config', !secret.test(JSON.stringify(c)) && !legacyServiceKey(c.supabase.publishableKey)],
];
const optional = [
  ['Founder name and bio (strongest trust signal)', Boolean(c.founder.name && c.founder.bio)],
  ['Online payment', Boolean(c.checkoutUrl)],
  ['Lead capture', Boolean(c.supabase.url)],
  ['Analytics', c.analytics],
];

const show = (title, list, fail) => { console.log(title); list.forEach(([n, ok]) => console.log(`  ${ok ? 'done' : fail}  ${n}`)); };
show('Required', required, 'TODO');
show('Optional', optional, 'none');

const ready = required.every(([, ok]) => ok);
if (ready && process.argv.includes('--open')) {
  for (const p of pages) {
    const url = new URL(p, root);
    await writeFile(url, (await readFile(url, 'utf8')).replace(NOINDEX, ''));
  }
  console.log('\nSearch engines can now index the site.');
} else console.log(ready ? '\nReady. Run with --open to allow search engines.' : '\nNot ready to take orders yet.');
process.exitCode = ready ? 0 : 1;
