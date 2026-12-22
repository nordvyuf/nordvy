// Så funkar det: rutan till vänster byggs vidare för varje steg man skrollar till.
const stage = document.querySelector('.stage');
const steps = [...document.querySelectorAll('.story-steps li')];
const line = matchMedia('(max-width: 860px)').matches ? 0.82 : 0.5;
// Räkna alltid fram steget, så att det blir rätt även när man hoppar eller rullar mycket snabbt.
const io = new IntersectionObserver(() => {
  const now = Math.max(0, steps.findLastIndex((step) => step.getBoundingClientRect().top < innerHeight * line));
  stage.dataset.step = now + 1;
  steps.forEach((step, i) => step.classList.toggle('on', i === now));
}, { rootMargin: line === 0.82 ? '0px 0px -18% 0px' : '0px 0px -50% 0px' });
steps.forEach((step) => io.observe(step));
document.querySelector('.story').classList.add('live');
