// Global variables
let womenData = [];
let map;
let markers = [];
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

// Color mapping for eras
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
    
    if (year < 1000) return '#FF6B9D';
    if (year < 1500) return '#C44569';
    if (year < 1800) return '#8B5FBF';
    if (year < 1900) return '#6C5CE7';
    return '#00B894';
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
}

// Create custom marker
function createMarker(person, index) {
    const coords = getCoordinates(person.region);
    const color = getColorByYear(person.century_or_year);
    
    const icon = L.divIcon({
        className: 'custom-marker',
        html: `<div style="
            background: ${color};
            width: 30px;
            height: 30px;
            border-radius: 50%;
            border: 3px solid white;
            box-shadow: 0 2px 10px rgba(0,0,0,0.3);
            cursor: pointer;
            transition: all 0.3s ease;
        "></div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15]
    });
    
    const marker = L.marker(coords, { icon: icon }).addTo(map);
    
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
        populateFilters();
        updateStats();
    } catch (error) {
        console.error('Error loading data:', error);
    }
}

// Display markers on map
function displayMarkers() {
    // Clear existing markers
    markers.forEach(marker => map.removeLayer(marker));
    markers = [];
    
    // Add new markers
    filteredData.forEach((person, index) => {
        const marker = createMarker(person, womenData.indexOf(person));
        markers.push(marker);
    });
    
    updateStats();
}

// Populate filter dropdowns
function populateFilters() {
    // Field filter
    const fields = [...new Set(womenData.map(p => p.field_or_role))].sort();
    
    const fieldFilter = document.getElementById('fieldFilter');
    fields.forEach(field => {
        const option = document.createElement('option');
        option.value = field;
        option.textContent = field;
        fieldFilter.appendChild(option);
    });
    
    // Century filter
    const centuries = ['Ancient (300-1000)', 'Medieval (1000-1500)', 'Early Modern (1500-1800)', '19th Century (1800-1900)', '20th Century (1900-2000)', 'Contemporary'];
    const centuryFilter = document.getElementById('centuryFilter');
    centuries.forEach(century => {
        const option = document.createElement('option');
        option.value = century;
        option.textContent = century;
        centuryFilter.appendChild(option);
    });
    
    // Continent filter
    const continents = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Middle East'];
    const continentFilter = document.getElementById('continentFilter');
    continents.forEach(continent => {
        const option = document.createElement('option');
        option.value = continent;
        option.textContent = continent;
        continentFilter.appendChild(option);
    });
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

// Filter functionality
document.getElementById('fieldFilter').addEventListener('change', applyFilters);
document.getElementById('centuryFilter').addEventListener('change', applyFilters);
document.getElementById('continentFilter').addEventListener('change', applyFilters);

document.getElementById('resetFilters').addEventListener('click', () => {
    document.getElementById('searchBox').value = '';
    document.getElementById('fieldFilter').value = '';
    document.getElementById('centuryFilter').value = '';
    document.getElementById('continentFilter').value = '';
    applyFilters();
});

function applyFilters() {
    const searchTerm = document.getElementById('searchBox').value.toLowerCase();
    const fieldFilter = document.getElementById('fieldFilter').value;
    const centuryFilter = document.getElementById('centuryFilter').value;
    const continentFilter = document.getElementById('continentFilter').value;
    
    filteredData = womenData.filter(person => {
        // Search filter
        const matchesSearch = searchTerm === '' || 
            person.name.toLowerCase().includes(searchTerm) ||
            person.region.toLowerCase().includes(searchTerm) ||
            person.field_or_role.toLowerCase().includes(searchTerm) ||
            person.summary.toLowerCase().includes(searchTerm);
        
        // Field filter
        let matchesField = true;
        if (fieldFilter) {
            matchesField = person.field_or_role === fieldFilter;
        }
        
        // Century filter
        let matchesCentury = true;
        if (centuryFilter) {
            const centuryOrYear = person.century_or_year.toLowerCase();
            if (centuryFilter === 'Ancient (300-1000)') {
                matchesCentury = centuryOrYear.includes('9th') || centuryOrYear.includes('10th') || 
                                centuryOrYear.includes('1st century') || centuryOrYear.includes('2nd century');
            } else if (centuryFilter === 'Medieval (1000-1500)') {
                matchesCentury = centuryOrYear.includes('11th') || centuryOrYear.includes('12th') || 
                                centuryOrYear.includes('13th') || centuryOrYear.includes('14th');
            } else if (centuryFilter === 'Early Modern (1500-1800)') {
                matchesCentury = centuryOrYear.includes('16th') || centuryOrYear.includes('17th') || 
                                centuryOrYear.includes('18th');
            } else if (centuryFilter === '19th Century (1800-1900)') {
                matchesCentury = centuryOrYear.includes('19th') || centuryOrYear.includes('184') || 
                                centuryOrYear.includes('185') || centuryOrYear.includes('186') || 
                                centuryOrYear.includes('187') || centuryOrYear.includes('188') || 
                                centuryOrYear.includes('189');
            } else if (centuryFilter === '20th Century (1900-2000)') {
                matchesCentury = centuryOrYear.includes('20th') || centuryOrYear.includes('191') || 
                                centuryOrYear.includes('192') || centuryOrYear.includes('193') || 
                                centuryOrYear.includes('194') || centuryOrYear.includes('195') || 
                                centuryOrYear.includes('196') || centuryOrYear.includes('197') || 
                                centuryOrYear.includes('198') || centuryOrYear.includes('199');
            } else if (centuryFilter === 'Contemporary') {
                matchesCentury = centuryOrYear.includes('contemporary') || centuryOrYear.includes('present') || 
                                centuryOrYear.includes('active') || centuryOrYear.includes('202');
            }
        }
        
        // Continent filter
        let matchesContinent = true;
        if (continentFilter) {
            const region = person.region.toLowerCase();
            if (continentFilter === 'Africa') {
                matchesContinent = region.includes('ghana') || region.includes('cameroon') || 
                                  region.includes('sudan') || region.includes('kush') || 
                                  region.includes('nubia') || region.includes('kongo') || 
                                  region.includes('angola') || region.includes('drc');
            } else if (continentFilter === 'Asia') {
                matchesContinent = region.includes('china') || region.includes('india') || 
                                  region.includes('philippines') || region.includes('kolkata') || 
                                  region.includes('jiangsu');
            } else if (continentFilter === 'Europe') {
                matchesContinent = region.includes('spain') || region.includes('córdoba') || 
                                  region.includes('al-andalus');
            } else if (continentFilter === 'North America') {
                matchesContinent = region.includes('mexico') || region.includes('chiapas');
            } else if (continentFilter === 'South America') {
                matchesContinent = region.includes('brazil') || region.includes('ecuador') || 
                                  region.includes('colombia') || region.includes('rio de janeiro');
            } else if (continentFilter === 'Middle East') {
                matchesContinent = region.includes('baghdad') || region.includes('iraq') || 
                                  region.includes('syria') || region.includes('aleppo') || 
                                  region.includes('damascus') || region.includes('morocco') || 
                                  region.includes('fez') || region.includes('yemen') || 
                                  region.includes('iran') || region.includes('isfahan') || 
                                  region.includes('istanbul') || region.includes('ottoman') || 
                                  region.includes('egypt') || region.includes('delhi');
            }
        }
        
        return matchesSearch && matchesField && matchesCentury && matchesContinent;
    });
    
    displayMarkers();
}

// Modal functionality
function openModal(index) {
    currentPersonIndex = index;
    currentImageIndex = 0;
    const person = womenData[index];
    
    // Display first image or placeholder
    displayCurrentImage(person);
    
    document.getElementById('modal-name').textContent = person.name;
    document.getElementById('modal-year').textContent = person.century_or_year;
    document.getElementById('modal-location').textContent = person.region;
    document.getElementById('modal-work').textContent = person.summary;
    document.getElementById('modal-source').innerHTML = person.sources.map(source => `<li>${source}</li>`).join('');
    
    document.getElementById('popup-modal').style.display = 'block';
}

// Display current image from image_links array
function displayCurrentImage(person) {
    const imgElement = document.getElementById('modal-img');
    const imageLinks = person.image_links || [];
    
    if (imageLinks.length > 0) {
        // For now, show the first image link as text since these are descriptions
        // In a real implementation, you would have actual image URLs
        imgElement.src = '';
        imgElement.alt = person.name;
        imgElement.style.display = 'none';
        
        // Create a placeholder or show image description
        const imageContainer = imgElement.parentElement;
        if (!imageContainer.querySelector('.image-placeholder')) {
            const placeholder = document.createElement('div');
            placeholder.className = 'image-placeholder';
            placeholder.innerHTML = `
                <div style="
                    width: 100%; 
                    height: 300px; 
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                    border-radius: 15px; 
                    display: flex; 
                    align-items: center; 
                    justify-content: center; 
                    color: white; 
                    font-size: 1.2rem; 
                    text-align: center; 
                    padding: 20px;
                ">
                    <div>
                        <div style="font-size: 3rem; margin-bottom: 10px;">🖼️</div>
                        <div>Historical Image Available</div>
                        <div style="font-size: 0.9rem; margin-top: 10px; opacity: 0.8;">
                            ${imageLinks[currentImageIndex]}
                        </div>
                        ${imageLinks.length > 1 ? `
                            <div style="margin-top: 15px;">
                                <button onclick="nextImage(${currentPersonIndex})" style="
                                    background: rgba(255,255,255,0.2); 
                                    border: 1px solid white; 
                                    color: white; 
                                    padding: 8px 15px; 
                                    border-radius: 20px; 
                                    cursor: pointer;
                                    margin: 0 5px;
                                ">Next Image</button>
                                <div style="font-size: 0.8rem; margin-top: 5px;">
                                    ${currentImageIndex + 1} of ${imageLinks.length}
                                </div>
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;
            imageContainer.appendChild(placeholder);
        } else {
            // Update existing placeholder
            const placeholder = imageContainer.querySelector('.image-placeholder');
            placeholder.querySelector('.image-placeholder > div > div:nth-child(3)').textContent = imageLinks[currentImageIndex];
            if (imageLinks.length > 1) {
                placeholder.querySelector('.image-placeholder > div > div:nth-child(5) > div').textContent = `${currentImageIndex + 1} of ${imageLinks.length}`;
            }
        }
    } else {
        imgElement.style.display = 'none';
        const imageContainer = imgElement.parentElement;
        if (!imageContainer.querySelector('.image-placeholder')) {
            const placeholder = document.createElement('div');
            placeholder.className = 'image-placeholder';
            placeholder.innerHTML = `
                <div style="
                    width: 100%; 
                    height: 300px; 
                    background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); 
                    border-radius: 15px; 
                    display: flex; 
                    align-items: center; 
                    justify-content: center; 
                    color: white; 
                    font-size: 1.5rem;
                ">
                    <div style="text-align: center;">
                        <div style="font-size: 4rem; margin-bottom: 10px;">👤</div>
                        <div>No Image Available</div>
                    </div>
                </div>
            `;
            imageContainer.appendChild(placeholder);
        }
    }
}

// Navigate to next image
function nextImage(personIndex) {
    const person = womenData[personIndex];
    const imageLinks = person.image_links || [];
    
    if (imageLinks.length > 1) {
        currentImageIndex = (currentImageIndex + 1) % imageLinks.length;
        displayCurrentImage(person);
    }
}

function closeModal() {
    document.getElementById('popup-modal').style.display = 'none';
    
    // Clean up image placeholders
    const imageContainer = document.getElementById('modal-img').parentElement;
    const placeholder = imageContainer.querySelector('.image-placeholder');
    if (placeholder) {
        placeholder.remove();
    }
    
    // Reset image element
    const imgElement = document.getElementById('modal-img');
    imgElement.style.display = 'block';
    imgElement.src = '';
    imgElement.alt = '';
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
