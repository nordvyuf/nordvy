// Sidan "Arbete vi gjort" (/arbete): menyn, sidhuvudet vid scroll, inflygningen och Cal.com-knapparna.
// Samma beteende som på startsidan (home.js), utan startsidans egna delar.

import { bindBookingLinks } from './cal.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const head = $('#head');
const nav = $('#nav');
const burger = $('.burger');
const closeNav = () => {
  nav.classList.remove('open');
  burger.setAttribute('aria-expanded', 'false');
};
burger.addEventListener('click', () => burger.setAttribute('aria-expanded', String(nav.classList.toggle('open'))));
nav.addEventListener('click', (e) => e.target.closest('a') && closeNav());
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    closeNav();
    burger.focus();
  }
});

const solid = () => head.classList.toggle('solid', scrollY > 24);
addEventListener('scroll', solid, { passive: true });
solid();

if (!reduced) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
  );
  $$('.rv').forEach((el) => io.observe(el));
}

bindBookingLinks();
