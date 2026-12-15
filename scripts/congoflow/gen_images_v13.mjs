// CongoFlow — V1.3 remplacement COMPLET des images (règles prompt maître 2.2) :
// images statiques IA, ≥1600px grand côté, composition simple, ambiance Afrique
// centrale, lumière chaude, sans texte ni logo ni personne reconnaissable.
import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';
import path from 'path';

const OUT = '/home/z/my-project/scripts/congoflow/images';

// Base commune : photographie réaliste, événements réels d'Afrique centrale,
// lumière chaude ou de soirée, tons riches (rouges sombres, noirs profonds,
// blanc cassé). Aucun texte lisible, aucun logo, aucune personnalité.
const STYLE = 'realistic professional photography, authentic Central Africa DR Congo setting, warm evening light, rich tones with dark reds and deep blacks and off-white highlights, simple clear composition with one main subject, uncluttered readable background, diverse joyful fictional people, no readable text, no watermarks, no brand logos, no recognizable personalities, high quality, sharp, well exposed, professional photography';

// A — Affiches d'événements (portrait 4:5 → génération 864x1152 puis
//     agrandissement x2 net (1600+px) au moment du recadrage WebP)
const posters = [
  { id: 'rumba',    p: 'Outdoor rumba concert at night in Kinshasa, stage bathed in deep red spotlights, guitarist singer at center, crowd with raised hands in warm glow, ' + STYLE },
  { id: 'club',     p: 'Stylish lounge club party, red and golden lights, two dancers silhouettes at center, bokeh background, ' + STYLE },
  { id: 'conf',     p: 'Young entrepreneurs conference in a modern hall, confident female speaker with microphone at center stage, attentive audience, ' + STYLE },
  { id: 'foot',     p: 'Neighborhood football tournament at sunset in Kinshasa, dusty pitch, striker in colorful jersey running with the ball, cheering crowd around the field, ' + STYLE },
  { id: 'wax',      p: 'African wax print fashion fair, one elegant model in a colorful wax outfit at center, fabric stands in background, ' + STYLE },
  { id: 'gospel',   p: 'Gospel choir in concert, choir of singers in matching burgundy robes under warm stage light, raised hands, spiritual joyful atmosphere, ' + STYLE },
  { id: 'gastro',   p: 'Outdoor gastronomy festival at dusk, one table with Congolese dishes in the foreground, string lights above, people tasting food behind, ' + STYLE },
  { id: 'roof',     p: 'Rooftop birthday party at night with view over Kinshasa skyline and Congo river, two friends toasting glasses at center, warm string lights, ' + STYLE },
];

// B — Affiches multi-villes (4:5)
const posters2 = [
  { id: 'lubi',     p: 'Open-air rumba concert at dusk in Lubumbashi, copper mining hills on horizon, warm stage lights, joyful dancing crowd, ' + STYLE },
  { id: 'goma',     p: 'Night hike on Mount Nyiragongo volcanic slopes near Goma, group of friends with headlamps, faint red glow on horizon, starry sky, ' + STYLE },
  { id: 'kivu',     p: 'Lakeside evening gathering on Lake Kivu shores in Goma, string lights between palm trees, wooden boats on calm water, ' + STYLE },
  { id: 'boma',     p: 'Heritage festival in Boma, traditional Kongo dancers in colorful costumes performing, warm crowd watching, ' + STYLE },
  { id: 'matadi',   p: 'Sunrise charity run crossing the large steel bridge over Congo river near Matadi, runners in colorful jerseys, soft mist, ' + STYLE },
  { id: 'kisan',    p: 'Cultural festival on the Congo river banks in Kisangani at golden hour, pirogues with musicians approaching the shore, ' + STYLE },
];

// C — Fonds section « Pourquoi » (paysage 3:2)
const scenes = [
  { id: 'crowd',    p: 'Joyful crowd at an outdoor concert, raised hands, golden backlight silhouettes, ' + STYLE },
  { id: 'friends',  p: 'Group of friends laughing at an evening party, warm festive string lights, candid moment, ' + STYLE },
  { id: 'dancers',  p: 'Two dancers in motion with colorful outfits, evening celebration, dynamic pose, ' + STYLE },
  { id: 'hall',     p: 'Festive hall with string lights and round tables, dark red warm atmosphere, wide view, ' + STYLE },
];

// D — Auth (portrait) : concert, danse, orga, rue, culture
const auth = [
  { id: 'concert',  p: 'Crowd at a live night concert, raised hands, deep red stage glow, ' + STYLE },
  { id: 'dance',    p: 'Friends dancing together at a party, joyful energy, warm golden lights, ' + STYLE },
  { id: 'orga',     p: 'Female event organizer speaking on stage with a microphone, confident smile, evening event, ' + STYLE },
  { id: 'street',   p: 'Lively Kinshasa boulevard at dusk, colorful storefronts, warm city lights, ' + STYLE },
  { id: 'culture',  p: 'Family and friends at a cultural event, traditional and modern outfits, warm shared moment, ' + STYLE },
];

const jobs = [
  ...posters.map(j => ({ ...j, size: '864x1152', tag: 'poster' })),
  ...posters2.map(j => ({ ...j, size: '864x1152', tag: 'poster' })),
  ...scenes.map(j => ({ ...j, size: '1344x768', tag: 'scene' })),
  ...auth.map(j => ({ ...j, size: '864x1152', tag: 'auth' })),
];

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const zai = await ZAI.create();
  let ok = 0, fail = 0;
  for (const j of jobs) {
    const out = path.join(OUT, `${j.tag}-${j.id}.png`);
    let done = false;
    for (let a = 1; a <= 3 && !done; a++) {
      try {
        const r = await zai.images.generations.create({ prompt: j.p, size: j.size });
        const b64 = r?.data?.[0]?.base64;
        if (!b64) throw new Error('empty');
        fs.writeFileSync(out, Buffer.from(b64, 'base64'));
        console.log('OK', j.tag + '-' + j.id, (fs.statSync(out).size / 1024).toFixed(0) + 'KB');
        ok++; done = true;
      } catch (e) {
        console.log('retry', j.id, a, String(e.message || e).slice(0, 120));
        await new Promise(r => setTimeout(r, 1200 * a));
      }
    }
    if (!done) { fail++; console.log('FAIL', j.id); }
  }
  console.log(`\n=== ${ok} OK, ${fail} échecs sur ${jobs.length} ===`);
}
main();
