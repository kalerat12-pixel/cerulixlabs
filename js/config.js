/* Settings for the CerulixLabs store. Everything here is public: never put a secret key in this file. */
export const CONFIG = {
  brand: 'CerulixLabs',
  slogan: ['The quiet side', 'of science'],   // home page headline (two lines) and footer
  announcement: 'Free shipping on orders over $150. No code needed.',

  // Every order pays `fee`, unless its products come to more than `freeOver`. If you change these, change the announcement too.
  shipping: { fee: 7.95, freeOver: 150 },

  // Discount codes, as a percent off the products. Only a scrambled form is kept here, because this file is public:
  // it is the SHA-256 of 'cerulix:' followed by the code in capitals. Delete a line to switch that code off.
  codes: {
    '67bc152baa4b65019ebcffd4b025114178ed0c296dd50f053fd1b8d26db7999f': 20,
  },

  // Buy one, get one. Off. Set `active` to true to bring it back everywhere until the day after `ends`.
  // To exclude a product, set `bogo: false` on it in catalog.js.
  offer: { active: false, ends: '2027-01-15' },
  payments: ['Visa', 'Mastercard', 'American Express', 'Discover'],

  /* Checkout. It stays in test mode (nothing sent, nothing charged) until paymentUrl is set, webhookUrl or
     orderEmail is set, and no product in the cart is still marked `sample: true` in catalog.js.             */
  checkout: {
    paymentUrl: '',   // hosted payment page, https only. May contain {order}, {total}, {cents} and {email}.
    // Receives each order as JSON before the customer goes to pay. This one emails it to hello@cerulixlabs.com.
    webhookUrl: 'https://ojxteykteckyzrkfeove.supabase.co/functions/v1/store-mail',
    orderEmail: 'hello@cerulixlabs.com',   // used when there is no webhook, or when the webhook cannot be reached
  },
  // Contact and wholesale forms go straight to hello@cerulixlabs.com. If that fails, the customer is asked to email.
  forms: { webhookUrl: 'https://ojxteykteckyzrkfeove.supabase.co/functions/v1/store-mail', email: 'hello@cerulixlabs.com' },

  // Counts visits for the owner's dashboard, without cookies and without storing who the visitor is.
  // Only runs on cerulixlabs.com. Set to '' to switch it off.
  visitsUrl: 'https://ojxteykteckyzrkfeove.supabase.co/functions/v1/visit',

  /* Customer accounts, in the Supabase project "cerulixlabs". The publishable key is meant to be public.
     Never put the service_role or secret key here. To go back to test accounts kept in your own browser,
     set supabaseUrl to '' and leave `demo: true`.
     With `demo: false` and no Supabase, the account button is hidden.                                      */
  accounts: { supabaseUrl: 'https://ojxteykteckyzrkfeove.supabase.co', supabaseAnonKey: 'sb_publishable_QwncU00uvmCnnQOTmSPw6g_3XSsbeKN', demo: true },

  ageGate: { active: true, minimum: 21 },

  // Shown on the legal pages. Fill these in, have the pages reviewed, then set `draft` to false.
  legal: {
    draft: true, updated: 'December 28, 2026',
    business: '', address: '', email: 'hello@cerulixlabs.com', state: '',
    handling: '1 to 3 business days', transit: '3 to 7 business days', returnDays: 30, refundDays: 10,
  },
};
