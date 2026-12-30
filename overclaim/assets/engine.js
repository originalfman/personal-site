// The Overclaim maths. No DOM, no network. Every rule here is explained on method.html.

export const VAT_RATE = 0.2;
export const MAX_CHANNELS = 6;

const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function analyse(input) {
  const revenue = num(input.revenue);
  const orders = num(input.orders);
  const margin = clamp(num(input.marginPct) / 100, 0, 1);
  const newShare = clamp(num(input.newPct) / 100, 0, 1);
  const baseline = clamp(num(input.baselinePct) / 100, 0, 1);
  const vatDivisor = input.claimsIncludeVat ? 1 + VAT_RATE : 1;

  const channels = (input.channels || []).map((c) => ({
    name: (c.name || '').trim() || 'Unnamed channel',
    spend: num(c.spend),
    claimed: num(c.claimed) / vatDivisor,
  }));

  const spend = channels.reduce((s, c) => s + c.spend, 0);
  const claimed = channels.reduce((s, c) => s + c.claimed, 0);

  // Ads cannot have produced more than total sales minus what would have sold anyway.
  const ceiling = revenue * (1 - baseline);
  const impossible = Math.max(0, claimed - revenue);
  const overCeiling = Math.max(0, claimed - ceiling);
  const possibleShare = claimed > 0 ? Math.min(1, ceiling / claimed) : null;
  const breakEvenRoas = margin > 0 ? 1 / margin : null;

  const rows = channels.map((c) => {
    const roas = c.spend > 0 ? c.claimed / c.spend : null;
    // Share of this channel's claimed sales that must be genuinely extra for it to cover its cost.
    let needed = null;
    if (c.spend > 0 && margin > 0) needed = c.claimed > 0 ? c.spend / (c.claimed * margin) : Infinity;
    return { ...c, roas, needed, verdict: verdict(needed, possibleShare) };
  });

  const newCustomers = orders * newShare;
  const aov = orders > 0 ? revenue / orders : null;
  const costPerNew = newCustomers > 0 && spend > 0 ? spend / newCustomers : null;
  const firstOrderMargin = aov === null ? null : aov * margin;

  return {
    revenue, spend, claimed, ceiling, impossible, overCeiling, possibleShare, breakEvenRoas,
    claimRatio: revenue > 0 ? claimed / revenue : null,
    keptAfterAds: revenue * margin - spend,
    blendedReturn: spend > 0 ? revenue / spend : null,
    costPerNew, firstOrderMargin,
    channels: rows,
  };
}

export function verdict(needed, possibleShare) {
  if (needed === null || possibleShare === null) return 'incomplete';
  if (needed > 1) return 'loses';
  if (needed > possibleShare) return 'unproven';
  if (needed > possibleShare * 0.8) return 'close';
  return 'headroom';
}

export const VERDICTS = {
  loses: { label: 'Loses money on its own figures', detail: 'Even if every claimed sale is real, the margin does not cover the spend.' },
  unproven: { label: 'Needs proof', detail: 'It needs a bigger share of its claims to be real than your total sales allow on average.' },
  close: { label: 'Too close to call', detail: 'It covers its cost only if it is about as honest as the average channel here.' },
  headroom: { label: 'Has headroom', detail: 'It covers its cost even if a good part of its claim is wrong.' },
  incomplete: { label: 'Add spend and claimed sales', detail: '' },
};

// Shareable state lives after the # so it never reaches a server.
const FIELDS = ['revenue', 'orders', 'marginPct', 'newPct', 'baselinePct'];

export function encodeState(input) {
  const p = new URLSearchParams();
  FIELDS.forEach((f) => p.set(f, String(input[f] ?? '')));
  p.set('vat', input.claimsIncludeVat ? '1' : '0');
  input.channels.forEach((c) => p.append('ch', JSON.stringify([c.name, c.spend, c.claimed])));
  return p.toString();
}

export function decodeState(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (!p.has('revenue') || !p.has('ch')) return null;
  const read = (v) => { const n = Number(v); return v !== '' && Number.isFinite(n) && n >= 0 ? n : null; };
  const channels = [];
  for (const raw of p.getAll('ch').slice(0, MAX_CHANNELS)) {
    try {
      const [name, spend, claimed] = JSON.parse(raw);
      channels.push({ name: String(name).slice(0, 40), spend: read(spend), claimed: read(claimed) });
    } catch { return null; }
  }
  const out = { claimsIncludeVat: p.get('vat') === '1', channels };
  FIELDS.forEach((f) => { out[f] = read(p.get(f)); });
  return out;
}

export const EXAMPLE = {
  revenue: 400000, orders: 6150, marginPct: 45, newPct: 62, baselinePct: 25, claimsIncludeVat: false,
  channels: [
    { name: 'Meta', spend: 60000, claimed: 228000 },
    { name: 'Google Shopping', spend: 37000, claimed: 150000 },
    { name: 'Google brand search', spend: 8000, claimed: 96000 },
    { name: 'TikTok', spend: 12000, claimed: 24000 },
  ],
};
