const travel = document.querySelector('.about-travel');
const pins = travel.querySelector('.about-travel__pins');
const places = [...pins.querySelectorAll('[data-name]')].map(({ dataset }) => ({
  name: dataset.name,
  country: dataset.country,
  countryLevel: dataset.countryLevel === 'true',
  photos: dataset.photos.split(',').filter(Boolean),
  dive: dataset.dive,
  x: Number(dataset.x),
  y: Number(dataset.y),
}));
const galleryPhotos = travel.querySelectorAll('[data-travel-photo]');
const pinPhotos = travel.querySelector('.about-travel__pin-photos').content.querySelectorAll('[data-travel-photo]');
const photos = new Map(
  [...galleryPhotos, ...pinPhotos].map(figure => [figure.dataset.travelPhoto, figure]),
);
const selection = travel.querySelector('#travel-selection');
const title = selection.querySelector('h4');
const context = selection.querySelector('.about-travel__selection-context');
const note = selection.querySelector('.about-travel__selection-note');
const dive = selection.querySelector('.about-travel__selection-dive');
const choices = selection.querySelector('.about-travel__choices');
const photo = selection.querySelector('.about-travel__selection-photo');
const toolbar = travel.querySelector('.about-travel__toolbar');
const country = toolbar.querySelector('#travel-country');
const diveFilter = toolbar.querySelector('#travel-dives');
const photoFilter = toolbar.querySelector('#travel-photos');
const status = toolbar.querySelector('.about-travel__map-status');
const basemap = travel.querySelector('.about-travel__map-window img');
const countryGroups = travel.querySelectorAll('[data-travel-country]');
const controls = new Map();
let selected;
let visiblePlaces = places;
let view = { left: 0, top: 0, size: 100 };

function button(label) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  element.setAttribute('aria-controls', selection.id);
  return element;
}

function highlightSelection() {
  for (const [control, group] of controls) {
    control.setAttribute('aria-pressed', String(group.includes(selected)));
  }
}

function clearDetails() {
  choices.replaceChildren();
  choices.hidden = true;
  photo.replaceChildren();
  context.hidden = true;
  dive.hidden = true;
  note.hidden = true;
}

function showPlace(place, focusDetails = false) {
  selected = place;
  title.textContent = place.name;
  clearDetails();
  if (place.countryLevel || place.country !== place.name) {
    context.textContent = place.countryLevel ? 'Country-level visit' : place.country;
    context.hidden = false;
  }
  if (place.dive) {
    dive.textContent = place.dive;
    dive.hidden = false;
  }
  for (const id of place.photos) {
    const source = photos.get(id);
    if (!source) continue;
    const figure = source.cloneNode(true);
    figure.removeAttribute('data-travel-photo');
    figure.querySelector('img').loading = 'eager';
    photo.append(figure);
  }
  if (!photo.firstChild) {
    note.textContent = 'No photo for this stop yet.';
    note.hidden = false;
  }
  highlightSelection();
  if (focusDetails) title.focus();
}

function showGroup(group) {
  selected = undefined;
  title.textContent = 'Choose a nearby place';
  clearDetails();
  for (const place of group) {
    const choice = button(place.name);
    if (place.dive) choice.setAttribute('aria-label', `${place.name} · ${place.dive}`);
    choice.addEventListener('click', () => showPlace(place, true));
    choices.append(choice);
  }
  choices.hidden = false;
  highlightSelection();
  choices.firstElementChild.focus();
}

function groupNearby(points) {
  const remaining = new Set(points);
  const groups = [];
  for (const point of points) {
    if (!remaining.delete(point)) continue;
    const group = [point];
    // Grow the cluster until every nearby tap target belongs to the same pin.
    for (const member of group) {
      for (const candidate of remaining) {
        const dx = candidate.x - member.x;
        const dy = candidate.y - member.y;
        if (Math.hypot(dx, dy) < 38) {
          group.push(candidate);
          remaining.delete(candidate);
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

function fitView(stops) {
  if (!stops.length) return { left: 0, top: 0, size: 100 };
  const xs = stops.map(place => place.x);
  const ys = stops.map(place => place.y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  const size = Math.min(100, Math.max(7, (right - left) * 1.28, (bottom - top) * 1.4));
  return {
    left: Math.max(0, Math.min(100 - size, (left + right - size) / 2)),
    top: Math.max(0, Math.min(100 - size, (top + bottom - size) / 2)),
    size,
  };
}

function updateMap() {
  const matching = new Set(places.filter(place => (
    (!diveFilter.checked || place.dive) && (!photoFilter.checked || place.photos.some(id => photos.has(id)))
  )));
  visiblePlaces = places.filter(place => matching.has(place) && (!country.value || place.country === country.value));
  view = fitView(country.value ? places.filter(place => place.country === country.value) : []);
  basemap.style.width = `${10000 / view.size}%`;
  basemap.style.left = `${-view.left * 100 / view.size}%`;
  basemap.style.top = `${-view.top * 100 / view.size}%`;
  basemap.alt = country.value ? `Basemap around ${country.value}` : 'World basemap';

  const scope = country.value || 'World view';
  const count = visiblePlaces.length;
  status.textContent = count
    ? `${scope} · ${count} ${count === 1 ? 'place' : 'places'} shown`
    : `${scope} · No places match these filters`;
  const matchingNames = new Set([...matching].map(place => place.name));
  for (const group of countryGroups) {
    const rows = [...group.querySelectorAll('[data-travel-place]')];
    for (const row of rows) row.hidden = !matchingNames.has(row.dataset.travelPlace);
    group.hidden = rows.every(row => row.hidden);
    const zoom = group.querySelector('h4 button');
    zoom.setAttribute('aria-pressed', String(group.dataset.travelCountry === country.value));
  }

  if (!visiblePlaces.includes(selected)) {
    selected = undefined;
    clearDetails();
    title.textContent = count ? 'Select a map pin' : 'No matching places';
  }
  drawPins();
}

function drawPins() {
  const { width, height } = pins.getBoundingClientRect();
  if (!width || !height) return;
  const focused = document.activeElement?.dataset.pin;
  controls.clear();
  pins.replaceChildren();
  const points = visiblePlaces.map(place => ({
    place,
    x: Math.max(20, Math.min(width - 20, (place.x - view.left) * width / view.size)),
    y: Math.max(20, Math.min(height - 20, (place.y - view.top) * height / view.size)),
  }));
  for (const cluster of groupNearby(points)) {
    const group = cluster.map(point => point.place);
    const label = group.length === 1 ? group[0].name : `${group.length} nearby places`;
    const pin = button(group.length === 1 ? '' : group.length);
    pin.dataset.pin = group.map(place => place.name).join('|');
    pin.title = group.map(place => place.name).join(', ');
    const includesDive = group.some(place => place.dive);
    const name = group.length === 1 ? label : `${label}: ${pin.title}`;
    pin.setAttribute('aria-label', includesDive ? `${name} · Includes a dive stop` : name);
    pin.className = group.length === 1 ? 'about-travel__pin' : 'about-travel__pin about-travel__pin--group';
    pin.classList.toggle('about-travel__pin--dive', includesDive);
    pin.classList.toggle('about-travel__pin--country', group.length === 1 && group[0].countryLevel);
    for (const axis of ['x', 'y']) {
      const center = cluster.reduce((sum, point) => sum + point[axis], 0) / cluster.length;
      pin.style[axis === 'x' ? 'left' : 'top'] = `${center}px`;
    }
    pin.addEventListener('click', () => group.length === 1 ? showPlace(group[0]) : showGroup(group));
    controls.set(pin, group);
    pins.append(pin);
    if (pin.dataset.pin === focused) pin.focus();
  }
  highlightSelection();
}

for (const group of countryGroups) {
  const name = group.dataset.travelCountry;
  const zoom = button(name);
  zoom.setAttribute('aria-label', `Zoom to ${name}`);
  zoom.setAttribute('aria-controls', 'travel-map');
  zoom.addEventListener('click', () => {
    country.value = name;
    updateMap();
    country.focus();
  });
  group.querySelector('h4').replaceChildren(zoom);
}

const byName = new Map(places.map(place => [place.name, place]));
for (const row of travel.querySelectorAll('[data-travel-place]')) {
  const place = byName.get(row.dataset.travelPlace);
  const choice = button(place.name);
  choice.addEventListener('click', () => {
    if (country.value && country.value !== place.country) {
      country.value = place.country;
      updateMap();
    }
    showPlace(place, true);
  });
  row.replaceChildren(choice);
}

for (const input of [country, diveFilter, photoFilter]) input.addEventListener('change', updateMap);
toolbar.hidden = false;
selection.hidden = false;
travel.querySelector('.about-travel__instructions').hidden = false;
updateMap();
new ResizeObserver(drawPins).observe(pins);
