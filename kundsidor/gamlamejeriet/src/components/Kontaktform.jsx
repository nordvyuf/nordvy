// Kontaktformuläret. I utkastet skickar det ingenting (DRAFT). Skarpt: samma mejlväg som Nordvys formulär
// eller ett färdigskrivet mejl till familjen, när de har bestämt sig.
import { useRef, useState } from 'react';
import { DRAFT, FAKTA } from '../data.js';
import { Input } from './ui/input.jsx';
import { Label } from './ui/label.jsx';
import { Button } from './ui/button.jsx';
import { nudge } from '../lib.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Kontaktform() {
  const [falt, setFalt] = useState({ namn: '', mejl: '', meddelande: '' });
  const [fel, setFel] = useState({});
  const [klar, setKlar] = useState('');
  const refs = { namn: useRef(null), mejl: useRef(null), meddelande: useRef(null) };

  const kolla = (k, v) => {
    if (k === 'namn') return v.trim() ? '' : 'Skriv ditt namn.';
    if (k === 'mejl') return !v.trim() ? 'Skriv din e-post, så att vi kan svara.' : EMAIL.test(v.trim()) ? '' : 'Adressen ser inte rätt ut.';
    return v.trim().length >= 5 ? '' : 'Skriv vad du undrar.';
  };
  const andra = (k) => (e) => {
    const v = e.target.value;
    setFalt((f) => ({ ...f, [k]: v }));
    if (fel[k]) setFel((f) => ({ ...f, [k]: kolla(k, v) }));
  };
  const skicka = (e) => {
    e.preventDefault();
    const nya = Object.fromEntries(Object.keys(falt).map((k) => [k, kolla(k, falt[k])]));
    setFel(nya);
    const forsta = Object.keys(nya).find((k) => nya[k]);
    if (forsta) {
      nudge(refs[forsta].current?.parentElement, 'r-fel');
      refs[forsta].current?.focus();
      return;
    }
    setKlar(DRAFT ? `Utkast: inget skickades. På den riktiga sidan kommer meddelandet till ${FAKTA.mejl}.` : 'Tack, meddelandet är skickat. Vi svarar så snart vi kan.');
  };

  return (
    <form onSubmit={skicka} noValidate className="grid gap-5">
      <h2 className="text-[30px]">Skriv till oss</h2>
      {[
        ['namn', 'Namn', 'text', 'name'],
        ['mejl', 'E-post', 'email', 'email'],
      ].map(([k, etikett, typ, auto]) => (
        <div key={k}>
          <Label htmlFor={`k-${k}`}>{etikett}</Label>
          <Input ref={refs[k]} id={`k-${k}`} type={typ} autoComplete={auto} value={falt[k]} onChange={andra(k)} aria-invalid={Boolean(fel[k])} aria-describedby={`k-${k}-fel`} />
          <p id={`k-${k}-fel`} className="falt-fel">{fel[k]}</p>
        </div>
      ))}
      <div>
        <Label htmlFor="k-meddelande">Meddelande</Label>
        <textarea
          ref={refs.meddelande}
          id="k-meddelande"
          rows={5}
          value={falt.meddelande}
          onChange={andra('meddelande')}
          aria-invalid={Boolean(fel.meddelande)}
          aria-describedby="k-meddelande-fel"
          className="ui w-full rounded-[3px] border border-svartgron/30 bg-white/70 px-3 py-2.5 text-[16px] hover:border-svartgron/60 focus-visible:border-oxblod aria-[invalid=true]:border-[#8a1e1e]"
        />
        <p id="k-meddelande-fel" className="falt-fel">{fel.meddelande}</p>
      </div>
      <Button type="submit" size="stor" className="justify-self-start">
        Skicka meddelandet
      </Button>
      <p className="ui r-klar text-[15px]" role="status">
        {klar}
      </p>
    </form>
  );
}
