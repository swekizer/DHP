// Basic Leaflet map setup
const map = L.map('map', {
  worldCopyJump: true,
  minZoom: 2,
}).setView([20, 0], 2);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors',
}).addTo(map);

// Marker cluster group
const clusterGroup = L.markerClusterGroup({
  showCoverageOnHover: false,
  maxClusterRadius: 45,
});
map.addLayer(clusterGroup);

// Storage
const allRows = [];
const allMarkers = [];
const countryToLatLng = new Map();

// Simple geocoding for countries/regions using Nominatim
async function geocodeCountry(countryOrRegion) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(countryOrRegion)}`;
  try {
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'en', 'User-Agent': 'edu-map/1.0 (non-commercial demo)' },
    });
    const json = await res.json();
    if (Array.isArray(json) && json.length > 0) {
      const best = json[0];
      return [parseFloat(best.lat), parseFloat(best.lon)];
    }
  } catch (e) {
    // ignore
  }
  return null;
}

function createPopupHTML(row) {
  const name = row['Name'] || 'Unknown';
  const country = row['Country / Region'] || '';
  const years = row['Time Period (approximate years active)'] || '';
  const field = row['Movement or Field'] || '';
  const role = row['Key Contribution or Role'] || '';
  const blurb = row['1-sentence Summary of Impact'] || '';
  const url = row['Verified Source Link'] || '';

  const header = `<strong>${name}</strong>`;
  const meta = [country, years].filter(Boolean).join(' • ');

  return `
    <div class="popup">
      <div>${header}</div>
      <div style="color:#9ca3af;font-size:12px;margin:2px 0 6px;">${meta}</div>
      <div style="font-size:12px;margin-bottom:6px;"><em>${field}</em></div>
      <div style="font-size:13px;margin-bottom:6px;">${role}</div>
      <div style="font-size:13px;">${blurb}</div>
      ${url ? `<div style="margin-top:8px;"><a href="${url}" target="_blank" rel="noopener">Source</a></div>` : ''}
    </div>
  `;
}

function updateSidebar(row) {
  const container = document.getElementById('details');
  container.innerHTML = `
    <h2>${row['Name']}</h2>
    <div class="meta">${[row['Country / Region'], row['Time Period (approximate years active)']].filter(Boolean).join(' • ')}</div>
    <div><strong>Field:</strong> ${row['Movement or Field'] || '—'}</div>
    <p style="margin:8px 0;">${row['Key Contribution or Role'] || ''}</p>
    <p>${row['1-sentence Summary of Impact'] || ''}</p>
    ${row['Verified Source Link'] ? `<p><a href="${row['Verified Source Link']}" target="_blank" rel="noopener">Verified source</a></p>` : ''}
  `;
}

// Rate limit geocoding to be polite (one request every ~200ms)
function createQueue(delayMs) {
  let chain = Promise.resolve();
  return (task) => {
    chain = chain.then(() => new Promise((resolve) => setTimeout(resolve, delayMs))).then(task);
    return chain;
  };
}
const enqueue = createQueue(200);

// Color palette by high-level field keywords
const fieldColors = [
  { key: 'environment', color: '#22c55e' },
  { key: 'science', color: '#a78bfa' },
  { key: 'law', color: '#f59e0b' },
  { key: 'politic', color: '#ef4444' },
  { key: 'human rights', color: '#38bdf8' },
  { key: 'femin', color: '#ec4899' },
  { key: 'education', color: '#eab308' },
  { key: 'art', color: '#f97316' },
];

function colorForField(field) {
  const f = (field || '').toLowerCase();
  for (const { key, color } of fieldColors) {
    if (f.includes(key)) return color;
  }
  return '#60a5fa';
}

function makeColoredIcon(color) {
  const html = `<span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${color};box-shadow:0 0 0 2px #0b1220, 0 0 0 3px rgba(255,255,255,0.15);"></span>`;
  return L.divIcon({
    html,
    className: 'dot-icon',
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    popupAnchor: [0, -8],
  });
}

// Load CSV and render markers
function loadData() {
  Papa.parse('historical_women_non_western_movements.csv', {
    header: true,
    download: true,
    skipEmptyLines: true,
    complete: async (results) => {
      const data = results.data.filter((r) => r && r['Name']);
      allRows.splice(0, allRows.length, ...data);

      for (const row of data) {
        const key = (row['Country / Region'] || '').trim();
        if (!key) continue;

        let latlng = countryToLatLng.get(key);
        if (!latlng) {
          // queue geocoding
          // eslint-disable-next-line no-await-in-loop
          latlng = await enqueue(() => geocodeCountry(key));
          if (latlng) countryToLatLng.set(key, latlng);
        }
        if (!latlng) continue;

        const icon = makeColoredIcon(colorForField(row['Movement or Field']));
        const marker = L.marker(latlng, { icon, title: row['Name'] });
        marker.bindPopup(createPopupHTML(row));
        marker.on('click', () => updateSidebar(row));
        marker.__row = row;
        allMarkers.push(marker);
        clusterGroup.addLayer(marker);
      }

      if (allMarkers.length > 0) {
        const group = L.featureGroup(allMarkers);
        map.fitBounds(group.getBounds().pad(0.2));
      }

      wireInteractions();
    },
    error: (err) => {
      // eslint-disable-next-line no-console
      console.error('Error parsing CSV', err);
    },
  });
}

loadData();

// Interactions: search, spotlight, quiz
let quizActive = false;
let quizTarget = null;
let score = 0;

function setScoreText(text) {
  const el = document.getElementById('score');
  if (el) el.textContent = text;
}

function filterMarkers(query) {
  const q = (query || '').trim().toLowerCase();
  clusterGroup.clearLayers();
  if (!q) {
    for (const m of allMarkers) clusterGroup.addLayer(m);
    return;
  }
  for (const m of allMarkers) {
    const r = m.__row;
    const hay = [r['Name'], r['Country / Region'], r['Movement or Field']].join(' ').toLowerCase();
    if (hay.includes(q)) clusterGroup.addLayer(m);
  }
}

function spotlightRandom() {
  if (allMarkers.length === 0) return;
  const m = allMarkers[Math.floor(Math.random() * allMarkers.length)];
  map.setView(m.getLatLng(), Math.max(map.getZoom(), 4), { animate: true });
  m.openPopup();
  updateSidebar(m.__row);
  if (m._icon) {
    m._icon.classList.add('pulse');
    setTimeout(() => m._icon && m._icon.classList.remove('pulse'), 1200);
  }
}

function startQuiz() {
  if (allRows.length === 0) return;
  quizActive = true;
  score = 0;
  nextQuestion();
}

function nextQuestion() {
  quizTarget = allRows[Math.floor(Math.random() * allRows.length)];
  setScoreText(`Quiz: Find ${quizTarget.Name} — Score ${score}`);
}

function handleMarkerClickForQuiz(marker) {
  if (!quizActive) return;
  const correct = marker.__row.Name === quizTarget.Name;
  if (correct) {
    score += 1;
    marker.bindPopup(`<strong>Correct!</strong> You found ${quizTarget.Name}.`).openPopup();
    updateSidebar(marker.__row);
    nextQuestion();
  } else {
    marker.bindPopup(`<strong>Try again.</strong> This is ${marker.__row.Name}.`).openPopup();
  }
}

function wireInteractions() {
  // augment clicks if quiz active
  for (const m of allMarkers) {
    m.on('click', () => handleMarkerClickForQuiz(m));
  }

  const search = document.getElementById('search');
  if (search) {
    search.addEventListener('input', (e) => filterMarkers(e.target.value));
  }

  const spotlightBtn = document.getElementById('btn-spotlight');
  if (spotlightBtn) {
    spotlightBtn.addEventListener('click', spotlightRandom);
  }

  const quizBtn = document.getElementById('btn-quiz');
  if (quizBtn) {
    quizBtn.addEventListener('click', () => {
      if (!quizActive) {
        startQuiz();
        quizBtn.textContent = 'End Quiz';
      } else {
        quizActive = false;
        setScoreText('');
        quizBtn.textContent = 'Start Quiz';
      }
    });
  }
}

