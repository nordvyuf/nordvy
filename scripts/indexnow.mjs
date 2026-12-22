// Säger till Bing och andra sökmotorer som använder IndexNow att våra sidor har ändrats.
// Kör efter en publicering: node scripts/indexnow.mjs
// Nyckeln är inte hemlig. Den ska ligga öppet på sajten, i public/2b99b61ae2efb31bf32e697339f212b2.txt.
const key = '2b99b61ae2efb31bf32e697339f212b2';
const site = 'https://nordvyuf.se';
const map = await (await fetch(`${site}/sitemap.xml`)).text();
const urlList = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const live = (await (await fetch(`${site}/${key}.txt`)).text()).trim() === key;
if (!live) throw new Error('Nyckelfilen ligger inte på sajten än. Publicera först.');
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: 'nordvyuf.se', key, keyLocation: `${site}/${key}.txt`, urlList }),
});
console.log(`${urlList.length} sidor skickade, svar ${res.status}`);
