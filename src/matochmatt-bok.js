// Mät & Mätts online-kokbok, exempelversion.
//
// Repot är publikt, så hela boken får inte ligga här. Den här filen innehåller bara receptet som
// redan visas på startsidan. Den riktiga boken (25 recept) sparas i KV under nyckeln "bok" när
// kunden har skickat den, och då visas den i stället för exemplet.

export const EXEMPELBOK = {
  titel: 'Mät & Mätts online-kokbok',
  exempel: true,
  recept: [
    {
      id: 'saffranspasta',
      namn: 'Saffranspasta',
      portioner: '1',
      tid: '15–25 min',
      ingredienser: [
        { grupp: '', rader: [['50 g', 'valfri pasta'], ['150 g', 'skalade räkor']] },
        {
          grupp: 'Saffranssåsen',
          rader: [
            ['1 dl', 'lätt keso'],
            ['0,5 dl', 'mellanmjölk'],
            ['0,25 g', 'saffran (ett halvt paket)'],
            ['0,5 tsk', 'kycklingbuljongpulver'],
            ['1', 'vitlöksklyfta, pressad'],
            ['50 g', 'körsbärstomater eller spenat'],
          ],
        },
      ],
      not: 'Du kan välja kryddor själv, men vi rekommenderar salt, peppar och en skvätt citronsaft för en syrligare smak.',
      steg: [
        'Koka pastan i saltat vatten enligt anvisningarna på paketet. Spara 0,5 dl av pastavattnet innan du häller av det.',
        'Värm en stekpanna på medelvärme. Tillsätt vitlök, saffran och buljongpulver. Låt det fräsa i cirka 30 sekunder under omrörning, så att saffranssmaken utvecklas.',
        'Sänk till låg värme. Rör ner keso och mjölk och rör till en jämn, gul sås. Låt inte såsen stormkoka, då kan keson skära sig.',
        'Tillsätt pastan och spenaten eller tomaterna. Häll i lite av pastavattnet, så att såsen blir krämig och glansig.',
        'Ta pannan från plattan. Vänd ner räkorna och låt dem ligga i 1 minut, så att de blir genomvarma av restvärmen.',
        'Smaka av med salt, peppar och några droppar citronsaft.',
      ],
      naring: { per: 'Per portion', energi: '421 kcal', protein: '51 g', kolhydrater: '46 g', fett: '3,5 g', fiber: '2,5 g' },
    },
  ],
};
