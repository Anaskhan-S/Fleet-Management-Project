const fleet = [
  { id: 'TN 01 AB 4521', type: 'Truck', driver: 'Arun Kumar',    status: 'On trip',    fuel: 72, service: 3400, location: 'Ambattur, Chennai' },
  { id: 'TN 09 CD 1187', type: 'Van',   driver: 'Priya Sharma',  status: 'Idle',       fuel: 55, service: 1200, location: 'Guindy, Chennai' },
  { id: 'TN 22 EF 7730', type: 'Bus',   driver: 'Imran Ali',     status: 'On trip',    fuel: 18, service: 2600, location: 'Vellore' },
  { id: 'TN 10 GH 3092', type: 'Truck', driver: 'Joseph Mathew', status: 'In service', fuel: 40, service: 0,    location: 'Sriperumbudur' },
  { id: 'TN 14 JK 6408', type: 'Car',   driver: 'Unassigned',    status: 'Idle',       fuel: 88, service: 5100, location: 'Tambaram, Chennai' },
  { id: 'TN 05 LM 2254', type: 'Van',   driver: 'Unassigned',    status: 'Idle',       fuel: 63, service: 300,  location: 'Poonamallee, Chennai' }
];

let filter = 'All';   // which filter button is selected
let editing = null;   // which vehicle is being edited

const $ = selector => document.querySelector(selector);

// create an HTML element with optional text and class
function el(tag, text, className) {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  if (className) element.className = className;
  return element;
}

// create a button that shows an icon
function iconButton(className, label, path, onClick) {
  const button = el('button', null, className);
  button.type = 'button';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="${path}"/></svg>`;
  button.onclick = onClick;
  return button;
}

// read a form and tidy up the values
function readForm(form) {
  const data = Object.fromEntries(new FormData(form));
  return {
    ...data,
    id: data.id.trim().toUpperCase(),
    driver: data.driver.trim() || 'Unassigned',
    location: data.location.trim(),
    fuel: Number(data.fuel),
    service: Number(data.service)
  };
}

// fuel colour goes from red (empty) to green (full)
function fuelColor(fuel) {
  // [fuel %, hue, saturation, lightness]
  const stops = [[0, 0, 85, 45], [15, 0, 90, 50], [30, 20, 95, 48], [40, 33, 100, 55],
                 [55, 52, 100, 50], [70, 90, 75, 58], [100, 125, 90, 42]];
  const next = Math.max(1, stops.findIndex(stop => fuel <= stop[0]));
  const from = stops[next - 1];
  const to = stops[next];
  const part = (fuel - from[0]) / (to[0] - from[0]);
  const mix = i => Math.round(from[i] + (to[i] - from[i]) * part);
  return `hsl(${mix(1)} ${mix(2)}% ${mix(3)}%)`;
}

function render() {
  showFilters();
  const list = fleet.filter(v => filter === 'All' || v.status === filter);
  $('#cards').replaceChildren(...list.map(v => v === editing ? editCard(v) : vehicleCard(v)));
  if (!list.length) $('#cards').append(el('p', 'No vehicles have this status.'));
}

function showFilters() {
  const buttons = ['All', 'On trip', 'Idle', 'In service'].map(status => {
    const count = fleet.filter(v => status === 'All' || v.status === status).length;
    const button = el('button', `${status} (${count})`);
    button.setAttribute('aria-pressed', status === filter);
    button.onclick = () => { filter = status; render(); };
    return button;
  });
  $('#filters').replaceChildren(...buttons);
}

function vehicleCard(v) {
  const bar = el('div', null, 'bar');
  const level = el('i');
  level.style.width = v.fuel + '%';
  level.style.background = fuelColor(v.fuel);
  bar.append(level);

  const card = el('article', null, 'card');
  card.append(
    el('span', v.id, 'plate'),
    el('h3', `${v.type}, ${v.status.toLowerCase()}`),
    el('p', v.driver, 'mute'),
    el('p', `Fuel ${v.fuel}%`),
    bar,
    el('p', v.service ? `Service in ${v.service} km` : 'Service in progress or due', 'mute'),
    iconButton('pen', 'Edit ' + v.id, 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', () => { editing = v; render(); }),
    iconButton('loc', 'Locate ' + v.id, 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15', () => showMap(v))
  );
  return card;
}

function editCard(v) {
  const form = el('form', null, 'card');
  form.innerHTML = `
    <label>Number plate<input name="id" required></label>
    <label>Type<select name="type"><option>Truck</option><option>Van</option><option>Bus</option><option>Car</option></select></label>
    <label>Driver<input name="driver" required></label>
    <label>Status<select name="status"><option>On trip</option><option>Idle</option><option>In service</option></select></label>
    <label>Fuel level (%)<input name="fuel" type="number" min="0" max="100" required></label>
    <label>Km until service<input name="service" type="number" min="0" required></label>
    <label>Location<input name="location" required></label>
    <button>Save</button>
    <button type="button" class="cancel">Cancel</button>
    <button type="button" class="remove">Remove vehicle</button>
    <p role="alert"></p>`;

  // fill the form with the current details
  for (const name of ['id', 'type', 'driver', 'status', 'fuel', 'service', 'location']) {
    form.elements[name].value = v[name];
  }

  const finish = message => {
    editing = null;
    render();
    $('#report').replaceChildren();
    $('#msg').textContent = message;
  };

  form.querySelector('.cancel').onclick = () => { editing = null; render(); };

  // the remove button needs two clicks, to avoid mistakes
  const remove = form.querySelector('.remove');
  remove.onclick = () => {
    if (!remove.dataset.sure) {
      remove.dataset.sure = 'yes';
      remove.textContent = 'Click again to remove';
      return;
    }
    fleet.splice(fleet.indexOf(v), 1);
    finish(`Removed ${v.id}.`);
  };

  form.onsubmit = event => {
    event.preventDefault();
    const data = readForm(form);
    const taken = fleet.some(other => other !== v && other.id === data.id);
    if (!data.id || taken) {
      form.querySelector('p').textContent = 'Enter a number plate that is not already registered.';
      return;
    }
    Object.assign(v, data);
    finish(`Saved ${v.id}.`);
  };

  return form;
}

function showMap(v) {
  const moving = v.status === 'On trip';
  const routes = ['M30 180H110V60H230V140H330', 'M30 50H150V170H260V90H330', 'M40 190V110H180V40H290V180'];
  const letterTotal = [...v.id].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  const route = routes[letterTotal % routes.length];   // same vehicle, same route
  const start = route.slice(1).split(/[HV]/)[0].replace(' ', ',');
  const icons = { Truck: '🚚', Van: '🚐', Bus: '🚌', Car: '🚗' };
  const streets = 'M30 0V220M90 0V220M150 0V220M210 0V220M270 0V220M330 0V220M0 40H360M0 110H360M0 180H360';

  const popup = el('dialog', null, 'mini');
  popup.innerHTML = `
    <h3></h3>
    <p class="mute place"></p>
    <svg viewBox="0 0 360 220" role="img" aria-label="Simulated map">
      <rect width="360" height="220" fill="#0c140c"/>
      <path d="${streets}" stroke="#263526" stroke-width="12"/>
      <path d="${route}" fill="none" stroke="#39ff14" stroke-width="4" stroke-dasharray="8 6"/>
      <g ${moving ? '' : `transform="translate(${start})"`}>
        <circle r="17" fill="#39ff14" opacity=".35"/>
        <text font-size="24" text-anchor="middle" dy="8">${icons[v.type]}</text>
        ${moving ? `<animateMotion dur="9s" repeatCount="indefinite" path="${route}"/>` : ''}
      </g>
    </svg>
    <p class="mute">Simulated movement, not live GPS.</p>
    <p><a target="_blank" rel="noopener">Open in Google Maps</a></p>
    <button type="button">Close</button>`;

  popup.querySelector('h3').textContent = v.id;
  popup.querySelector('.place').textContent = `${v.location} · ${moving ? 'Moving' : 'Parked'}`;
  popup.querySelector('a').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(v.location);
  popup.querySelector('button').onclick = () => popup.close();
  popup.onclose = () => popup.remove();
  document.body.append(popup);
  popup.showModal();
}

$('#check').onclick = () => {
  if (!fleet.length) {
    $('#report').replaceChildren(el('p', 'No vehicles to check.'));
    return;
  }
  const problems = [];
  for (const v of fleet) {
    if (v.fuel < 25) problems.push(`${v.id}: refuel soon (${v.fuel}%)`);
    if (v.service < 500) problems.push(`${v.id}: book or finish service`);
  }
  const ready = fleet.filter(v => v.fuel >= 25 && v.service >= 500).length;
  $('#report').replaceChildren(
    el('h3', `${ready} of ${fleet.length} vehicles are road-ready`),
    ...problems.map(text => el('p', text))
  );
};

$('#form').onsubmit = event => {
  event.preventDefault();
  const data = readForm(event.target);
  if (!data.id || fleet.some(v => v.id === data.id)) {
    $('#msg').textContent = 'Enter a number plate that is not already registered.';
    return;
  }
  fleet.push({ ...data, status: 'Idle' });
  filter = 'All';
  render();
  $('#report').replaceChildren();
  event.target.reset();
  $('#msg').textContent = `Added ${data.id}.`;
};

function animate(x, y, style, frames, time, text = '') {
  const piece = el('span', text, 'fx');
  piece.setAttribute('aria-hidden', 'true');
  piece.style.cssText = `left:${x}px; top:${y}px; ${style}`;
  document.body.append(piece);
  piece.animate(frames, { duration: time, easing: 'ease-out', fill: 'forwards' }).onfinish = () => piece.remove();
}

document.addEventListener('click', event => {
  const button = event.target.closest('button, .btn');
  if (!button || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // use the button's centre when it is pressed with the keyboard
  const box = button.getBoundingClientRect();
  const x = event.clientX || box.left + box.width / 2;
  const y = event.clientY || box.top + box.height / 2;

  animate(x, y, 'width:20px; height:20px; margin:-10px; border:3px solid #39ff14; border-radius:50%',
    [{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(6)', opacity: 0 }], 500);

  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    animate(x, y, 'width:14px; height:3px; margin:-1px -7px; background:#39ff14',
      [{ transform: `rotate(${angle}rad) translateX(8px)`, opacity: 1 },
       { transform: `rotate(${angle}rad) translateX(70px) scaleX(.2)`, opacity: 0 }], 550);
  }

  animate(x, y, 'font-size:30px; margin:-22px -18px',
    [{ transform: 'translateX(0) scaleX(-1)', opacity: 1 },
     { transform: 'translateX(140px) scaleX(-1)', opacity: 0 }], 800, '🚚');
});

render();
