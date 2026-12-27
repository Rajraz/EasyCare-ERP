import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { ExternalLink, LocateFixed } from 'lucide-react';
import { formatDistance } from '../../lib/geo';

interface AttendanceGeofenceMapProps {
  centerLat: number;
  centerLng: number;
  locationName: string;
  radiusMeters: number;
  userCoords: { latitude: number; longitude: number } | null;
  distanceMeters: number | null;
  heightClass?: string;
}

export const AttendanceGeofenceMap: React.FC<AttendanceGeofenceMapProps> = ({
  centerLat,
  centerLng,
  locationName,
  radiusMeters,
  userCoords,
  distanceMeters,
  heightClass = 'h-[320px] sm:h-[360px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const [mapStyle, setMapStyle] = useState<'road' | 'satellite'>('road');

  const inRange = distanceMeters !== null && distanceMeters <= radiusMeters;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 17,
      zoomControl: true,
      attributionControl: true,
    });

    const googleRoad = L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 20,
      attribution: '&copy; Google Maps',
    }).addTo(map);

    tileLayerRef.current = googleRoad;
    overlayGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Ensure proper tile sizing when mounted inside a modal
    const t1 = window.setTimeout(() => map.invalidateSize(), 120);
    const t2 = window.setTimeout(() => map.invalidateSize(), 350);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      map.remove();
      mapRef.current = null;
      overlayGroupRef.current = null;
      tileLayerRef.current = null;
    };
  }, [centerLat, centerLng]);

  // Switch Google Maps Road / Satellite tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const lyrs = mapStyle === 'satellite' ? 'y' : 'm';
    const nextLayer = L.tileLayer(`https://mt{s}.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}`, {
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 20,
      attribution: '&copy; Google Maps',
    }).addTo(map);
    tileLayerRef.current = nextLayer;
  }, [mapStyle]);

  // Update geofence circle, hospital pin, user GPS marker, and connecting line
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const circleColor =
      distanceMeters === null ? '#2563eb' : inRange ? '#10b981' : '#e11d48';

    // Geofence Radius Circle
    const circle = L.circle([centerLat, centerLng], {
      radius: radiusMeters,
      color: circleColor,
      weight: 2.5,
      fillColor: circleColor,
      fillOpacity: 0.16,
    }).addTo(group);

    // Tagged Hospital Location Pin (custom SVG divIcon — avoids Vite image path issues)
    const hospitalIcon = L.divIcon({
      className: 'custom-geofence-pin',
      html: `<div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
        <div style="width:26px;height:26px;border-radius:9999px;background:#0f172a;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#38bdf8;font-weight:800;font-size:12px;">H</div>
      </div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    L.marker([centerLat, centerLng], { icon: hospitalIcon })
      .addTo(group)
      .bindPopup(
        `<div style="font-size:12px;line-height:1.4;">
          <strong>${locationName}</strong><br/>
          Allowed Radius: <b>${radiusMeters} m</b><br/>
          <span style="color:#64748b;font-family:monospace;font-size:10px;">${centerLat.toFixed(6)}, ${centerLng.toFixed(6)}</span>
        </div>`
      );

    // User's Current Live GPS Marker
    if (userCoords) {
      const userColor = inRange ? '#2563eb' : '#e11d48';
      const userIcon = L.divIcon({
        className: 'custom-user-gps-pin',
        html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;inset:0;border-radius:9999px;background:${userColor};opacity:0.28;animation:ping 1.6s cubic-bezier(0,0,0.2,1) infinite;"></span>
          <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:${userColor};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></span>
        </div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      L.marker([userCoords.latitude, userCoords.longitude], { icon: userIcon })
        .addTo(group)
        .bindPopup(
          `<div style="font-size:12px;line-height:1.4;">
            <strong>Your Current Location</strong><br/>
            Distance: <b>${distanceMeters !== null ? formatDistance(distanceMeters) : '—'}</b> from center<br/>
            Status: <b style="color:${inRange ? '#059669' : '#e11d48'};">${inRange ? 'Inside Allowed Radius' : 'Outside Radius'}</b>
          </div>`
        );

      // Dashed connecting line between current position and location center
      L.polyline(
        [
          [centerLat, centerLng],
          [userCoords.latitude, userCoords.longitude],
        ],
        {
          color: inRange ? '#059669' : '#e11d48',
          weight: 2,
          dashArray: '6 6',
          opacity: 0.85,
        }
      ).addTo(group);

      const bounds = circle.getBounds().extend([userCoords.latitude, userCoords.longitude]);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 18 });
    } else {
      map.fitBounds(circle.getBounds(), { padding: [36, 36], maxZoom: 18 });
    }
  }, [centerLat, centerLng, locationName, radiusMeters, userCoords, distanceMeters, inRange]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    const circle = L.circle([centerLat, centerLng], { radius: radiusMeters });
    const bounds = circle.getBounds();
    if (userCoords) bounds.extend([userCoords.latitude, userCoords.longitude]);
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 18 });
  };

  const gmapsUrl = userCoords
    ? `https://www.google.com/maps/dir/?api=1&origin=${userCoords.latitude},${userCoords.longitude}&destination=${centerLat},${centerLng}`
    : `https://www.google.com/maps/search/?api=1&query=${centerLat},${centerLng}`;

  return (
    <div className="space-y-2">
      <div className="relative rounded-lg overflow-hidden border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900">
        <div ref={containerRef} className={`w-full ${heightClass} z-0`} />

        {/* Map Style Switcher (Road / Satellite) */}
        <div className="absolute top-2.5 right-2.5 z-[400] flex items-center gap-1 bg-white/95 dark:bg-zinc-900/95 backdrop-blur border border-zinc-200 dark:border-zinc-700 rounded-md p-0.5 shadow-sm text-[11px]">
          {(['road', 'satellite'] as const).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => setMapStyle(style)}
              className={`px-2.5 py-1 rounded font-medium capitalize transition-colors ${
                mapStyle === style
                  ? 'bg-blue-600 text-white'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              {style}
            </button>
          ))}
        </div>

        {/* Recenter Button */}
        <button
          type="button"
          onClick={handleRecenter}
          title="Fit radius circle & my location"
          className="absolute bottom-3 right-2.5 z-[400] px-2.5 py-1.5 rounded-md bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-700 shadow-sm text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 inline-flex items-center gap-1"
        >
          <LocateFixed className="w-3.5 h-3.5 text-blue-600" />
          Recenter
        </button>
      </div>

      {/* Legend & External Google Maps Link */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-slate-900 text-sky-400 text-[9px] font-bold inline-flex items-center justify-center border border-white shadow-sm">
              H
            </span>
            Tagged Location
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-3 h-3 rounded-full border-2 ${
                distanceMeters === null
                  ? 'border-blue-600 bg-blue-500/20'
                  : inRange
                  ? 'border-emerald-600 bg-emerald-500/20'
                  : 'border-rose-600 bg-rose-500/20'
              }`}
            />
            {radiusMeters}m Geofence Circle
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-2.5 h-2.5 rounded-full border border-white shadow-sm ${
                distanceMeters !== null && !inRange ? 'bg-rose-600' : 'bg-blue-600'
              }`}
            />
            Your Current Location
          </span>
        </div>
        <a
          href={gmapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 dark:text-blue-400 hover:underline font-medium inline-flex items-center gap-1"
        >
          Open in Google Maps
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
};
