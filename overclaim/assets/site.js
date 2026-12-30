import { config } from './config.js';

export const isOpen = Boolean(config.email && config.legalName && config.address && config.vatNote);
const safeUrl = (u) => (/^https:\/\//.test(u) ? u : '');

document.querySelectorAll('[data-config]').forEach((el) => {
  const value = config[el.dataset.config];
  if (value) el.textContent = value;
  else if (el.dataset.config !== 'price') el.textContent = '[to be completed before launch]';
});

document.querySelectorAll('[data-vat-note]').forEach((el) => { el.textContent = config.vatNote; });

const mail = (subject) => `mailto:${config.email}?subject=${encodeURIComponent(subject)}`;

document.querySelectorAll('[data-order]').forEach((el) => {
  if (!isOpen) {
    const note = document.createElement('p');
    note.className = 'closed';
    note.textContent = 'Orders open soon.';
    el.replaceWith(note);
    return;
  }
  el.href = safeUrl(config.checkoutUrl) || mail('Order an Overclaim audit');
});

document.querySelectorAll('[data-ask]').forEach((el) => {
  if (isOpen) { el.href = mail('Question about the Overclaim audit'); el.hidden = false; }
});

const founder = document.querySelector('[data-founder]');
if (founder && config.founder.name && config.founder.bio) {
  founder.querySelector('h2').textContent = `${config.founder.name} checks every report`;
  founder.querySelector('p').textContent = config.founder.bio;
  founder.hidden = false;
}

document.querySelectorAll('[data-if]').forEach((el) => {
  const on = { analytics: config.analytics, leads: Boolean(config.supabase.url && config.supabase.publishableKey) };
  el.hidden = !on[el.dataset.if];
});

if (config.analytics) {
  const s = document.createElement('script');
  s.src = '/_vercel/insights/script.js';
  s.defer = true;
  document.head.append(s);
}
