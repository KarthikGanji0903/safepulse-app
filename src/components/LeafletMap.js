import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useLanguage } from '../context/LanguageContext.js';

export function LeafletMap({ latitude, longitude, accuracy = 10, label = null }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const { t } = useLanguage();

  const displayLabel = label || t('location_current_title', 'Current Location');
  const latText = t('detail_label_lat', 'Lat');
  const lngText = t('detail_label_lng', 'Lng');
  const accText = t('detail_label_accuracy', 'Accuracy');

  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (latitude == null || longitude == null) return;

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (isNaN(lat) || isNaN(lng)) return;

    // Custom pulse marker icon
    const customIcon = L.divIcon({
      className: 'custom-pulse-marker',
      html: `
        <div style="position: relative; width: 24px; height: 24px;">
          <div style="position: absolute; width: 24px; height: 24px; border-radius: 50%; background: rgba(0, 240, 255, 0.4); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          <div style="position: absolute; top: 4px; left: 4px; width: 16px; height: 16px; border-radius: 50%; background: #00F0FF; border: 2px solid #060913; box-shadow: 0 0 10px #00F0FF;"></div>
        </div>
      `,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [lat, lng],
        zoom: 15,
        zoomControl: true
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
      }).addTo(map);

      mapInstanceRef.current = map;
    } else {
      mapInstanceRef.current.setView([lat, lng], 15);
    }

    const map = mapInstanceRef.current;

    // Remove old marker/circle if present
    if (markerRef.current) markerRef.current.remove();
    if (circleRef.current) circleRef.current.remove();

    // Add marker
    markerRef.current = L.marker([lat, lng], { icon: customIcon })
      .addTo(map)
      .bindPopup(`<strong>${displayLabel}</strong><br/>${latText}: ${lat.toFixed(5)}<br/>${lngText}: ${lng.toFixed(5)}<br/>${accText}: ~${Math.round(accuracy)}m`)
      .openPopup();

    // Add accuracy radius circle
    if (accuracy && accuracy > 0) {
      circleRef.current = L.circle([lat, lng], {
        radius: accuracy,
        color: '#00F0FF',
        fillColor: '#00F0FF',
        fillOpacity: 0.15,
        weight: 1.5
      }).addTo(map);
    }

    return () => {
      // In strict mode or on unmount, invalidate map size
      map.invalidateSize();
    };
  }, [latitude, longitude, accuracy, displayLabel, latText, lngText, accText]);

  // Cleanup map instance on component unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  return (
    <div className="w-full h-full min-h-[350px] relative rounded-2xl overflow-hidden border border-white/10 shadow-inner">
      <div ref={mapContainerRef} className="w-full h-full min-h-[350px]" />
    </div>
  );
}
