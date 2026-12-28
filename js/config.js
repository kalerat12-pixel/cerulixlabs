/* Settings for the CerulixLabs store. Everything here is public: never put a secret key in this file. */
export const CONFIG = {
  brand: 'CerulixLabs',
  slogan: ['The quiet side', 'of science'],   // home page headline (two lines) and footer
  announcement: 'Free shipping on every order, for a limited time. No minimum, no code.',

  // Buy one, get one. Switches itself off everywhere the day after `ends`.
  // To exclude a product, set `bogo: false` on it in catalog.js.
  offer: { active: true, ends: '2027-01-15' },
  payments: ['Visa', 'Mastercard', 'American Express', 'Discover'],

  /* Checkout. It stays in test mode (nothing sent, nothing charged) until paymentUrl is set, webhookUrl or
     orderEmail is set, and no product in the cart is still marked `sample: true` in catalog.js.             */
  checkout: {
    paymentUrl: '',   // hosted payment page, https only. May contain {order}, {total}, {cents} and {email}.
    webhookUrl: '',   // https address that receives each order as JSON, before the customer goes to pay
    orderEmail: '',   // used when there is no webhook, or when the webhook cannot be reached
  },
  // Contact and wholesale forms. Leave both empty and the forms say that nothing was sent.
  forms: { webhookUrl: '', email: '' },

  /* Customer accounts. Paste your Supabase project URL and its anon (or publishable) key, and run
     supabase/schema.sql in that project once. Never the service_role or secret key: this file is public.
     Until both are filled in, `demo: true` gives you working test accounts kept in your own browser.
     With `demo: false` and no Supabase, the account button is hidden.                                      */
  accounts: { supabaseUrl: 'YOUR_SUPABASE_URL', supabaseAnonKey: 'YOUR_SUPABASE_ANON_KEY', demo: true },

  ageGate: { active: true, minimum: 21 },

  // Shown on the legal pages. Fill these in, have the pages reviewed, then set `draft` to false.
  legal: {
    draft: true, updated: 'December 28, 2026',
    business: '', address: '', email: '', state: '',
    handling: '1 to 3 business days', transit: '3 to 7 business days', returnDays: 30, refundDays: 10,
  },
};
