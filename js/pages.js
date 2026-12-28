/* Text pages. `body` is trusted HTML written here, never user input. */
import { CONFIG } from './config.js';

export const LEARN = ['about', 'families', 'label', 'making-of', 'index-az'];
export const LEGAL = ['terms', 'privacy', 'shipping', 'refunds', 'disclaimer'];

const L = CONFIG.legal, missing = what => `<mark>${what} to be added</mark>`;
const business = L.business || missing('business name'), address = L.address || missing('business address'), state = L.state || missing('state');
const email = L.email ? `<a href="mailto:${L.email}">${L.email}</a>` : missing('contact email');
const contact = `<h2>Contact</h2><p>${business}, ${address}. Email: ${email}.</p>`;

export const PAGES = {
  about: { title: 'Skincare, made simple', nav: 'About us', lead: 'CerulixLabs is getting ready to launch topical serums for the skin.', pic: 'pair', body: `
    <h2>What you can order</h2><p><a href="#cerulix-serum">Cerulix Hydrating Barrier Serum</a> is our first product.</p>
    <h2>What is a placeholder</h2><p>Every item marked “Placeholder” holds a space in the catalog. It has an invented name and price, and it is not for sale. The bottle pictures are 3D stand-ins until our product photos are ready.</p>` },
  families: { title: 'Five families, five caps', nav: 'The five families', lead: 'Color does the sorting, so you can find a shelf before you read a word.', body: `
    <h2>Structural, in clay</h2><p>Heavy names with hard consonants, such as <a href="#brenolith">Brenolith</a> and <a href="#marrowyn">Marrowyn</a>.</p>
    <h2>Cellular, in mist</h2><p>Cool and watery. <a href="#cyrenth">Cyrenth</a> has the blue powder to match.</p>
    <h2>Signal, in sage</h2><p>Light names that sound like someone speaking quietly, such as <a href="#sylphane">Sylphane</a>.</p>
    <h2>Kinetic, in oat</h2><p>Warm and quick. <a href="#ferrowyn">Ferrowyn</a>, in amber glass, is the best looking of them.</p>
    <h2>Rhythm, in mauve</h2><p>Evening words. Start with <a href="#duskarin">Duskarin</a>.</p>` },
  label: { title: 'How the placeholder label is built', nav: 'Reading a label', lead: 'One stripe, one name, one number. Everything else stays small.', body: `
    <ol><li><b>The stripe</b> repeats the cap color, so a vial still says which family it belongs to with the cap out of frame.</li><li><b>The name</b> is set in Instrument Serif italic, as large as the glass allows.</li><li><b>The line below</b> is DM Mono, which gives it a filing-cabinet feel.</li><li><b>The number</b> is decoration. It fills the space where a size would go.</li><li><b>The corner</b> says “Concept design” on every placeholder vial.</li></ol>` },
  'making-of': { title: 'How the placeholder photos were made', nav: 'Making the photos', lead: 'No camera, no vials, no studio. Each picture is a small 3D scene.', body: `
    <h2>Glass and metal</h2><p>The vial is one curve spun around its center, then given real glass thickness. The collar is brushed metal and the cap is satin plastic.</p>
    <h2>Light</h2><p>Product shots use one large soft light and one narrow one, which draws the long highlight down the shoulder. The wide shots add a low sun shining past modeled leaves.</p>
    <h2>Color</h2><p>The block, wall and cap all come from the family color, mixed with different amounts of warm gray so the page stays calm.</p>` },
  'index-az': { title: 'Every name, A to Z', nav: 'Name index', lead: 'All 32 names with their families.', body: '' },
  faq: { title: 'Common questions', nav: 'FAQ', lead: 'The short answers.', faq: [
    ['What can I order?', 'Cerulix Hydrating Barrier Serum. Items marked “Placeholder” are not for sale.'],
    ['How do I use the serum?', 'Apply 2 to 3 drops to clean skin. It is for external use only. Try a small area first, and stop if your skin gets irritated.'],
    ['How does buy one, get one work?', `Add an eligible product to the cart and a matching one appears beside it for free. It repeats on every pair.`],
    ['Do I need an account?', 'No, you can check out as a guest. With an account we fill in your saved address, and you can see your past orders.'],
    ['How do I pay?', 'You fill in your details here, then enter your card on our payment provider’s own page. We never see your card number.'],
    ['Where do you ship?', `Within the United States. See the <a href="#shipping">shipping policy</a>.`] ] },
  terms: { title: 'Terms and conditions', nav: 'Terms and conditions', lead: 'The rules for using this site and buying from it.', body: `
    <h2>Who we are</h2><p>This site is run by ${business} (“we”, “us”). By placing an order you agree to these terms.</p>
    <h2>Who can order</h2><p>You must be at least ${CONFIG.ageGate.minimum} years old and have a shipping address in the United States.</p>
    <h2>Our products</h2><p>We sell cosmetic products for external use on the skin. They are not drugs and are not intended to diagnose, treat, cure or prevent any disease. Do not swallow or inject them. Read the ingredients before use, and do not use a product if you are allergic to anything in it.</p><p>Items marked “Placeholder” are not for sale, and we do not accept orders for them.</p>
    <h2>Your account</h2><p>You do not need an account to order. If you make one, use your own email, keep your password private, and tell us if you think someone else has used it.</p>
    <h2>Orders and prices</h2><p>Prices are in US dollars. Your order is accepted when we confirm that it has shipped. We may cancel and fully refund an order if an item is out of stock, if a price was clearly wrong, or if the amount paid does not match the order.</p>
    <h2>Payment</h2><p>Card payments are handled by a separate payment provider under its own terms. We do not receive or store your full card number.</p>
    <h2>Shipping, returns and refunds</h2><p>Our <a href="#shipping">shipping policy</a> and <a href="#refunds">refund policy</a> are part of these terms.</p>
    <h2>Liability</h2><p>As far as the law allows, our liability for an order is limited to the amount you paid for it. Nothing in these terms limits rights that the law does not let us limit.</p>
    <h2>Governing law</h2><p>These terms are governed by the laws of ${state}, without affecting consumer rights in the state where you live.</p>${contact}` },
  privacy: { title: 'Privacy policy', nav: 'Privacy policy', lead: 'What we collect, why, and who sees it.', body: `
    <h2>What you give us</h2><p>When you place an order: your name, email, phone number, shipping address and what you ordered. When you write to us: whatever you put in the form. If you create an account: your name, email, password, default shipping address and order history. Our account provider stores your password in scrambled (hashed) form, and we cannot see it.</p>
    <h2>How we use it</h2><p>To deliver your order, answer you, handle returns, prevent fraud, and keep the records the law requires. We do not sell your personal information.</p>
    <h2>Who receives it</h2><p>The services that store our orders, messages and customer accounts, our payment provider, and the carrier that delivers your package. Each gets only what it needs. Your card details go straight to the payment provider.</p>
    <h2>What stays in your browser</h2><p>Your cart, saved items, age confirmation, closed notices and sign-in are kept in local storage. What you type at checkout or in a form is kept until you close the tab, so you do not lose it. This site sets no advertising or analytics cookies.</p>
    <h2>How we count visits</h2><p>We count how many people visit, which pages they open and which site sent them here. For this we scramble your network address and browser type into a code that changes every day. We do not store the address itself, and we cannot follow you from one day to the next or to other sites. If your browser sends a Global Privacy Control signal, we do not count your visit.</p>
    <h2>Your choices</h2><p>You can ask us for a copy of your information, or ask us to correct or delete it, including your account. Some records have to be kept by law. Depending on your state, you may have more rights.</p>${contact}` },
  shipping: { title: 'Shipping policy', nav: 'Shipping policy', lead: 'Where we ship, how long it takes and what it costs.', body: `
    <h2>Where</h2><p>We ship to addresses in the United States.</p>
    <h2>Cost</h2><p>Shipping is free while the free shipping offer is shown on this site. Otherwise the cost is shown before you pay.</p>
    <h2>Time</h2><p>We usually pack orders within ${L.handling}. Delivery usually takes another ${L.transit}. These are estimates. If we cannot ship on time, we will tell you, and you can cancel for a full refund.</p>
    <h2>Lost or damaged packages</h2><p>Tell us as soon as you can, with your order number and a photo of any damage. We will send a replacement or refund you.</p>${contact}` },
  refunds: { title: 'Refund policy', nav: 'Refund policy', lead: 'What you can return, and how you get your money back.', body: `
    <h2>Returns</h2><p>You can return unopened products within ${L.returnDays} days of delivery. For hygiene reasons we cannot take back opened skincare, unless it is faulty or caused a reaction.</p>
    <h2>Faulty products and reactions</h2><p>If a product arrives damaged, is not what you ordered, or irritates your skin, stop using it and contact us. We will replace it or refund you.</p>
    <h2>How to return</h2><p>Write to us with your order number before you send anything, and we will tell you where to send it. Free items from an offer must come back with the paid item.</p>
    <h2>Refunds</h2><p>We refund the original payment method within ${L.refundDays} business days of getting the return. Your bank may take a few more days to show it.</p>
    <h2>Cancellations</h2><p>You can cancel for a full refund any time before your order ships.</p>${contact}` },
  disclaimer: { title: 'Product disclaimer', nav: 'Product disclaimer', lead: 'Our products are cosmetics for the skin.', body: `
    <p>They are for external use only. Do not swallow or inject them, and keep them away from your eyes and out of the reach of children. Stop using a product if your skin gets irritated.</p><p>They are not drugs, and nothing on this site is medical advice. Statements here have not been evaluated by the Food and Drug Administration. Talk to a doctor about any skin condition.</p><p>Items marked “Placeholder” have invented names, sizes and prices. They are not for sale and do not describe any real product.</p>` },
};
