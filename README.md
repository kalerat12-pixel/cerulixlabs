# CerulixLabs

A static store: plain HTML, CSS and JavaScript, no build step. Pushing to `main` updates the live site.

| To change | Edit |
| --- | --- |
| Products, prices, ingredients | `js/catalog.js` |
| Payment link, order webhook, accounts, shipping fee, discount codes, offer, business details | `js/config.js` |
| Terms, privacy, shipping, refunds, FAQ | `js/pages.js` |
| Photos | `img/products/<slug>.webp`, 800 x 900 (the serum is `cerulix-serum.webp`) |

## Turning on real orders

Checkout is in test mode: nothing is sent and nobody is charged. It goes live when all of these are done.

1. In `js/config.js`, set `checkout.paymentUrl` to your hosted payment page. It can contain `{order}`, `{total}`, `{cents}` and `{email}`.
2. Orders are already set to be emailed to `hello@cerulixlabs.com` before the customer pays (`checkout.webhookUrl`). If that fails, the customer is asked to email the order to `checkout.orderEmail`.
3. In `js/catalog.js`, give the serum its final ingredients and directions, exactly as on the printed label, and delete `sample: true`.
4. Set your payment page to send customers back to `https://cerulixlabs.com/#order-received`.

Before you announce it:

- Fill in `legal` in `js/config.js`, have the legal pages reviewed, then set `draft: false`.
- Buy one, get one is off. Set `offer.active` to `true` only if you want to give a free serum with every one sold.
- The order total already includes shipping (`shipping` in `js/config.js`), so do not add shipping again on the payment page.
- Place one real order yourself and check that it arrives.
- Compare the amount paid with the order before you ship. Prices on a static page can be altered in the browser.

Contact forms, wholesale forms and orders are emailed to `hello@cerulixlabs.com` by `supabase/functions/store-mail/index.ts`, with limits in `supabase/store-mail.sql` (each visitor: 5 messages and 10 orders an hour; the whole store: 30 messages and 40 orders a day). Read them at https://resend.com/inboxes. Every order, guests included, is also saved to the database before the email is sent, and shows in the owner's dashboard. If the email then fails or runs over the limit, the order is kept (up to 500 a day) and the dashboard says so. Contact and wholesale messages are saved the same way and show in the dashboard's Inbox. `supabase/functions/inbox/index.ts` can also list mail sent straight to `hello@cerulixlabs.com` there: it receives Resend's webhook and refuses everything until a secret named `RESEND_WEBHOOK_SECRET` is set. To get a copy somewhere else too, add a secret named `STORE_COPY_TO` in Supabase under Edge Functions > Secrets. Changing the files here does not change Supabase; they have to be deployed again.

Never put a secret key in these files. Everything here is public.

## Visitor counter

`js/visits.js` tells `supabase/functions/visit/index.ts` which page was opened and which site the visitor came from. Visitors get no cookies. Browsers the owner has signed in to the dashboard with are not counted. The visitor's network address and browser type are scrambled into a code that changes every day, and the address is not stored. Bots, and browsers that send a Global Privacy Control signal, are not counted. The numbers show in the owner's dashboard, and the privacy page explains it. Its database part is `supabase/orders-visits-agents.sql` in the dashboard's repository. To switch it off, set `visitsUrl` to `''` in `js/config.js` and remove "How we count visits" from `js/pages.js`.

## Domain

The store is at https://cerulixlabs.com. The domain is registered at Vercel, where its DNS records point to GitHub Pages. The `CNAME` file tells GitHub which domain to use, so don't delete it. **Enforce HTTPS** is under Settings > Pages in this repository.

## Customer accounts

Accounts are real and live in the Supabase project `cerulixlabs`. Guests can always check out without one. The database is set up by `supabase/schema.sql` and `supabase/welcome-email.sql`, and the welcome email is `supabase/functions/welcome-email/index.ts`. Changing those files here does not change Supabase: they have to be run or deployed again.

How it is set up in the Supabase dashboard:

- **Authentication > URL Configuration:** Site URL and Redirect URLs are `https://cerulixlabs.com/`. Change both if the store moves.
- **Authentication > Emails > SMTP Settings:** confirmation and password reset emails go through Resend, from `hello@cerulixlabs.com`. Host `smtp.resend.com`, port `465`, username `resend`, password a Resend API key.
- **Edge Functions > Secrets:** `RESEND_API_KEY` is the key for the welcome email, which is sent once, when a customer confirms their address. `WELCOME_FROM` and `SITE_URL` are optional and change the sender or the store address.

The two keys are separate. If you delete one in Resend, the emails that use it stop. If you lose one, create another and paste it in the same place.

Set the minimum password length to 8 under Authentication, to match the sign-up form.

Never put the `service_role` key, a secret key or the Resend key in this repository. Everything here is public.

Supabase pauses free projects that nobody uses for about a week, and accounts stop working until you restore it. A paid plan avoids that.

A customer's order history shows what they submitted. It does not prove they paid. You can change an order's `status` to `paid` or `shipped` in the Supabase table editor, and the customer will see it.

`js/vendor/` holds an unmodified copy of the Supabase library.

## Adding a product

Only skincare with `forSale: true`, `ingredients` and `directions` can be ordered. Everything else is a placeholder.

## Owner dashboard

`admin/index.html` only sends the owner on to https://admin.cerulixlabs.com, which has its own sign-in. The dashboard's code is in a separate private repository. Nothing private belongs in this one, because GitHub Pages publishes its files.
