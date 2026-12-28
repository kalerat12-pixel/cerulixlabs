/* The whole range lives here.
   sizes: [label, price, inStock]   glass: clear | amber   powder: color of the powder in the placeholder picture
   Photos: img/products/<slug>.webp, 800 x 900. Replace the file to change the picture.

   Only skincare with `forSale: true` can go in the cart. It needs `ingredients` and `directions` as printed on
   its label. `sample: true` keeps checkout in test mode until those details are final. Everything else is a
   placeholder with an invented name and price, and cannot be ordered.                                         */

// Cap colors. Each one sets the cap, block and card color of its products. They are not shown as categories.
export const CATEGORIES = [
  { id: 'structural', name: 'Clay',  color: '#b3836b', tint: '#f3e9e2' },
  { id: 'cellular',   name: 'Mist',  color: '#7f96a0', tint: '#e8edee' },
  { id: 'signal',     name: 'Sage',  color: '#8b9a7f', tint: '#eaede4' },
  { id: 'kinetic',    name: 'Oat',   color: '#bd9f63', tint: '#f4eddd' },
  { id: 'rhythm',     name: 'Mauve', color: '#9d7f88', tint: '#efe6e8' },
];

const p = (slug, name, type, cat, glass, powder, sizes, about, extra = {}) =>
  ({ slug, name, type, cat, glass, powder, sizes: sizes.map(([label, price, stock = true]) => ({ label, price, stock })), about, bogo: true, forSale: false, ...extra });
const W = '#f3efe8';

export const PRODUCTS = [
  p('cerulix-serum', 'Cerulix Hydrating Barrier Serum', 'Hydrating face serum', 'structural', 'clear', W, [['30 ml', 82]], 'A light, hydrating serum for the face, made with glycerin and hyaluronic acid.', {
    pick: true, forSale: true, sample: true, ingredients: 'Aqua, Glycerin, Hyaluronic Acid', directions: 'Apply 2 to 3 drops to clean skin.' }),
  p('cyrenth', 'Cyrenth', 'Tidal phase compound', 'cellular', 'clear', '#8fb0bf', [['100mg', 68]], 'A pale blue powder under a mist cap, drawn to look like sea ice in a jar.', { pick: true }),
  p('cx-amara', 'Cx-Amara', 'Folded ribbon compound', 'structural', 'clear', W, [['10mg', 78]], 'Two letters, a hyphen and a soft landing. Cx-Amara exists because the label needed a name with a gap in it.'),
  p('sylphane', 'Sylphane', 'Whisper chain compound', 'signal', 'clear', W, [['10mg', 48]], 'The lightest name in the catalog, set in the lightest italic.'),
  p('talvex-blend', 'Talvex Blend', 'Four part lattice blend', 'structural', 'clear', W, [['50mg/10mg', 138]], 'Four names in one vial. It has the longest label in the range, which is exactly why it is here.', { parts: 'Velorin + Cx-Amara + Brenolith + Kestrine', bogo: false }),
  p('ondraxis', 'Ondraxis', 'Deep current coenzyme', 'cellular', 'amber', '#e2c79a', [['1000mg', 172]], 'Amber glass, a cool cap and one big round number.'),
  p('emberwyn-duo', 'Emberwyn Duo', 'Paired motion blend', 'kinetic', 'clear', W, [['10mg/10mg', 94]], 'A matched pair, poured in equal parts. Neither half is real.', { parts: 'Embrith + Ferrowyn', pick: true, bogo: false }),
  p('embrith', 'Embrith', 'Quick turning compound', 'kinetic', 'clear', W, [['10mg', 94]], 'Warm, compact and a little impatient. The oat cap suits it.'),
  p('brenolith', 'Brenolith', 'Stone set compound', 'structural', 'clear', W, [['10mg', 58]], 'Named to sound heavy. The powder sits low and flat, like fresh snow on a step.', { pick: true }),
  p('quillara', 'Quillara', 'Crimson trace cofactor', 'cellular', 'clear', W, [['10mg', 33]], 'A crimson name with a plain white powder. The label does all the talking.'),
  p('tessaline', 'Tessaline', 'Mosaic compound', 'cellular', 'clear', W, [['1000mg', 88]], 'Small tiles, big number. Tessaline ties for the largest figure on the shelf.'),
  p('noemira', 'Noemira', 'Slow signal compound', 'signal', 'clear', W, [['10mg', 64]], 'Four soft syllables and nothing sharp in any of them.'),
  p('dunelle', 'Dunelle', 'Drift compound', 'kinetic', 'clear', W, [['10mg', 66]], 'White powder on a sand colored block, with an oat cap to match.'),
  p('orrisane', 'Orrisane', 'Rootline compound', 'signal', 'clear', W, [['10mg', 47]], 'Borrowed its mood from orris root and nothing else.'),
  p('kestrine', 'Kestrine', 'Hovering compound', 'structural', 'clear', W, [['10mg', 58]], 'A name that hangs in the air, like the bird it nearly is.', { pick: true }),
  p('harrow-blend', 'Harrow Blend', 'Three part field blend', 'kinetic', 'clear', W, [['50mg/10mg', 121]], 'Three oat-capped inventions raked together in one vial.', { parts: 'Embrith + Dunelle + Corvane', bogo: false }),
  p('duskarin', 'Duskarin', 'Evening phase compound', 'rhythm', 'clear', W, [['10mg', 49]], 'The color of the cap came first: the sky about ten minutes after sunset.'),
  p('fenwick-3', 'Fenwick-3', 'Third draft compound', 'signal', 'clear', W, [['10mg', 48]], 'Fenwick-1 and Fenwick-2 did not make it past the sketchbook.', { pick: true }),
  p('corvane', 'Corvane', 'Swift arc compound', 'kinetic', 'clear', W, [['10mg', 82]], 'A short, quick name for a short, quick curve.'),
  p('lunaveth', 'Lunaveth', 'Moon phase compound', 'rhythm', 'clear', W, [['10mg', 49]], 'Pale powder, pale label, one quiet stripe of mauve.'),
  p('vespren', 'Vespren', 'Bell hour compound', 'rhythm', 'clear', W, [['10mg', 67]], 'Named for the hour when bells ring and shops close.'),
  p('moorlight', 'Moorlight', 'Open field compound', 'rhythm', 'clear', W, [['10mg', 72]], 'Some names need room around them, so this label has the most.'),
];
