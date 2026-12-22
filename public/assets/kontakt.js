// Kontaktsidan: formuläret, och paketet som man valde på prissidan.
const $ = (s, r = document) => r.querySelector(s);

const form = $('#contact-form');
const status = $('#contact-status');

function mailFallback(text) {
  const body = encodeURIComponent(
    `Namn: ${form.name.value}\nFöretag: ${form.company.value}\nTelefon: ${form.phone.value}\nPaket: ${form.package.value}\n\n${form.message.value}`,
  );
  const a = document.createElement('a');
  a.href = `mailto:Nordvyuf@gmail.com?subject=${encodeURIComponent('Förfrågan via nordvy')}&body=${body}`;
  a.textContent = 'Öppna ett färdigt mejl';
  status.replaceChildren(`${text} `, a, '.');
  status.classList.add('bad');
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  status.replaceChildren();
  status.classList.remove('bad');
  const checks = [
    ['name', 'Skriv ditt namn.', (v) => v.length > 0],
    ['email', 'Skriv en giltig e-postadress.', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)],
    ['message', 'Skriv några rader om vad du behöver.', (v) => v.length > 0],
  ];
  let firstBad = null;
  for (const [id, message, ok] of checks) {
    const input = $(`#f-${id}`);
    const bad = !ok(input.value.trim());
    input.setAttribute('aria-invalid', String(bad));
    $(`#e-${id}`).textContent = bad ? message : '';
    if (bad && !firstBad) firstBad = input;
  }
  if (firstBad) return firstBad.focus();

  const button = $('button[type=submit]', form);
  button.disabled = true;
  status.textContent = 'Skickar…';
  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const result = await response.json().catch(() => ({}));
    if (response.ok && result.ok) {
      status.textContent = 'Tack! Vi har tagit emot ditt meddelande och hör av oss.';
      form.reset();
    } else {
      mailFallback('Det gick inte att skicka just nu, så inget har skickats.');
    }
  } catch {
    mailFallback('Det gick inte att skicka just nu, så inget har skickats.');
  } finally {
    button.disabled = false;
  }
});

// Från prissidan kommer valt paket och valda tillägg i adressen. Kunden kan ändra allt innan det skickas.
const query = new URLSearchParams(location.search);
const wanted = [...form.package.options].find((o) => o.text === query.get('paket'));
if (wanted) form.package.value = wanted.value;
const extras = (query.get('tillagg') || '').slice(0, 300);
if (extras && !form.message.value) form.message.value = 'Jag vill också ha: ' + extras + '.\n\n';
