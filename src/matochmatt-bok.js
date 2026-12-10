// Mät & Mätts online-kokbok (The Macro Book), exempelversion.
//
// Repot är publikt, så hela boken får inte ligga här. Den här filen innehåller bara receptet som
// redan visas på startsidan. Den riktiga boken (25 recept) ligger i KV under nyckeln "bok" och
// visas bara via API:et för godkända köpare. Formatet är detsamma som här.
// Källan till KV-boken ligger i Nordvys valv (Media/kunder/matochmatt/bok.json), inte i repot.

export const EXEMPELBOK = {
  "titel": "The Macro Book",
  "exempel": true,
  "recept": [
    {
      "id": "saffranspasta",
      "namn": "Saffranspasta med räkor",
      "kategori": "protein",
      "beskrivning": "En krämig och smakrik pasta med saffran, räkor och en proteinrik sås baserad på keso.",
      "portioner": "1",
      "tid": "cirka 20 minuter",
      "bild": "saffranspasta.webp",
      "ingredienser": [
        {
          "grupp": "",
          "rader": [
            [
              "50 g",
              "valfri pasta"
            ],
            [
              "150 g",
              "skalade räkor"
            ]
          ]
        },
        {
          "grupp": "Saffranssåsen",
          "rader": [
            [
              "1 dl",
              "lätt keso"
            ],
            [
              "0,5 dl",
              "mellanmjölk"
            ],
            [
              "0,25 g",
              "saffran (ett halvt paket)"
            ],
            [
              "0,5 tsk",
              "kycklingbuljong pulver"
            ],
            [
              "1",
              "vitlöksklyfta pressad"
            ],
            [
              "50 g",
              "körsbärstomater eller spenat"
            ],
            [
              "",
              "Salt, peppar och citronsaft efter smak"
            ]
          ]
        }
      ],
      "steg": [
        "Koka pastan i saltat vatten enligt anvisningarna på paketet. Spara 0,5 dl av pastavattnet innan du häller av det.",
        "Värm upp en stekpanna på medelvärme. Tillsätt pressad vitlök, saffran och buljongpulver. Låt det fräsa i cirka 30 sekunder under omrörning så att saffranssmaken utvecklas ordentligt.",
        "Sänk till låg värme. Rör ner keso och mjölk i pannan. Rör om till en jämn, gul sås. Viktigt: Låt inte såsen stormkoka, då kan keson skära sig.",
        "Tillsätt den kokta pastan och spenaten/tomaterna i såsen. Häll i lite av det sparade pastavattnet för att få såsen riktigt krämig och glansig.",
        "Ta pannan helt från plattan (eller stäng av värmen helt). Vänd ner de 150 g skalade räkorna i den varma pastan. Låt dem bara ligga med i 1 minut så att de blir genomvarma av restvärmen.",
        "Smaka av med lite salt, peppar och några droppar citronsaft för att lyfta smaken."
      ],
      "naring": {
        "energi": "421 kcal",
        "protein": "51 g",
        "kolhydrater": "46 g",
        "fett": "3,5 g",
        "fiber": "2,5 g",
        "per": "Per portion"
      }
    }
  ]
};
