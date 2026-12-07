import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { LABEL_SHORT, type Label, type Level } from '../lib/media';

export interface MapPoint {
  lat: number;
  lng: number;
  level: Level;
  label: Label;
  status: string;
  createdAt: string;
}

const LEVEL_COLOR: Record<Level, string> = {
  merah: '#BF0715',
  kuning: '#B56100',
  hijau: '#008955',
};

export function CaseMap({ points }: { points: MapPoint[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || points.length === 0) return;

    const map = L.map(el, {
      zoomControl: true,
      attributionControl: true,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);

    const bounds = L.latLngBounds([]);
    for (const pt of points) {
      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius: pt.level === 'merah' ? 9 : 8,
        fillColor: LEVEL_COLOR[pt.level],
        color: '#FFFFFF',
        weight: 2.5,
        fillOpacity: 0.92,
      }).addTo(map);

      const popupEl = document.createElement('div');
      popupEl.style.fontFamily = 'sans-serif';
      popupEl.style.fontSize = '13px';

      const levelStrong = document.createElement('strong');
      levelStrong.textContent = pt.level.toUpperCase();
      popupEl.appendChild(levelStrong);
      popupEl.appendChild(document.createTextNode(` · ${LABEL_SHORT[pt.label]}`));
      popupEl.appendChild(document.createElement('br'));

      const statusSpan = document.createElement('span');
      statusSpan.textContent = `Status: ${pt.status}`;
      popupEl.appendChild(statusSpan);

      marker.bindPopup(popupEl);
      bounds.extend([pt.lat, pt.lng]);
    }

    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 12 });
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [points]);

  return (
    <div
      ref={containerRef}
      aria-label="Peta sebaran titik kasus anonim"
      className="w-full h-56 rounded-[16px] overflow-hidden bg-[#E9EEF2] z-10"
    />
  );
}
