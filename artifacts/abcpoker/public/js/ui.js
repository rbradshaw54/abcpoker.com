// Site-wide touches: the eye button on password boxes, and room for the top menu.
{
const EYE = '<path d="M2 12c5-8.5 15-8.5 20 0-5 8.5-15 8.5-20 0Z"/><circle cx="12" cy="12" r="3"/>';
const icon = shown => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${EYE}${shown ? '<path d="M4 20 20 4"/>' : ''}</svg>`;

function addEyes() {
  document.querySelectorAll('#app input[type="password"]:not([data-eye])').forEach(input => {
    input.dataset.eye = '1';
    const wrap = document.createElement('span'), eye = document.createElement('button');
    wrap.className = 'pw';
    eye.type = 'button'; eye.className = 'eye';
    const show = on => {
      input.type = on ? 'text' : 'password';
      eye.innerHTML = icon(on);
      eye.setAttribute('aria-label', on ? 'Hide password' : 'Show password');
      eye.setAttribute('aria-pressed', on);
    };
    eye.addEventListener('click', () => show(input.type === 'password'));
    show(false);
    input.before(wrap); wrap.append(input, eye);
    // Hide it again when the form is sent.
    input.form?.addEventListener('submit', () => show(false));
  });
}
new MutationObserver(addEyes).observe(document.getElementById('app'), { childList: true, subtree: true });
addEyes();

// The menu stays at the top, so anything the page scrolls to has to stop below it.
const head = document.querySelector('.head');
new ResizeObserver(() => { document.documentElement.style.scrollPaddingTop = head.offsetHeight + 8 + 'px'; }).observe(head);
}
