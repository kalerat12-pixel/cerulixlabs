# CerulixLabs

A static store: plain HTML, CSS and JavaScript, no build step. Pushing to `main` updates the live site.

| To change | Edit |
| --- | --- |
| Products, prices, ingredients | `js/catalog.js` |
| Payment link, order webhook, accounts, offer, business details | `js/config.js` |
| Terms, privacy, shipping, refunds, FAQ | `js/pages.js` |
| Photos | `img/products/<slug>.webp`, 800 x 900 (the serum is `cerulix-serum.webp`) |

## Turning on real orders

Checkout is in test mode: nothing is sent and nobody is charged. It goes live when all of these are done.

1. In `js/config.js`, set `checkout.paymentUrl` to your hosted payment page. It can contain `{order}`, `{total}`, `{cents}` and `{email}`.
2. Set `checkout.webhookUrl`, `checkout.orderEmail`, or both. The webhook gets each order as JSON before the customer pays. It must accept JSON sent from a browser (CORS), so test it first. If it fails, the customer is asked to email the order to `orderEmail`.
3. In `js/catalog.js`, give the serum its final ingredients and directions, exactly as on the printed label, and delete `sample: true`.
4. Set your payment page to send customers back to `https://cerulixlabs.com/#order-received`.

Before you announce it:

- Fill in `legal` in `js/config.js`, have the legal pages reviewed, then set `draft: false`.
- Set `offer.active` to `false` unless you want to give a free serum with every one sold.
- Place one real order yourself and check that it arrives.
- Compare the amount paid with the order before you ship. Prices on a static page can be altered in the browser.

Never put a secret key in these files. Everything here is public.

## Domain

The store is at https://cerulixlabs.com. The domain is registered at Vercel, where its DNS records point to GitHub Pages. The `CNAME` file tells GitHub which domain to use, so don't delete it. **Enforce HTTPS** is under Settings > Pages in this repository.

## Customer accounts

Accounts are real and live in the Supabase project `cerulixlabs`. Guests can always check out without one. The database is set up by `supabase/schema.sql` and `supabase/welcome-email.sql`, and the welcome email is `supabase/functions/welcome-email/index.ts`. Changing those files here does not change Supabase: they have to be run or deployed again.

Still to do in the Supabase dashboard before customers can sign up:

1. **Authentication > URL Configuration.** Set Site URL to `https://cerulixlabs.com/` and add the same address to Redirect URLs. Email links go to the wrong place until this is done.
2. **Email sender.** Supabase's built-in one only emails members of your Supabase team. Make an account at resend.com, verify `cerulixlabs.com` there (its DNS records go in Vercel) and create an API key. Then turn on custom SMTP under Authentication > Emails: host `smtp.resend.com`, port `465`, username `resend`, password your API key.
3. **Welcome email.** Under Edge Functions > Secrets add `RESEND_API_KEY` and `WELCOME_FROM` (for example `CerulixLabs <hello@cerulixlabs.com>`). `SITE_URL` is only needed if the store moves to another address. It is sent once, when a customer confirms their address.
4. Set the minimum password length to 8, to match the sign-up form.
5. Sign up, reset your password and place a test order yourself.

Never put the `service_role` key, a secret key or the Resend key in this repository. Everything here is public.

Supabase pauses free projects that nobody uses for about a week, and accounts stop working until you restore it. A paid plan avoids that.

A customer's order history shows what they submitted. It does not prove they paid. You can change an order's `status` to `paid` or `shipped` in the Supabase table editor, and the customer will see it.

`js/vendor/` holds an unmodified copy of the Supabase library.

## Adding a product

Only skincare with `forSale: true`, `ingredients` and `directions` can be ordered. Everything else is a placeholder.
