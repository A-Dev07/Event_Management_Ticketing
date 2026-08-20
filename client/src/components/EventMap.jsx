import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { divIcon } from 'leaflet';
import { FiExternalLink } from 'react-icons/fi';
import 'leaflet/dist/leaflet.css';

/*
 * Leaflet's default marker points at PNGs via relative URLs that Vite doesn't
 * rewrite, so markers silently vanish in a production build. A divIcon is
 * pure HTML/CSS — no assets to resolve, and it matches the brand gradient.
 */
const pin = divIcon({
  className: '',
  html: `
    <div style="
      width:28px;height:28px;border-radius:50% 50% 50% 0;
      background:#ff4911;
      transform:rotate(-45deg);border:2.5px solid #161412;
      box-shadow:2px 2px 0 0 #161412;
    "></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -30],
});

/**
 * Venue map.
 *
 * OpenStreetMap via Leaflet rather than Google Maps — Google's JS API requires
 * a billing card even on the free tier. No API key, no card, same result for
 * showing a pin.
 *
 * Renders nothing when coordinates are missing, since most events are seeded
 * without them and an empty grey box looks broken.
 */
export default function EventMap({ lat, lng, title, venue, zoom = 14, height = 320 }) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;

  const directions = `https://www.openstreetmap.org/directions?to=${lat},${lng}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
      <MapContainer
        center={[lat, lng]}
        zoom={zoom}
        // Scroll-wheel zoom hijacks the page scroll when the cursor crosses
        // the map. Users can still zoom with the +/- controls or a pinch.
        scrollWheelZoom={false}
        style={{ height, width: '100%' }}
        aria-label={`Map showing ${venue}`}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <Marker position={[lat, lng]} icon={pin}>
          <Popup>
            <strong>{title}</strong>
            <br />
            {venue}
          </Popup>
        </Marker>
      </MapContainer>

      <a
        href={directions}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 border-t border-slate-200 py-3 text-sm text-brand-600 transition-colors hover:bg-slate-50 dark:border-white/10 dark:text-brand-400 dark:hover:bg-white/5"
      >
        Get directions
        <FiExternalLink className="size-3.5" aria-hidden="true" />
      </a>
    </div>
  );
}
