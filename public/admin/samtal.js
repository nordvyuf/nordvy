import { h } from './admin.js';
import { PRIS } from './ring-data.js';

export function webStatus(lead) {
  return lead.anteckning?.match(/^Webbkoll · ([^\n]+)/m)?.[1] || '';
}

// Säljaren väljer nästa fråga efter svaret. Påstå aldrig att en sida saknas.
export function pitch(lead) {
  const b = (lead.bransch || '').toLowerCase();
  if (/städ|flytt/.test(b)) return [
    'Om jag vill be om pris på en '+(b.includes('flytt')?'flytt':'städning')+', vad behöver ni veta för att kunna svara direkt?',
    'Vilken uppgift saknas oftast när ni får en förfrågan?',
    'Vi kan låta kunden ange ort, antal kvadratmeter och datum på hemsidan. Då får ni underlaget direkt och slipper fråga efter samma saker varje gång.',
    'Ska vi visa hur en sådan prisförfrågan kan se ut i mobilen?'];
  if (/fris|barber|nag|fotvård|hundtrim|skönhet/.test(b)) return [
    'Om jag vill boka en första tid hos er ikväll, var ser jag vad behandlingen kostar och hur jag bokar?',
    'Vilken fråga om pris eller behandling får ni oftast när ni redan har en kund i stolen?',
    'Vi kan samla behandlingar, priser och en tydlig bokningsknapp på mobilen. Har ni redan en bokningsapp kan vi länka direkt dit.',
    'Vilken behandling ska vi visa först i utkastet?'];
  if (/bil|däck|motor/.test(b)) return [
    'Säg att min bil börjar låta konstigt ikväll. Hur kan jag beskriva felet för er redan idag så ni kan svara imorgon?',
    'När ni ringer tillbaka, vilka uppgifter måste ni nästan alltid fråga efter?',
    'Vi kan visa vilka jobb ni tar och låta kunden beskriva problemet och lämna sitt nummer. Då har ni en konkret fråga när ni ringer upp.',
    'Vilken tjänst vill ni helst få fler förfrågningar om?'];
  if (/pizza|bageri|blomster/.test(b)) {
    const food=b.includes('pizza');
    return [food?'Om jag söker er från mobilen just nu, hur hittar jag rätt meny och dagens priser?':'Om jag vill beställa något till helgen, var ser jag vad ni erbjuder och hur långt i förväg jag behöver beställa?',
      'Vad brukar folk ändå behöva ringa och fråga om?',
      food?'Vi kan lägga menyn, öppettider och en ringknapp på samma mobilsida. Kunden slipper leta bland gamla bilder.':'Vi kan visa sortiment, beställningstider och hur man beställer på en sida som ni kan länka till från era sociala medier.',
      'Vad vill ni att en ny kund ska se direkt?'];
  }
  return [
    'Om en kund får ert namn på rekommendation ikväll, hur ser den personen vilka jobb ni tar och hur man ber om pris?',
    'Vad behöver ni veta innan ni kan avgöra om jobbet passar er?',
    'Vi kan visa tidigare jobb och var ni arbetar. Ett kort formulär kan be kunden om ort, önskat datum och vad som behöver göras redan från början.',
    'Vilken typ av jobb ska vi lyfta fram i utkastet?'];
}

export function callGuide(lead, name='[namn]') {
  const status=webStatus(lead);
  if (!status) return null;
  if (status.startsWith('Pausa')) return h('p',{class:'note-warn'},status);
  const [question,follow,solution,example]=pitch(lead);
  const known=status==='Egen hemsida hittad';
  const topic = /bil|motor|däck/i.test(lead.bransch) ? 'när ni står mitt i ett jobb'
    : /fris|nag|fotvård|barber|hundtrim/i.test(lead.bransch) ? 'när ni är upptagna med en kund'
    : 'efter stängning';
  const para=(title,body)=>h('p',{},h('b',{},title+' '),body);
  return h('div',{class:'call-guide'},
    h('span',{class:'web-result'},status),
    h('blockquote',{class:'say'},h('span',{class:'say-label'},'Öppning'),
      'Hej, det är '+name+' från Nordvy UF. Vi bygger hemsidor som hjälper kunder att få svar '+topic+'. Har du 20 sekunder för en fråga?',
      h('span',{class:'say-label'},'Om de har tid'),
      known?'Jag såg att ni har en hemsida. Vad behöver kunder fortfarande ringa om efter att de varit inne på den?':question),
    h('details',{},h('summary',{},'Fortsätt samtalet'),
      para('Lyssna.',follow),
      para('Om de beskriver ett problem.',solution),
      para('Föreslå ett nästa steg.','Vill ni se ett gratis utkast innan ni bestämmer er? '+example),
      para('Vid intresse.','Får jag skicka länken till vår korta intervju? När den är klar tar vi fram utkastet inom två vardagar. En färdig hemsida kostar pengar.')),
    h('details',{},h('summary',{},'Vanliga svar'),
      para('Vi har redan en sida.','Bra, då behöver ni kanske inget nytt. Är det något ni önskar att besökarna kunde göra där idag?'),
      para('Vi kör Instagram.','Då kan vi behålla det. Vad skulle ni vilja att kunden hittar med ett enda klick från er profil?'),
      para('Vi har fullt upp.','Då är fler kunder kanske fel mål. Är det någon återkommande fråga ni gärna skulle slippa svara på?'),
      para('Vad kostar det?','Utkastet är gratis. '+PRIS+' Ni betalar först när sidan har varit live i 7 dagar.'),
      para('Nej tack.','Tack för att du tog dig tid. Ha en fin dag! Avsluta och markera Nej tack.')));
}
