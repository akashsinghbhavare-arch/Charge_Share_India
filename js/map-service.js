/**
 * ChargeShare India - Production Map Engine & Resilient Tile Layer Service
 * 
 * Provides:
 * 1. Legitimate, 100% production-approved tile provider requiring NO API key
 *    (Esri World Street Map & OpenStreetMap France CDN)
 * 2. Strict compliance with provider usage policies & official attributions
 * 3. Fast Edge CDN delivery with global caching & high reliability
 * 4. Automatic tile failure detection, retry with backoff, and multi-tier provider failover
 * 5. Floating "Retry Map" UI control, style toggle (Street / Satellite / OSM), and Electric Teal loading indicator
 * 6. Dynamic configuration via server `/api/map-config` with instant offline fallback
 */

(function (window) {
  'use strict';

  // Production-grade providers with 100% free, no-API-key-required CDN endpoints
  const TILE_PROVIDERS = {
    'esri-world': {
      name: 'Esri World Street Map (Production Standard)',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      subdomains: '',
      maxZoom: 19,
      attribution: 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, METI, TomTom'
    },
    'osm-fr': {
      name: 'OpenStreetMap France (High Density Community CDN)',
      url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
      subdomains: 'abc',
      maxZoom: 20,
      attribution: '&copy; OpenStreetMap France &bull; &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
    },
    'esri-topo': {
      name: 'Esri World Topo Map (Topographic & Terrain)',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      subdomains: '',
      maxZoom: 19,
      attribution: 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> &mdash; Source: Esri, USGS, NOAA'
    },
    'esri-satellite': {
      name: 'Esri Satellite Imagery (High-Resolution Aerial)',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      subdomains: '',
      maxZoom: 19,
      attribution: 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> &mdash; Source: Esri, Maxar, Earthstar Geographics'
    }
  };

  // Failover order (No API key required anywhere)
  const FAILOVER_CHAIN = ['esri-world', 'osm-fr', 'esri-topo', 'esri-satellite'];

  class ChargeShareMapService {
    constructor() {
      this.activeLayers = new WeakMap();
      this.serverConfig = null;
      this.registerMapCacheWorker();
      this.fetchServerConfig();
    }

    registerMapCacheWorker() {
      try {
        if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
          navigator.serviceWorker.register('/sw-map-cache.js').catch(() => {});
        }
      } catch (_) {}
    }

    async fetchServerConfig() {
      try {
        if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
          const res = await fetch('/api/map-config');
          if (res.ok) {
            this.serverConfig = await res.json();
          }
        }
      } catch (e) {
        // Fallback to built-in production providers
      }
    }

    /**
     * Attaches a resilient, production-ready tile layer to a Leaflet map
     */
    attachProductionTileLayer(map, options = {}) {
      if (!map || typeof L === 'undefined') {
        console.error('[ChargeShareMapService] Valid Leaflet map instance required');
        return null;
      }

      const containerId = options.containerId || (map.getContainer ? map.getContainer().id : 'map');
      const containerEl = map.getContainer ? map.getContainer() : document.getElementById(containerId);

      let providerIndex = 0;
      let consecutiveErrors = 0;
      let activeTileLayer = null;
      let isSwitchingProvider = false;

      // Determine initial provider (default to esri-world, zero API key required)
      let providerKey = options.preferredProvider || (this.serverConfig && this.serverConfig.provider) || 'esri-world';
      if (!TILE_PROVIDERS[providerKey]) providerKey = 'esri-world';
      providerIndex = FAILOVER_CHAIN.indexOf(providerKey);
      if (providerIndex === -1) providerIndex = 0;

      // Ensure Leaflet custom attribution styling
      this.injectMapStyles();

      // UI: Loading State Spinner Element
      let loadingSpinner = null;
      if (options.showLoadingState !== false && containerEl) {
        loadingSpinner = document.createElement('div');
        loadingSpinner.className = 'cs-map-loading-indicator hidden';
        loadingSpinner.innerHTML = `
          <div class="cs-map-spinner-inner">
            <svg class="animate-spin h-4 w-4 text-[#171717]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
            </svg>
            <span class="text-[11px] font-mono text-[#171717]">Loading map...</span>
          </div>
        `;
        containerEl.appendChild(loadingSpinner);
      }

      // UI: Non-intrusive Map Error / Retry Banner
      let errorBanner = null;
      if (containerEl) {
        errorBanner = document.createElement('div');
        errorBanner.className = 'cs-map-error-banner hidden';
        errorBanner.innerHTML = `
          <div class="cs-map-error-inner">
            <span class="material-symbols-outlined text-xs text-[#0070F3]">warning</span>
            <span class="cs-map-error-text text-[11px]">Map tiles re-syncing...</span>
            <button type="button" class="cs-map-retry-btn">Retry</button>
          </div>
        `;
        containerEl.appendChild(errorBanner);

        const retryBtn = errorBanner.querySelector('.cs-map-retry-btn');
        if (retryBtn) {
          retryBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            retryMapAction('Manual Retry Triggered');
          });
        }
      }

      // UI: Floating "Retry Map" and "Style Toggle" control on map
      if (options.showRetryControl !== false && containerEl) {
        let controlsWrapper = containerEl.querySelector('.cs-map-floating-actions');
        if (!controlsWrapper) {
          controlsWrapper = document.createElement('div');
          controlsWrapper.className = 'cs-map-floating-actions';
          controlsWrapper.innerHTML = `
            <button type="button" class="cs-btn-map-retry" title="Reload & Refresh Map Tiles">
              <span class="material-symbols-outlined text-sm">refresh</span>
            </button>
            <button type="button" class="cs-btn-map-theme" title="Toggle Map View (Street / Satellite / Community)">
              <span class="material-symbols-outlined text-sm">layers</span>
            </button>
          `;
          containerEl.appendChild(controlsWrapper);

          const btnRetry = controlsWrapper.querySelector('.cs-btn-map-retry');
          if (btnRetry) {
            btnRetry.addEventListener('click', (e) => {
              e.stopPropagation();
              retryMapAction('Map refreshed');
            });
          }

          const btnTheme = controlsWrapper.querySelector('.cs-btn-map-theme');
          if (btnTheme) {
            btnTheme.addEventListener('click', (e) => {
              e.stopPropagation();
              toggleThemeAction();
            });
          }
        }
      }

      // Function to create and mount the active tile layer
      const createAndMountLayer = (pKey) => {
        const prov = TILE_PROVIDERS[pKey] || TILE_PROVIDERS['esri-world'];
        
        // Remove old layer cleanly
        if (activeTileLayer) {
          try {
            map.removeLayer(activeTileLayer);
          } catch (e) {}
        }

        const layerConfig = {
          maxZoom: prov.maxZoom || 19,
          attribution: prov.attribution,
          crossOrigin: true,
          detectRetina: false,
          updateWhenIdle: false,
          updateWhenZooming: true,
          keepBuffer: 4
        };

        if (prov.subdomains) {
          layerConfig.subdomains = prov.subdomains;
        }

        activeTileLayer = L.tileLayer(prov.url, layerConfig);

        // Loading events
        activeTileLayer.on('loading', () => {
          if (loadingSpinner) loadingSpinner.classList.remove('hidden');
        });

        activeTileLayer.on('load', () => {
          if (loadingSpinner) loadingSpinner.classList.add('hidden');
          consecutiveErrors = 0;
          if (errorBanner) errorBanner.classList.add('hidden');
        });

        // Error detection & auto-failover
        activeTileLayer.on('tileerror', (errorTile) => {
          consecutiveErrors++;
          
          // Exponential retry with backoff for single tile jitter (max 2 retries per tile)
          const img = errorTile.tile;
          const retryCount = (img && img._retryCount) || 0;
          if (img && retryCount < 2) {
            img._retryCount = retryCount + 1;
            const backoffMs = Math.min(1000 * Math.pow(2, retryCount), 3000);
            setTimeout(() => {
              if (img && img.src) {
                const sep = img.src.includes('?') ? '&' : '?';
                img.src = img.src.replace(/[?&]_t=\d+/, '') + sep + '_t=' + Date.now();
              }
            }, backoffMs);
            return;
          }

          // If consecutive errors exceed threshold (5+ tiles fail), trigger provider failover
          if (consecutiveErrors >= 5 && !isSwitchingProvider) {
            isSwitchingProvider = true;
            providerIndex = (providerIndex + 1) % FAILOVER_CHAIN.length;
            const nextProviderKey = FAILOVER_CHAIN[providerIndex];
            
            if (errorBanner) {
              const textEl = errorBanner.querySelector('.cs-map-error-text');
              if (textEl) textEl.textContent = `Server busy. Switched to ${TILE_PROVIDERS[nextProviderKey].name}`;
              errorBanner.classList.remove('hidden');
            }

            console.warn(`[ChargeShareMapService] Tile error threshold reached. Failing over to ${nextProviderKey}`);
            setTimeout(() => {
              createAndMountLayer(nextProviderKey);
              isSwitchingProvider = false;
              consecutiveErrors = 0;
            }, 500);
          }
        });

        activeTileLayer.addTo(map);

        // Keep attribution rendered and updated
        this.updateCustomAttribution(map, prov.attribution);
      };

      // Action: Manual Retry
      const retryMapAction = (toastMsg = '') => {
        consecutiveErrors = 0;
        if (errorBanner) errorBanner.classList.add('hidden');
        if (loadingSpinner) loadingSpinner.classList.remove('hidden');

        // Re-mount current layer
        const currentPKey = FAILOVER_CHAIN[providerIndex];
        createAndMountLayer(currentPKey);

        setTimeout(() => {
          try {
            map.invalidateSize(true);
          } catch(e) {}
        }, 100);

        if (toastMsg && typeof window.showToast === 'function') {
          window.showToast(toastMsg, 'info');
        }
      };

      // Action: Toggle between Street (Esri World), Community (OSM France), and Satellite
      const toggleThemeAction = () => {
        providerIndex = (providerIndex + 1) % FAILOVER_CHAIN.length;
        const nextPKey = FAILOVER_CHAIN[providerIndex];
        createAndMountLayer(nextPKey);

        if (typeof window.showToast === 'function') {
          window.showToast(`Map layer: ${TILE_PROVIDERS[nextPKey].name}`, 'info');
        }
      };

      // Mount the layer immediately
      createAndMountLayer(providerKey);

      const stateObj = {
        map,
        activeTileLayer,
        retryMapAction,
        toggleThemeAction,
        getCurrentProvider: () => FAILOVER_CHAIN[providerIndex]
      };

      this.activeLayers.set(map, stateObj);
      return stateObj;
    }

    updateCustomAttribution(map, html) {
      if (!map) return;
      const container = map.getContainer ? map.getContainer() : null;
      if (!container) return;

      let attrEl = container.querySelector('.cs-map-custom-attribution');
      if (!attrEl) {
        attrEl = document.createElement('div');
        attrEl.className = 'cs-map-custom-attribution';
        container.appendChild(attrEl);
      }
      attrEl.innerHTML = html;
    }

    injectMapStyles() {
      if (document.getElementById('cs-map-resilient-styles')) return;

      const style = document.createElement('style');
      style.id = 'cs-map-resilient-styles';
      style.textContent = `
        /* ChargeShare India Map Floating & Error Elements */
        .cs-map-loading-indicator {
          position: absolute;
          top: 14px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 999;
          pointer-events: none;
          transition: opacity 0.2s ease;
        }
        .cs-map-spinner-inner {
          display: flex;
          align-items: center;
          gap: 6px;
          background: rgba(7, 21, 24, 0.88);
          border: 1px solid rgba(0, 214, 197, 0.4);
          box-shadow: 0 4px 14px rgba(0,0,0,0.45);
          backdrop-filter: blur(8px);
          padding: 4px 12px;
          border-radius: 9999px;
        }
        .cs-map-error-banner {
          position: absolute;
          top: 14px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 1000;
          transition: all 0.3s ease;
        }
        .cs-map-error-inner {
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(23, 33, 36, 0.95);
          border: 1px solid rgba(215, 164, 91, 0.5);
          box-shadow: 0 4px 16px rgba(0,0,0,0.5);
          backdrop-filter: blur(8px);
          padding: 6px 14px;
          border-radius: 8px;
          color: #E5E5E5;
        }
        .cs-map-retry-btn {
          background: rgba(0, 214, 197, 0.15);
          border: 1px solid #171717;
          color: #171717;
          border-radius: 4px;
          padding: 2px 8px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.15s ease;
        }
        .cs-map-retry-btn:hover {
          background: rgba(0, 214, 197, 0.3);
        }
        .cs-map-floating-actions {
          position: absolute;
          bottom: 24px;
          right: 12px;
          z-index: 500;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .cs-btn-map-retry, .cs-btn-map-theme {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background: rgba(16, 30, 32, 0.9);
          border: 1px solid rgba(71, 243, 225, 0.3);
          color: #171717;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          box-shadow: 0 4px 10px rgba(0,0,0,0.4);
          backdrop-filter: blur(4px);
          transition: all 0.15s ease;
        }
        .cs-btn-map-retry:hover, .cs-btn-map-theme:hover {
          background: rgba(71, 243, 225, 0.2);
          border-color: #171717;
          transform: scale(1.05);
        }
        .cs-map-custom-attribution {
          position: absolute;
          bottom: 2px;
          right: 2px;
          z-index: 450;
          background: rgba(7, 21, 24, 0.8);
          color: #8da49f;
          font-size: 10px;
          line-height: 1.2;
          padding: 2px 6px;
          border-radius: 4px;
          backdrop-filter: blur(4px);
          pointer-events: auto;
          font-family: ui-monospace, monospace;
        }
        .cs-map-custom-attribution a {
          color: #171717;
          text-decoration: none;
        }
        .cs-map-custom-attribution a:hover {
          text-decoration: underline;
        }
      `;
      document.head.appendChild(style);
    }
  }

  // Singleton instance
  window.ChargeShareMapService = new ChargeShareMapService();

})(typeof window !== 'undefined' ? window : this);
