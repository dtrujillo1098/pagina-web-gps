(() => {
  const mast = document.querySelector('.mast');
  const toggle = mast.querySelector('.mobile-toggle');
  function menu(open) {
    mast.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    toggle.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
  }
  toggle.addEventListener('click', () => menu(!mast.classList.contains('menu-open')));
  document.addEventListener('click', e => {
    if (!mast.contains(e.target) || e.target.closest('a')) menu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mast.classList.contains('menu-open')) { menu(false); toggle.focus(); }
  });
  const mq = matchMedia('(min-width:731px)');
  mq.addEventListener('change', () => menu(false));
  const compare = document.getElementById('comparativa');
  const openCompare = () => { compare.open = true; };
  if (location.hash === '#comparativa') openCompare();
  addEventListener('hashchange', () => { if (location.hash === '#comparativa') openCompare(); });
  for (const link of document.querySelectorAll('[data-compare]')) link.addEventListener('click', openCompare);
  const states = {
    pos: ['Ubicación en el mapa','El punto marca la última posición recibida del collar.'],
    ruta: ['Historial del paseo','La línea une los puntos por los que pasó la mascota.'],
    zona: ['Límite de la zona segura','El área marcada permite definir dónde se activan las alertas de entrada o salida.']
  };
  const buttons = Array.from(document.querySelectorAll('[data-mode]'));
  for (const btn of buttons) btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    document.getElementById('mapa').dataset.view = mode;
    document.getElementById('mode-title').textContent = states[mode][0];
    document.getElementById('mode-caption').textContent = states[mode][1];
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  });
})();
