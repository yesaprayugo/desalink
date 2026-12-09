import { useEffect, useRef } from 'react';
import L from 'leaflet';

export type PinColor = 'green' | 'yellow' | 'red' | 'primary';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  color: PinColor;
  label: string;
  sublabel?: string;
}

interface LeafletMapProps {
  center?: [number, number];
  zoom?: number;
  className?: string;
  selectable?: boolean;
  selectedPosition?: [number, number] | null;
  onSelectPosition?: (lat: number, lng: number) => void;
  markers?: MapMarkerItem[];
  onMarkerClick?: (id: string) => void;
  showLegend?: boolean;
}

const PIN_HEX: Record<PinColor, string> = {
  green: '#10B981',
  yellow: '#F59E0B',
  red: '#EF4444',
  primary: '#0F3D2E',
};

function createPinIcon(color: PinColor) {
  return L.divIcon({
    className: 'desalink-pin-wrapper',
    html: `<div class="desalink-pin" style="background:${PIN_HEX[color]};"></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -30],
  });
}

/**
 * Komponen Peta Leaflet.js (OpenStreetMap) modular untuk:
 * 1. Pemilih titik koordinat rumah (Register Warga & Koreksi Koordinat Admin)
 * 2. Peta Pelanggan multi-pin berwarna (Petugas Lapangan)
 * 3. Pratinjau lokasi rumah (Profil Warga)
 */
export function LeafletMap({
  center = [-6.9815, 109.1395], // Koordinat default Slawi, Kabupaten Tegal
  zoom = 15,
  className = 'h-72 w-full',
  selectable = false,
  selectedPosition = null,
  onSelectPosition,
  markers = [],
  onMarkerClick,
  showLegend = false,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const singleMarkerRef = useRef<L.Marker | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectPosition);
  const onMarkerClickRef = useRef(onMarkerClick);

  onSelectRef.current = onSelectPosition;
  onMarkerClickRef.current = onMarkerClick;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = selectedPosition || center;
    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (selectable) {
      map.on('click', (ev: L.LeafletMouseEvent) => {
        const lat = Number(ev.latlng.lat.toFixed(6));
        const lng = Number(ev.latlng.lng.toFixed(6));
        onSelectRef.current?.(lat, lng);
      });
    }

    // Pastikan ukuran peta tersesuaikan setelah transisi modal/tab
    const timer = window.setTimeout(() => map.invalidateSize(), 250);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      singleMarkerRef.current = null;
      markerLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sinkronkan titik terpilih pada mode picker / pratinjau tunggal
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (selectedPosition) {
      if (!singleMarkerRef.current) {
        const marker = L.marker(selectedPosition, {
          icon: createPinIcon('primary'),
          draggable: selectable,
        }).addTo(map);

        if (selectable) {
          marker.on('dragend', () => {
            const pos = marker.getLatLng();
            onSelectRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
          });
        }
        singleMarkerRef.current = marker;
      } else {
        singleMarkerRef.current.setLatLng(selectedPosition);
      }
      map.setView(selectedPosition, map.getZoom(), { animate: true });
    }
  }, [selectedPosition, selectable]);

  // Sinkronkan kumpulan pin pelanggan untuk peta petugas
  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (markers.length === 0) return;

    const bounds: [number, number][] = [];
    markers.forEach((item) => {
      const m = L.marker([item.lat, item.lng], {
        icon: createPinIcon(item.color),
      });
      m.bindTooltip(
        `<div style="font-weight:700;font-size:12px;">${item.label}</div>${
          item.sublabel ? `<div style="font-size:11px;color:#4E6359;">${item.sublabel}</div>` : ''
        }`,
        { direction: 'top', offset: [0, -28] }
      );
      m.on('click', () => {
        onMarkerClickRef.current?.(item.id);
      });
      m.addTo(layer);
      bounds.push([item.lat, item.lng]);
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 16);
    }
  }, [markers]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-outline-variant bg-surface-muted">
      <div ref={containerRef} className={className} />
      {showLegend && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-xl border border-outline-variant bg-surface/95 px-3 py-2 text-xs font-semibold text-on-surface shadow-soft backdrop-blur">
          <div className="flex flex-col gap-1.5">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-emerald" /> Lunas / Diangkut
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-amber-500" /> Belum Diangkut / Segera Jatuh Tempo
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-red-500" /> Menunggak / Belum Lunas
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
