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
  const cases = {
    carro: {
      pos: ['El carro estacionado', 'El punto indica dónde quedó el carro al terminar el viaje.'],
      ruta: ['El viaje de ida', 'La línea une las posiciones registradas desde la salida hasta el estacionamiento.'],
      zona: ['El área de estacionamiento', 'El perímetro ilustra dónde se podría configurar un aviso al entrar o salir.']
    },
    familia: {
      pos: ['Un punto de encuentro', 'En este ejemplo, la familia comparte la ubicación durante el regreso del colegio.'],
      ruta: ['La vuelta a casa', 'La línea representa el trayecto que la familia acordó compartir.'],
      zona: ['La llegada a casa', 'El perímetro ilustra el área elegida para un aviso de llegada.']
    },
    empresa: {
      pos: ['La unidad de reparto', 'El punto muestra la posición de un vehículo de la empresa durante una entrega.'],
      ruta: ['La ruta de reparto', 'La línea conecta la salida del depósito con una parada de la ruta.'],
      zona: ['El área de carga', 'El perímetro marca la zona del depósito para ilustrar un aviso de entrada o salida.']
    },
    mascota: {
      pos: ['La posición del collar', 'El punto marca la última ubicación recibida del localizador de la mascota.'],
      ruta: ['El paseo por el parque', 'La línea une los puntos por los que pasó la mascota durante el paseo.'],
      zona: ['La zona segura', 'El perímetro muestra la zona de casa donde se podrían configurar avisos de entrada o salida.']
    }
  };
  const select = document.getElementById('escenario');
  const map = document.getElementById('mapa');
  const buttons = Array.from(document.querySelectorAll('[data-mode]'));
  const shapes = {
    carro: [322,101, 'M116 184c18-4 33-17 55-34 23-18 38-14 49-17 26-7 34-26 54-25 11 1 28 10 48-7',116,184,311,111,92,58],
    familia: [210,134, 'M131 72c11 10 19 28 22 45 4 16 12 28 22 31s20-3 35-14',131,72,209,134,52,38],
    empresa: [387,127, 'M180 157c27-26 43-25 81-38s44-25 66-22 41 23 60 30',180,157,177,155,62,37],
    mascota: [148,142, 'M73 176c17-20 35-21 44-17s22 8 32-2c9-7 6-11-1-15',73,176,137,142,62,47]
  };
  function render(mode) {
    const key = select.value;
    const [x,y,d,ox,oy,cx,cy,rx,ry] = shapes[key];
    map.dataset.view = mode;
    map.dataset.scenarioView = key;
    map.querySelector('.map-marker').setAttribute('transform', 'translate('+x+' '+y+')');
    map.querySelectorAll('.route-layer path').forEach(p=>p.setAttribute('d', d));
    const origin=map.querySelector('.route-layer circle'), zone=map.querySelector('.zone-layer ellipse');
    origin.setAttribute('cx', ox);origin.setAttribute('cy', oy);
    Object.entries({cx,cy,rx,ry}).forEach(([attr,val])=>zone.setAttribute(attr,val));
    document.getElementById('mode-title').textContent = cases[key][mode][0];
    document.getElementById('mode-caption').textContent = cases[key][mode][1];
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  }
  select.addEventListener('change', () => render(map.dataset.view));
  for (const b of buttons) b.addEventListener('click', () => render(b.dataset.mode));
  document.querySelectorAll('[data-scenario]').forEach(link => link.addEventListener('click', () => {
    select.value = link.dataset.scenario; render('pos');
  }));
  render('pos');
})();
