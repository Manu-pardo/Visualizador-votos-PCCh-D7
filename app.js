// Initialize Map
const map = L.map('map', {
    zoomControl: false
}).setView([-33.4, -71.5], 10);

L.control.zoom({
    position: 'topright'
}).addTo(map);

L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 20
}).addTo(map);

// Create a custom pane for locales so they always appear above polygons
map.createPane('localesPane');
map.getPane('localesPane').style.zIndex = 450;

// State
let currentElection = 'votos_pres1';
let geojsonLayer;
let localesLayer;

// Max votes reference for color scale
const maxVotesRef = {
    'votos_pres1': 50000,
    'votos_pres2': 60000,
    'votos_sen': 20000,
    'votos_dip': 15000
};

// Color scale
function getColor(votes, maxVal) {
    if (votes === 0) return '#fee2e2'; // Lightest for 0
    const ratio = votes / maxVal;
    
    return ratio > 0.8 ? '#7f1d1d' :
           ratio > 0.6 ? '#991b1b' :
           ratio > 0.4 ? '#b91c1c' :
           ratio > 0.2 ? '#dc2626' :
           ratio > 0.1 ? '#ef4444' :
           ratio > 0.05 ? '#f87171' :
           '#fca5a5';
}

function stylePolygon(feature) {
    const votes = feature.properties[currentElection] || 0;
    const maxVal = maxVotesRef[currentElection] || 50000;
    return {
        fillColor: getColor(votes, maxVal),
        weight: 1.5,
        opacity: 1,
        color: 'rgba(255,255,255,0.2)',
        dashArray: '3',
        fillOpacity: 0.7
    };
}

function highlightFeature(e) {
    const layer = e.target;
    layer.setStyle({
        weight: 3,
        color: '#fff',
        dashArray: '',
        fillOpacity: 0.9
    });
    if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
        layer.bringToFront();
    }
}

function resetHighlight(e) {
    geojsonLayer.resetStyle(e.target);
}

function getCandidateName() {
    const select = document.getElementById('election-select');
    return select.options[select.selectedIndex].text;
}

function onEachFeature(feature, layer) {
    layer.on({
        mouseover: highlightFeature,
        mouseout: resetHighlight
    });

    const nombre = feature.properties.Nombre || 'Desconocido';
    const comuna = feature.properties.Comuna || '';
    const votes = feature.properties[currentElection] || 0;
    const candidate = getCandidateName().split('(')[1].replace(')', '');

    const tooltipContent = `
        <div class="tooltip-title">${nombre} <span style="font-size: 0.8em; color: #94a3b8;">(${comuna})</span></div>
        <div class="tooltip-stat highlight">
            <span>${candidate}:</span>
            <span>${votes.toLocaleString('es-CL')} votos</span>
        </div>
    `;

    layer.bindTooltip(tooltipContent, {
        className: 'custom-tooltip',
        sticky: true
    });
}

function updateMap() {
    if (geojsonLayer) {
        geojsonLayer.eachLayer(function(layer) {
            // Update Style
            layer.setStyle(stylePolygon(layer.feature));
            // Update Tooltip
            const feature = layer.feature;
            const nombre = feature.properties.Nombre || 'Desconocido';
            const comuna = feature.properties.Comuna || '';
            const votes = feature.properties[currentElection] || 0;
            const candidate = getCandidateName().split('(')[1].replace(')', '');

            const tooltipContent = `
                <div class="tooltip-title">${nombre} <span style="font-size: 0.8em; color: #94a3b8;">(${comuna})</span></div>
                <div class="tooltip-stat highlight">
                    <span>${candidate}:</span>
                    <span>${votes.toLocaleString('es-CL')} votos</span>
                </div>
            `;
            layer.setTooltipContent(tooltipContent);
        });
    }

    if (localesLayer) {
        localesLayer.eachLayer(function(layer) {
            const props = layer.feature.properties;
            const votes = props[currentElection] || 0;
            const candidate = getCandidateName().split('(')[1].replace(')', '');

            const tooltipContent = `
                <div class="tooltip-title">${props.Local}</div>
                <div class="tooltip-stat"><span>Comuna:</span> <span>${props.Comuna}</span></div>
                <div class="tooltip-stat"><span>Dirección:</span> <span>${props.Direccion}</span></div>
                <div class="tooltip-stat highlight" style="margin-top: 8px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 8px;">
                    <span>${candidate}:</span>
                    <span>${votes.toLocaleString('es-CL')} votos</span>
                </div>
            `;
            layer.setTooltipContent(tooltipContent);
        });
    }
}

// Event Listener for Dropdown
document.getElementById('election-select').addEventListener('change', function(e) {
    currentElection = e.target.value;
    const candidate = getCandidateName().split('(')[1].replace(')', '');
    document.getElementById('candidate-name').innerText = candidate;
    updateMap();
});

// Load data
Promise.all([
    fetch('district7_heatmap.geojson').then(r => r.json()),
    fetch('locales_data.geojson').then(r => r.json())
]).then(([heatmapData, localesData]) => {
    
    geojsonLayer = L.geoJSON(heatmapData, {
        style: stylePolygon,
        onEachFeature: onEachFeature
    }).addTo(map);

    map.fitBounds(geojsonLayer.getBounds());

    const markerOptions = {
        radius: 5,
        fillColor: "#fbbf24", // yellow/amber
        color: "#fff",
        weight: 1.5,
        opacity: 1,
        fillOpacity: 0.9,
        pane: 'localesPane'
    };

    localesLayer = L.geoJSON(localesData, {
        pointToLayer: function (feature, latlng) {
            return L.circleMarker(latlng, markerOptions);
        },
        onEachFeature: function(feature, layer) {
            const props = feature.properties;
            const votes = props[currentElection] || 0;
            const candidate = getCandidateName().split('(')[1].replace(')', '');

            const tooltipContent = `
                <div class="tooltip-title">${props.Local}</div>
                <div class="tooltip-stat"><span>Comuna:</span> <span>${props.Comuna}</span></div>
                <div class="tooltip-stat"><span>Dirección:</span> <span>${props.Direccion}</span></div>
                <div class="tooltip-stat highlight" style="margin-top: 8px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 8px;">
                    <span>${candidate}:</span>
                    <span>${votes.toLocaleString('es-CL')} votos</span>
                </div>
            `;
            layer.bindTooltip(tooltipContent, {
                className: 'custom-tooltip',
                direction: 'top'
            });
        }
    }).addTo(map);

    document.getElementById('loading').classList.add('hidden');

}).catch(error => {
    console.error('Error loading data:', error);
    document.getElementById('loading').innerHTML = '<p>Error cargando los datos. Revisa la consola.</p>';
});

// Export to PDF functionality
document.getElementById('download-pdf').addEventListener('click', function() {
    const btn = this;
    const originalText = btn.innerText;
    btn.innerText = 'Generando...';
    btn.disabled = true;

    const element = document.querySelector('.app-container');
    const opt = {
        margin:       0,
        filename:     'Mapa_Elecciones_D7.pdf',
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true },
        jsPDF:        { unit: 'px', format: [element.offsetWidth, element.offsetHeight], orientation: 'landscape' }
    };

    html2pdf().set(opt).from(element).save().then(() => {
        btn.innerText = originalText;
        btn.disabled = false;
    }).catch(err => {
        console.error('Error generating PDF:', err);
        btn.innerText = 'Error al exportar';
        setTimeout(() => {
            btn.innerText = originalText;
            btn.disabled = false;
        }, 3000);
    });
});
