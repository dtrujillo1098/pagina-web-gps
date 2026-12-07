function coordinatesFor(option) {
  const format = value => Math.abs(Number(value)).toFixed(4).replace('.', ',');
  return format(option.dataset.lat) + '° N · ' + format(option.dataset.lon) + '° O';
}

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
  const select = document.getElementById('escenario');
  const map = document.getElementById('mapa');
  const phone = map.closest('.map-wrap');
  const deviceCount = phone.querySelector('.device-count');
  const restoreDevices = phone.querySelector('#restore-devices');
  const buttons = Array.from(document.querySelectorAll('[data-mode]'));
  const points = map.querySelector('.map-points');
  const camera = map.querySelector('.map-camera');
  const routeTab = document.querySelector('[data-mode="ruta"]');
  const routeLayer = map.querySelector('.route-layer');
  const routeLine = routeLayer.querySelector('.route-line');
  const pauseButton = document.getElementById('route-pause');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let routePlayback = null;
  // Web Mercator bounds of the local IDECA basemap, rendered on a 360 × 430 map.
  const mercatorY = lat => Math.asinh(Math.tan(Number(lat) * Math.PI / 180)) * 180 / Math.PI;
  function mapPosition(option) {
    return {
      x: (Number(option.dataset.lon) + 74.164) * 360 / 0.13,
      y: 215 - (mercatorY(option.dataset.lat) - mercatorY(4.671)) * 360 / 0.13
    };
  }
  // Illustrative journeys in map units, ending at the selected device.
  const routes = {
    carro: 'M-38,30 l8,-26 10,-4 20,0', familia: 'M-34,16 l7,-17 22,8 5,-7',
    mascota: 'M-16,12 q-13,-7 -7,-15 t18,-3 l5,6', empresa: 'M-30,21 l12,-10 -5,-7 23,-4',
    bus: 'M-19,-31 l9,15 5,7 5,9', moto: 'M-39,5 l21,2 18,-7', carga: 'M25,-22 l-7,15 -12,-1 -6,8'
  };
  const markers = new Map();
  for (const option of select.options) {
    const {x, y} = mapPosition(option);
    const anchor = document.createElement('div');
    anchor.className = 'device-anchor';
    anchor.dataset.device = option.value;
    anchor.style.left = (x / 360 * 100) + '%';
    anchor.style.top = (y / 430 * 100) + '%';
    if (x < 72) anchor.classList.add('near-left');
    if (x > 288) anchor.classList.add('near-right');
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = 'device-pin';
    marker.dataset.device = option.value;
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('class', 'ico');
    icon.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(icon.namespaceURI, 'use');
    use.setAttribute('href', '#' + option.dataset.icon);
    icon.append(use);
    const label = document.createElement('span');
    label.textContent = option.dataset.label;
    const place = document.createElement('small');
    place.className = 'device-place';
    place.textContent = option.dataset.place;
    marker.append(icon, label, place);
    marker.setAttribute('aria-label', option.dataset.label + ', ' + option.dataset.place);
    marker.addEventListener('click', () => zoomToDevice(option.value));
    const viewRoute = document.createElement('button');
    viewRoute.type = 'button';
    viewRoute.className = 'device-route';
    viewRoute.textContent = 'Ver recorrido';
    viewRoute.setAttribute('aria-controls', 'mapa');
    viewRoute.addEventListener('click', () => {
      playRoute();
      routeTab.focus({preventScroll: true});
    });
    anchor.append(marker, viewRoute);
    points.append(anchor);
    markers.set(option.value, marker);
  }
  const nameForm = document.getElementById('name-form');
  const nameInput = document.getElementById('device-name');
  const notice = document.getElementById('device-notice');
  const callButton = document.getElementById('call-demo');

  function selectedName() {
    return select.selectedOptions[0].textContent;
  }

  function updatePlaybackControls() {
    const state = routePlayback?.playState;
    pauseButton.disabled = state !== 'running' && state !== 'paused';
    pauseButton.textContent = state === 'paused' ? 'Continuar' : 'Pausar';
  }

  function render(mode) {
    if (routePlayback) {
      routePlayback.onfinish = null;
      routePlayback.cancel();
      routePlayback = null;
    }
    updatePlaybackControls();
    const key = select.value;
    const option = select.selectedOptions[0];
    const {x, y} = mapPosition(option);
    map.dataset.view = mode;
    map.dataset.scenarioView = key;
    const zoomed = map.classList.contains('is-zoomed');
    for (const device of select.options) {
      const marker = markers.get(device.value);
      const selected = device.value === key;
      marker.setAttribute('aria-pressed', String(selected));
      const anchor = marker.parentElement;
      anchor.hidden = device.disabled || (zoomed && !selected);
      anchor.classList.toggle('map-callout', zoomed && mode === 'pos' && selected);
    }
    const translate = 'translate(' + x + ' ' + y + ')';
    map.querySelector('.zone-layer').setAttribute('transform', translate);
    let focusX = x;
    let focusY = y;
    if (mode === 'ruta') {
      routeLayer.setAttribute('transform', translate);
      for (const path of routeLayer.querySelectorAll('path')) path.setAttribute('d', routes[key]);
      const start = routeLine.getPointAtLength(0);
      const origin = routeLayer.querySelector('.route-origin');
      origin.setAttribute('cx', start.x);
      origin.setAttribute('cy', start.y);
      const bounds = routeLine.getBBox();
      focusX += bounds.x + bounds.width / 2;
      focusY += bounds.y + bounds.height / 2;
    }
    camera.style.setProperty('--focus-x', (-focusX / 360 * 100) + '%');
    camera.style.setProperty('--focus-y', (-focusY / 430 * 100) + '%');
    document.getElementById('mode-title').textContent = option.dataset.label + ' · ' + option.dataset.place;
    const captions = {
      pos: option.dataset.note,
      ruta: 'Recorrido de ejemplo. El círculo blanco marca la salida y el punto verde, la llegada.',
      zona: 'El contorno marca la zona de ejemplo de este dispositivo.'
    };
    document.getElementById('mode-caption').textContent = captions[mode];
    document.getElementById('map-coordinates').textContent = coordinatesFor(option);
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  }

  function playRoute() {
    render('ruta');
    const destination = mapPosition(select.selectedOptions[0]);
    const anchor = markers.get(select.value).parentElement;
    const length = routeLine.getTotalLength();
    // Follow the displayed SVG path at equal distances, including its curves.
    const stepped = reducedMotion.matches;
    const segments = stepped ? 4 : Math.ceil(length * 2);
    const frames = Array.from({length: segments + 1}, (_, index) => {
      const point = routeLine.getPointAtLength(length * index / segments);
      return {
        left: ((destination.x + point.x) / 360 * 100) + '%',
        top: ((destination.y + point.y) / 430 * 100) + '%',
        easing: stepped ? 'steps(1, end)' : 'linear'
      };
    });
    // The marker rests at its original destination when playback ends or is cancelled.
    routePlayback = anchor.animate(frames, {
      delay: 350,
      duration: stepped ? 2000 : 4000,
      fill: 'backwards'
    });
    routePlayback.onfinish = updatePlaybackControls;
    updatePlaybackControls();
  }
  pauseButton.addEventListener('click', () => {
    if (routePlayback?.playState === 'running') routePlayback.pause();
    else if (routePlayback?.playState === 'paused') routePlayback.play();
    updatePlaybackControls();
  });
  document.getElementById('route-restart').addEventListener('click', playRoute);

  function resetDevice() {
    nameInput.value = selectedName();
    nameInput.setCustomValidity('');
    nameForm.closest('details').open = false;
    notice.textContent = '';
    render('pos');
  }

  function zoomToDevice(device) {
    select.value = device;
    map.classList.add('is-zoomed');
    resetDevice();
    markers.get(device).focus({preventScroll: true});
  }

  function setDeviceFilter(devices = null) {
    for (const option of select.options) {
      const excluded = devices !== null && !devices.includes(option.value);
      option.disabled = excluded;
      option.hidden = excluded;
    }
    const count = devices?.length ?? select.length;
    deviceCount.textContent = count === 1 ? '1 dispositivo' : count + ' dispositivos';
    restoreDevices.hidden = devices === null;
  }

  function scrollToPhone() {
    const availableHeight = document.documentElement.clientHeight - mast.offsetHeight - 24;
    const destination = phone.offsetHeight <= availableHeight ? phone : map.querySelector('.city-map');
    destination.scrollIntoView({block: 'center'});
  }

  function previewDevices(devices) {
    setDeviceFilter(devices);
    if (devices) select.value = devices[0];
    map.classList.remove('is-zoomed');
    resetDevice();
    markers.get(select.value).focus({preventScroll: true});
    scrollToPhone();
  }

  for (const button of document.querySelectorAll('[data-preview-devices]')) {
    button.addEventListener('click', () => previewDevices(button.dataset.previewDevices.split(' ')));
  }
  restoreDevices.addEventListener('click', () => previewDevices(null));
  select.addEventListener('change', resetDevice);
  function showAllDevices() {
    map.classList.remove('is-zoomed');
    render(map.dataset.view);
    markers.get(select.value).focus({preventScroll: true});
  }
  map.querySelector('.map-overview').addEventListener('click', showAllDevices);
  phone.addEventListener('keydown', event => {
    if (event.key === 'Escape' && map.classList.contains('is-zoomed')) showAllDevices();
  });
  nameInput.addEventListener('input', () => nameInput.setCustomValidity(''));
  nameForm.addEventListener('submit', event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.setCustomValidity('Escribe un nombre para el dispositivo.');
      nameInput.reportValidity();
      return;
    }
    const option = select.selectedOptions[0];
    option.textContent = name;
    option.dataset.label = name;
    const marker = markers.get(option.value);
    marker.querySelector('span').textContent = name;
    marker.setAttribute('aria-label', name + ', ' + option.dataset.place);
    resetDevice();
    notice.textContent = 'Nombre guardado en esta demo: ' + name + '.';
    select.focus();
  });
  callButton.addEventListener('click', () => {
    notice.textContent = 'Simulación de llamada a ' + selectedName() + '. La llamada real requiere un equipo y un plan con voz.';
  });
  for (const button of buttons) {
    button.addEventListener('click', button === routeTab ? playRoute : () => render(button.dataset.mode));
  }
  document.querySelectorAll('[data-scenario]').forEach(link => link.addEventListener('click', () => {
    setDeviceFilter();
    map.classList.remove('is-zoomed');
    select.value = link.dataset.scenario; resetDevice();
  }));
  resetDevice();

  const platformButtons = Array.from(document.querySelectorAll('[data-os]'));
  function showGuide(key) {
    for (const button of platformButtons) {
      const active = button.dataset.os === key;
      button.setAttribute('aria-pressed', String(active));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
    }
  }
  for (const button of platformButtons) {
    button.addEventListener('click', () => showGuide(button.dataset.os));
  }
  showGuide('android');

  initBanner(device => {
    setDeviceFilter();
    zoomToDevice(device);
    scrollToPhone();
  });
})();

function initBanner(viewDeviceOnMap) {
  const hero = document.querySelector('.hero');
  const photo = hero.querySelector('.hero-photo');
  const overlay = hero.querySelector('.scene-overlay');
  const pins = Array.from(overlay.querySelectorAll('.scene-pin'));
  const busPin = overlay.querySelector('[data-key="bus"]');
  const busStem = busPin.querySelector('.bus-stem');
  const carLabel = overlay.querySelector('[data-key="carro"] .pin-face');
  const dogPin = overlay.querySelector('[data-key="perro"]');
  const card = document.getElementById('scene-info');
  const close = document.getElementById('scene-close');
  const viewMap = document.getElementById('scene-map');
  let activePin = null;

  // Face bounds on the original Bogotá photo, in percentages of its full frame.
  const faceBounds = [[62.8,48.1,67.2,57.4], [85.1,69.7,90.1,79.7], [70.2,39.1,75,49.4]];
  let faces = [];

  function placeCard() {
    if (!activePin) return;
    if (matchMedia('(max-width: 960px)').matches) {
      card.style.removeProperty('left');
      card.style.removeProperty('top');
      return;
    }
    const origin = overlay.getBoundingClientRect();
    const pin = activePin.getBoundingClientRect();
    const cx = (pin.left + pin.right) / 2;
    const cy = (pin.top + pin.bottom) / 2;
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const gap = 10;
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    const obstacles = [
      ...faces.map(r => new DOMRect(origin.left + r.x, origin.top + r.y, r.width, r.height)),
      ...pins.map(button => button.getBoundingClientRect()),
      busStem.getBoundingClientRect()
    ];
    for (const el of hero.querySelectorAll('.hero-text > *')) {
      const range = document.createRange();
      range.selectNodeContents(el);
      obstacles.push(...range.getClientRects());
    }
    const preferred = {nino: 'below', perro: 'left', carro: 'above', camion: 'above', bus: 'above'};
    let placement;
    for (const side of new Set([preferred[activePin.dataset.key], 'above', 'below', 'left', 'right'])) {
      for (const align of [0.5, 0.12, 0.88]) {
        const horizontal = side === 'right' || side === 'left';
        let x = clamp(cx - width * align, origin.left + 8, origin.right - width - 8);
        let y = clamp(cy - height * align, origin.top + 8, origin.bottom - height - 8);
        if (horizontal) x = side === 'left' ? pin.left - width - gap : pin.right + gap;
        else y = side === 'above' ? pin.top - height - gap : pin.bottom + gap;
        if (x < origin.left + 8 || x + width > origin.right - 8 || y < origin.top + 8 || y + height > origin.bottom - 8) continue;
        const blocked = obstacles.some(r => x < r.right + 6 && x + width > r.left - 6 && y < r.bottom + 6 && y + height > r.top - 6);
        if (!blocked) { placement = {x, y, side}; break; }
      }
      if (placement) break;
    }
    // The sky above the truck is clear if a zoomed layout has no space beside a pin.
    const {x, y, side} = placement || {x: origin.right - width - 12, y: origin.top + 12, side: 'detached'};
    card.dataset.side = side;
    card.style.left = (x - origin.left) + 'px';
    card.style.top = (y - origin.top) + 'px';
    card.style.setProperty('--pointer-x', clamp(cx - x, 12, width - 12) + 'px');
    card.style.setProperty('--pointer-y', clamp(cy - y, 12, height - 12) + 'px');
  }

  function hideCard() {
    if (activePin) activePin.setAttribute('aria-expanded', 'false');
    activePin = null;
    card.hidden = true;
  }

  function showCard(pin) {
    if (activePin && activePin !== pin) activePin.setAttribute('aria-expanded', 'false');
    activePin = pin;
    pin.setAttribute('aria-expanded', 'true');
    document.getElementById('scene-name').textContent = pin.dataset.name;
    const device = document.querySelector('#escenario option[value="' + pin.dataset.device + '"]');
    document.getElementById('scene-place').textContent = device.dataset.note;
    document.getElementById('scene-coordinates').textContent = coordinatesFor(device);
    card.hidden = false;
    placeCard();
  }

  function positionPins() {
    if (!photo.naturalWidth || !photo.clientWidth) return;
    overlay.hidden = false;
    const scale = Math.max(photo.clientWidth / photo.naturalWidth, photo.clientHeight / photo.naturalHeight);
    const width = photo.naturalWidth * scale;
    const height = photo.naturalHeight * scale;
    const [alignX, alignY] = getComputedStyle(photo).objectPosition.split(' ').map(value => parseFloat(value) / 100);
    const offsetX = (photo.clientWidth - width) * alignX;
    const offsetY = (photo.clientHeight - height) * alignY;
    faces = faceBounds.map(([left, top, right, bottom]) => new DOMRect(
      photo.offsetLeft + offsetX + width * left / 100,
      photo.offsetTop + offsetY + height * top / 100,
      width * (right - left) / 100, height * (bottom - top) / 100
    ));
    for (const pin of pins) {
      pin.style.left = (photo.offsetLeft + offsetX + width * Number(pin.dataset.x) / 100) + 'px';
      pin.style.top = (photo.offsetTop + offsetY + height * Number(pin.dataset.y) / 100) + 'px';
    }
    if (getComputedStyle(busPin).position === 'static') {
      placeCard();
      return;
    }
    // Slide the attachment along the bus roof until the line clears the car label.
    const sceneLeft = hero.getBoundingClientRect().left;
    const carLeft = carLabel.getBoundingClientRect().left - sceneLeft;
    busPin.style.left = Math.min(busPin.offsetLeft, carLeft - 12) + 'px';
    // On a narrow crop, stop the label just before Luna's face.
    const dogHeadLeft = sceneLeft + faces[1].left;
    const overlap = dogPin.getBoundingClientRect().right + 4 - dogHeadLeft;
    if (overlap > 0) dogPin.style.left = (dogPin.offsetLeft - overlap) + 'px';
    placeCard();
  }

  for (const pin of pins) {
    pin.querySelector('.pin-name').textContent = pin.dataset.name;
    pin.addEventListener('click', event => {
      if (activePin === pin) hideCard();
      else {
        showCard(pin);
        if (event.detail === 0) viewMap.focus({preventScroll: true});
      }
    });
  }
  viewMap.addEventListener('click', () => {
    const device = activePin.dataset.device;
    hideCard();
    viewDeviceOnMap(device);
  });
  close.addEventListener('click', () => {
    const previous = activePin;
    hideCard();
    previous?.focus({preventScroll: true});
  });
  document.addEventListener('pointerdown', event => {
    if (activePin && !overlay.contains(event.target)) hideCard();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !activePin) return;
    const previous = activePin;
    hideCard();
    previous.focus({preventScroll: true});
  });
  photo.addEventListener('load', positionPins);
  new ResizeObserver(positionPins).observe(photo);
  positionPins();
}
