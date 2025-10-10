// Global variables
let womenData = [];
let map;
let markers = [];
let markerClusterGroup;
let currentPersonIndex = 0;
let filteredData = [];
let currentImageIndex = 0;

// Location coordinates mapping (manually curated for accuracy)
const locationCoordinates = {
    // Middle East & Islamic World
    "Baghdad": [33.3152, 44.3661],
    "Iraq": [33.2232, 43.6793],
    "Aleppo": [36.2021, 37.1343],
    "Syria": [34.8021, 38.9968],
    "Damascus": [33.5138, 36.2765],
    "Córdoba": [37.8882, -4.7794],
    "Al-Andalus": [40.4637, -3.7492],
    "Spain": [40.4637, -3.7492],
    "Fez": [34.0372, -5.0019],
    "Morocco": [31.7917, -7.0926],
    "Delhi": [28.7041, 77.1025],
    "India": [20.5937, 78.9629],
    "Yemen": [15.5527, 48.5164],
    "Isfahan": [32.6546, 51.6680],
    "Iran": [32.4279, 53.6880],
    "Istanbul": [41.0082, 28.9784],
    "Ottoman": [39.9334, 32.8597],
    "Egypt": [26.8206, 30.8025],
    
    // Africa
    "Ghana": [7.9465, -1.0232],
    "Ashanti": [6.7470, -1.5209],
    "Kush": [16.9384, 33.7168],
    "Nubia": [12.8628, 30.2176],
    "Sudan": [12.8628, 30.2176],
    "Cameroon": [7.3697, 12.3547],
    "Kongo": [-4.0383, 21.7587],
    "Angola": [-11.2027, 17.8739],
    "DRC": [-4.0383, 21.7587],
    
    // Latin America
    "Brazil": [-14.2350, -51.9253],
    "Rio de Janeiro": [-22.9068, -43.1729],
    "Ecuador": [-1.8312, -78.1834],
    "Colombia": [4.5709, -74.2973],
    "Mexico": [23.6345, -102.5528],
    "Chiapas": [16.7569, -93.1292],
    "Philippines": [12.8797, 121.7740],
    
    // Asia
    "China": [35.8617, 104.1954],
    "Jiangsu": [32.0614, 118.7638],
    "Kolkata": [22.5726, 88.3639],
    "India": [20.5937, 78.9629]
};

// Color mapping for eras - Professional academic color scheme
function getColorByYear(centuryOrYear) {
    // Extract year from century_or_year field
    let year = 1000; // default
    
    if (centuryOrYear.includes('century')) {
        // Handle century format like "10th century CE"
        const centuryMatch = centuryOrYear.match(/(\d+)th/);
        if (centuryMatch) {
            const century = parseInt(centuryMatch[1]);
            year = (century - 1) * 100 + 50; // approximate middle of century
        }
    } else if (centuryOrYear.includes('-')) {
        // Handle year range like "1840-1921"
        const yearMatch = centuryOrYear.match(/(\d{4})/);
        if (yearMatch) {
            year = parseInt(yearMatch[1]);
        }
    } else {
        // Handle single year or other formats
        const yearMatch = centuryOrYear.match(/(\d{4})/);
        if (yearMatch) {
            year = parseInt(yearMatch[1]);
        }
    }
    
    if (year < 1000) return '#8b5cf6'; // Ancient - Purple
    if (year < 1500) return '#6366f1'; // Medieval - Indigo
    if (year < 1800) return '#3b82f6'; // Early Modern - Blue
    if (year < 1900) return '#06b6d4'; // 19th Century - Cyan
    return '#10b981'; // 20th Century+ - Emerald
}

// Get coordinates for a person
function getCoordinates(location) {
    // Try to extract country/region from location string
    for (const [key, coords] of Object.entries(locationCoordinates)) {
        if (location.includes(key)) {
            // Add small random offset to prevent exact overlaps
            return [
                coords[0] + (Math.random() - 0.5) * 2,
                coords[1] + (Math.random() - 0.5) * 2
            ];
        }
    }
    // Default coordinates if no match
    return [0, 0];
}

// Initialize map
function initMap() {
    map = L.map('map').setView([20, 0], 2);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18
    }).addTo(map);
    
    // Initialize marker cluster group
    markerClusterGroup = L.markerClusterGroup({
        chunkedLoading: true,
        maxClusterRadius: 50,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        zoomToBoundsOnClick: true
    });
    map.addLayer(markerClusterGroup);
}

// Create custom marker
function createMarker(person, index) {
    const coords = getCoordinates(person.region);
    const color = getColorByYear(person.century_or_year);
    
    const icon = L.divIcon({
        className: 'custom-marker',
        html: `<div style="
            background: ${color};
            width: 24px;
            height: 24px;
            border-radius: 6px;
            border: 2px solid white;
            box-shadow: 0 2px 8px rgba(0,0,0,0.2);
            cursor: pointer;
            transition: all 0.3s ease;
        "></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
    });
    
    const marker = L.marker(coords, { icon: icon });
    
    // Create popup content
    const popupContent = `
        <div class="popup-content">
            <h3>${person.name}</h3>
            <div class="popup-meta">
                <span class="popup-badge">${person.century_or_year}</span>
                <span class="popup-badge">${person.region}</span>
            </div>
            <p class="popup-work">${person.summary.substring(0, 150)}...</p>
            <button class="popup-btn" onclick="openModal(${index})">Learn More</button>
        </div>
    `;
    
    marker.bindPopup(popupContent, {
        maxWidth: 300,
        className: 'custom-popup'
    });
    
    return marker;
}

// Load data and initialize map
async function loadData() {
    try {
        const response = await fetch('underrepresented_women_dataset.json');
        womenData = await response.json();
        filteredData = [...womenData];
        
        initMap();
        displayMarkers();
        updateStats();
    } catch (error) {
        console.error('Error loading data:', error);
    }
}

// Display markers on map
function displayMarkers() {
    // Clear existing markers
    markerClusterGroup.clearLayers();
    markers = [];
    
    // Add new markers to cluster group
    filteredData.forEach((person, index) => {
        const marker = createMarker(person, womenData.indexOf(person));
        markers.push(marker);
        markerClusterGroup.addLayer(marker);
    });
    
    updateStats();
}

// Update statistics
function updateStats() {
    document.getElementById('totalCount').textContent = womenData.length;
    document.getElementById('visibleCount').textContent = filteredData.length;
    
    // Calculate unique regions
    const uniqueRegions = new Set(womenData.map(p => p.region)).size;
    document.getElementById('countriesCount').textContent = uniqueRegions;
    
    // Calculate unique fields
    const uniqueFields = new Set(womenData.map(p => p.field_or_role)).size;
    document.getElementById('fieldsCount').textContent = uniqueFields;
}

// Search functionality
document.getElementById('searchBox').addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    applyFilters();
});

document.getElementById('clearSearch').addEventListener('click', () => {
    document.getElementById('searchBox').value = '';
    applyFilters();
});

// Reset filters
document.getElementById('resetFilters').addEventListener('click', () => {
    document.getElementById('searchBox').value = '';
    applyFilters();
});

function applyFilters() {
    const searchTerm = document.getElementById('searchBox').value.toLowerCase();
    
    filteredData = womenData.filter(person => {
        // Search filter
        const matchesSearch = searchTerm === '' || 
            person.name.toLowerCase().includes(searchTerm) ||
            person.region.toLowerCase().includes(searchTerm) ||
            person.field_or_role.toLowerCase().includes(searchTerm) ||
            person.summary.toLowerCase().includes(searchTerm);
        
        return matchesSearch;
    });
    
    displayMarkers();
}

// Modal functionality
function openModal(index) {
    currentPersonIndex = index;
    const person = womenData[index];

    document.getElementById('modal-name').textContent = person.name;
    document.getElementById('modal-year').textContent = person.century_or_year;
    document.getElementById('modal-location').textContent = person.region;
    document.getElementById('modal-work').textContent = person.summary;
    document.getElementById('modal-source').innerHTML = person.sources.map(source => `<li>${source}</li>`).join('');

    document.getElementById('popup-modal').style.display = 'block';
}

function closeModal() {
    document.getElementById('popup-modal').style.display = 'none';
}

document.querySelector('.close-button').addEventListener('click', closeModal);

window.addEventListener('click', (e) => {
    if (e.target === document.getElementById('popup-modal')) {
        closeModal();
    }
});

document.getElementById('prevPerson').addEventListener('click', () => {
    currentPersonIndex = (currentPersonIndex - 1 + womenData.length) % womenData.length;
    openModal(currentPersonIndex);
});

document.getElementById('nextPerson').addEventListener('click', () => {
    currentPersonIndex = (currentPersonIndex + 1) % womenData.length;
    openModal(currentPersonIndex);
});

// Info panel toggle
document.getElementById('toggleInfo').addEventListener('click', () => {
    const infoContent = document.getElementById('infoContent');
    infoContent.style.display = infoContent.style.display === 'none' || infoContent.style.display === '' ? 'block' : 'none';
});

// Keyboard navigation
document.addEventListener('keydown', (e) => {
    const modal = document.getElementById('popup-modal');
    if (modal.style.display === 'block') {
        if (e.key === 'Escape') closeModal();
        if (e.key === 'ArrowLeft') document.getElementById('prevPerson').click();
        if (e.key === 'ArrowRight') document.getElementById('nextPerson').click();
    }
});

// Initialize the application
loadData();
