// Общие элементы сайта: раскрытие мобильного меню и возврат наверх.
const siteHeader = document.querySelector('header');
const menuButton = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('#main-nav');

menuButton.hidden = false;
siteHeader.classList.add('menu-ready');

function closeMenu() {
  siteHeader.classList.remove('menu-open');
  menuButton.setAttribute('aria-expanded', 'false');
}

menuButton.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  siteHeader.classList.toggle('menu-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
});

mainNav.addEventListener('click', event => {
  if (event.target.closest('a')) closeMenu();
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && siteHeader.classList.contains('menu-open')) {
    closeMenu();
    menuButton.focus();
  }
});

document.addEventListener('click', event => {
  if (!siteHeader.contains(event.target)) closeMenu();
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 700) closeMenu();
});

// Ссылка работает и без JavaScript; при активации также возвращаем фокус.
document.querySelector('.back-to-top').addEventListener('click', () => {
  closeMenu();
  document.querySelector('.site-name').focus({ preventScroll: true });
});
