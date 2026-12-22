// Gemensamt för alla sidor: menyn, sidhuvudet vid scroll, inflygningen, Cal.com-knapparna
// och [data-go], avsnitt vars animation spelas en gång när de syns.

import { bindBookingLinks } from './cal.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const reduced = new URLSearchParams(location.search).has('utan-rorelse') || matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add(reduced ? 'still' : 'moving');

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
  const go = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('go');
      go.unobserve(target);
    }
  }, { threshold: 0.35 });
  $$('[data-go]').forEach((el) => {
    el.classList.add('wait');
    go.observe(el);
  });
}

bindBookingLinks();
