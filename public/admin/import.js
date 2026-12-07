// Import av leads från CSV: förhandsvisning med kolumnval, sedan bekräftelse.
import { api, h, $, set, shell, toast, KALLA_TEXT } from './admin.js';

const FIELD_TEXT = {
  foretag: 'Företag', bolagsform: 'Bolagsform', bransch: 'Bransch', ort: 'Ort', telefon: 'Telefon', epost: 'E-post',
  webb_social: 'Webb/sociala', kalla: 'Källa', tipsad_av: 'Tipsad av', poang: 'Poäng', agare: 'Ägare', status: 'Status',
  nasta_steg: 'Nästa steg', nasta_datum: 'Nästa datum', anteckning: 'Anteckning',
};
const TYP_TEXT = { ny: 'Ny', dublett: 'Dubblett', sparr: 'Spärrad', ogiltig: 'Fel' };
let mapping = null;

function fill(select, list, selected = '') {
  select.replaceChildren(...list.map(([v, label]) => {
    const o = h('option', { value: v }, label);
    if (v === selected) o.selected = true;
    return o;
  }));
}

const payload = () => ({ csv: $('#csv').value, kalla: $('#kalla').value, agare: $('#agare').value, mapping: mapping || undefined });

function render(data) {
  const box = $('#preview');
  const mapRows = data.rubriker.map((head, i) => {
    const s = h('select', { 'aria-label': `Fält för kolumnen ${head}` });
    fill(s, [['', '(hoppa över)'], ...data.falt.map((f) => [f, FIELD_TEXT[f] || f])], data.mapping[i] || '');
    s.addEventListener('change', () => {
      mapping = [...box.querySelectorAll('.mapping select')].map((x) => x.value);
      preview();
    });
    return h('div', {}, h('span', {}, head || `Kolumn ${i + 1}`), s);
  });
  const sum = data.summa;
  const rows = data.rader.slice(0, 300).map((r) =>
    h('tr', { class: `t-${r.typ}` }, h('td', {}, r.rad), h('td', {}, TYP_TEXT[r.typ]), h('td', {}, r.lead.foretag || ''), h('td', {}, r.lead.ort || ''), h('td', {}, r.lead.telefon || ''), h('td', {}, r.info)),
  );
  const go = h('button', { type: 'button', class: 'primary', disabled: !sum.ny }, sum.ny ? `Importera ${sum.ny} ${sum.ny === 1 ? 'ny' : 'nya'}` : 'Inget nytt att importera');
  go.addEventListener('click', commit);
  set(box,
    h('section', {}, h('h2', {}, 'Kolumner'), h('p', { class: 'muted', style: 'margin-bottom:.5rem' }, 'Kontrollera vilken kolumn som är vad.'), h('div', { class: 'mapping' }, mapRows)),
    data.error
      ? h('section', {}, h('p', { class: 'note-bad' }, data.error))
      : h(
          'section',
          {},
          h('h2', {}, 'Förhandsvisning'),
          h('div', { class: 'sum', style: 'margin-bottom:.75rem' }, h('span', { class: 'st st-ok' }, `${sum.ny} ${sum.ny === 1 ? 'ny' : 'nya'}`), h('span', { class: 'st' }, `${sum.dublett} dubbletter`), h('span', { class: 'st st-bad' }, `${sum.sparr} spärrade`), h('span', { class: 'st st-bad' }, `${sum.ogiltig} med fel`)),
          h('p', { class: 'muted', style: 'margin-bottom:.75rem' }, 'Bara nya rader sparas. Dubbletter och de som har sagt nej tack hoppas över.'),
          h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Rad', 'Blir', 'Företag', 'Ort', 'Telefon', 'Info'].map((t) => h('th', {}, t)))), h('tbody', {}, rows))),
          data.rader.length > 300 ? h('p', { class: 'muted' }, `Visar 300 av ${data.rader.length} rader.`) : null,
          h('div', { style: 'margin-top:1rem' }, go),
        ),
  );
}

async function preview() {
  try {
    render(await api('import/preview', { method: 'POST', body: payload() }));
  } catch (e) {
    if (e.data?.rubriker) render(e.data);
    else toast(e.message, true);
  }
}

async function commit(ev) {
  ev.currentTarget.disabled = true;
  try {
    const data = await api('import/commit', { method: 'POST', body: payload() });
    $('#preview').replaceChildren(h('p', { class: 'note-ok' }, `${data.sparade} leads är importerade.`), h('p', { style: 'margin-top:1rem' }, h('a', { class: 'btn', href: '/admin/leads' }, 'Till leads')));
    mapping = null;
  } catch (e) {
    toast(e.message, true);
    ev.currentTarget.disabled = false;
  }
}

async function start() {
  let t;
  try {
    t = await shell('/admin/leads');
  } catch {
    return;
  }
  fill($('#kalla'), Object.entries(KALLA_TEXT), 'lista1');
  fill($('#agare'), [['', 'Ingen'], ...t.team.map((n) => [n, n])]);
  $('#file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 600_000) return toast('Filen är för stor.', true);
    // UTF-8 i första hand. Excel sparar ibland "CSV (semikolonavgränsad)" i Windows-1252, och då blir å, ä och ö fel.
    const bytes = await file.arrayBuffer();
    try {
      $('#csv').value = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      $('#csv').value = new TextDecoder('windows-1252').decode(bytes);
      toast('Filen var inte UTF-8. Jag läste den som Windows-1252 – kontrollera å, ä och ö.');
    }
    mapping = null;
  });
  $('#csv').addEventListener('input', () => (mapping = null));
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    preview();
  });
}

start();
