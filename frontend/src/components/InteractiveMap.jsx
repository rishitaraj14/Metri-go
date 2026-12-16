import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export function InteractiveMap({
  startCoords,
  endCoords,
  originLabel = 'Origin',
  destLabel = 'Destination',
  routePath,
  nearbyStops = [],
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: startCoords || [13.0827, 80.2707],
      zoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const cartoKey = import.meta.env?.VITE_CARTO_API_KEY?.trim();
    if (cartoKey) {
      L.tileLayer(
        `https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoKey)}`,
        {
          attribution: '&copy; OpenStreetMap &copy; CARTO',
          subdomains: 'abcd',
          maxZoom: 20,
        }
      ).addTo(map);
    } else {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: '&copy; Esri, OpenStreetMap contributors',
          maxZoom: 16,
        }
      ).addTo(map);
    }

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (routePath && routePath.length > 0) {
      L.polyline(routePath, {
        color: '#bf5af2',
        weight: 4,
        opacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(group);
    }

    if (startCoords) {
      L.marker(startCoords, {
        icon: L.divIcon({
          className: 'glow-marker-start',
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
      })
        .bindPopup(`<strong>Origin:</strong> ${originLabel}`)
        .addTo(group);
    }

    if (endCoords) {
      L.marker(endCoords, {
        icon: L.divIcon({
          className: 'glow-marker-end',
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
      })
        .bindPopup(`<strong>Destination:</strong> ${destLabel}`)
        .addTo(group);
    }

    nearbyStops.forEach((stop) => {
      L.marker([stop.lat, stop.lon], {
        icon: L.divIcon({
          className: 'glow-marker-stop',
          iconSize: [10, 10],
          iconAnchor: [5, 5],
        }),
      })
        .bindPopup(`<strong>${stop.name}</strong><br/>${stop.distanceKm} km from ${stop.near}`)
        .addTo(group);
    });

    if (routePath && routePath.length > 1) {
      map.fitBounds(L.latLngBounds(routePath), { padding: [40, 40] });
    } else if (startCoords && endCoords) {
      map.fitBounds(L.latLngBounds([startCoords, endCoords]), { padding: [48, 48] });
    } else if (startCoords) {
      map.setView(startCoords, 13);
    }
  }, [startCoords, endCoords, originLabel, destLabel, routePath, nearbyStops]);

  return (
    <div style={{ height: '100%', width: '100%', minHeight: '350px', position: 'relative' }}>
      <div ref={containerRef} style={{ height: '100%', width: '100%' }} />
    </div>
  );
}
