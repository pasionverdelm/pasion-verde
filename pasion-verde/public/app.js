const search=document.querySelector('#search'), category=document.querySelector('#category');function filter(){const q=(search?.value||'').toLocaleLowerCase('es');const c=category?.value||'';let count=0;document.querySelectorAll('[data-story]').forEach(el=>{el.hidden=!(el.dataset.story.includes(q)&&(!c||el.dataset.category===c));if(!el.hidden)count++});const empty=document.querySelector('#no-results');if(empty)empty.hidden=count>0}search?.addEventListener('input',filter);category?.addEventListener('change',filter);document.querySelectorAll('[data-filter]').forEach(a=>a.addEventListener('click',()=>{if(category){category.value=a.dataset.filter;filter()}}));document.querySelectorAll('[data-share]').forEach(a=>{const u=encodeURIComponent(location.href),t=encodeURIComponent(document.title);a.href=a.dataset.share==='whatsapp'?`https://wa.me/?text=${t}%20${u}`:`https://www.facebook.com/sharer/sharer.php?u=${u}`});
// Site navigation, responsive menu and progressive page interactions.
(() => {
  const header = document.querySelector('.site-header');
  const menu = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#main-nav');
  const top = document.querySelector('.back-top');
  const normalized = path => path.replace(/\/+$/, '') || '/';
  const current = normalized(location.pathname);
  nav?.querySelectorAll('a').forEach(link => {
    const route = normalized(new URL(link.href).pathname);
    if (route === current || (route !== '/' && current.startsWith(route + '/'))) {
      link.setAttribute('aria-current', 'page');
    }
  });
  function closeMenu() {
    menu?.setAttribute('aria-expanded', 'false');
    nav?.classList.remove('is-open');
    const label = menu?.querySelector('.sr');
    if (label) label.textContent = 'Abrir menú';
  }
  menu?.addEventListener('click', () => {
    const opening = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(opening));
    nav?.classList.toggle('is-open', opening);
    const label = menu.querySelector('.sr');
    if (label) label.textContent = opening ? 'Cerrar menú' : 'Abrir menú';
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
      closeMenu(); menu.focus();
    }
  });
  document.addEventListener('click', event => {
    if (header && !header.contains(event.target)) closeMenu();
  });
  nav?.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  matchMedia('(min-width: 901px)').addEventListener('change', closeMenu);
  const sections = [...document.querySelectorAll('.game-detail')];
  sections.forEach(section => section.addEventListener('toggle', () => {
    if (section.open) sections.forEach(other => { if (other !== section) other.open = false; });
  }));
  function onScroll() {
    header?.classList.toggle('is-scrolled', scrollY > 15);
    if (top) top.hidden = scrollY < 650;
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  top?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    document.querySelector('.brand')?.focus({ preventScroll: true });
  });
})();
