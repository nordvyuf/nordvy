// Om oss: orden tänds i den takt man läser.
const copy = document.querySelector('.words');
const words = copy.textContent.trim().split(/\s+/);
copy.replaceChildren(...words.flatMap((word, i) => {
  const span = document.createElement('span');
  span.textContent = word;
  span.style.setProperty('--from', (12 + (i * 40) / words.length) + '%');
  return [span, ' '];
}));
