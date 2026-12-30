// The only file you need to edit to open for business. Run `npm run preflight` afterwards.
// Nothing here is secret: it all ships to the browser. Never paste a Stripe or Supabase secret key.
export const config = {
  price: '£495',
  vatNote: '',          // Required. e.g. 'plus VAT' or 'No VAT to add'

  // Required by UK law on a trading website, shown in the footer, privacy page and terms.
  legalName: '',        // e.g. 'Example Ltd (company number 01234567)' or your full name if a sole trader
  address: '',          // A postal address where documents can be served
  email: '',            // A monitored inbox

  checkoutUrl: '',      // Stripe Payment Link, https://buy.stripe.com/... Without it, orders arrive by email.

  // Optional, but the biggest single trust signal on the page. Hidden until both are filled in.
  founder: { name: '', bio: '' },

  // Optional lead capture. Hidden until both are filled in. Use the publishable key only.
  supabase: { url: '', publishableKey: '' },

  analytics: false,     // true turns on cookieless Vercel Web Analytics
};
