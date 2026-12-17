import { useEffect, useRef } from 'react';
import L from 'leaflet';

export type PinColor = 'green' | 'yellow' | 'red' | 'primary';
export type PaymentMarkerStatus = 'paid' | 'unpaid';
export type PickupMarkerStatus = 'pending' | 'picked_up' | 'skipped';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  color: PinColor;
  paymentStatus?: PaymentMarkerStatus;
  pickupStatus?: PickupMarkerStatus;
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

const PAYMENT_MARKER_HEX: Record<PaymentMarkerStatus, string> = {
  paid: '#16A34A',
  unpaid: '#DC2626',
};

const PICKUP_MARKER_HEX: Record<PickupMarkerStatus, string> = {
  pending: '#EAB308',
  picked_up: '#2563EB',
  skipped: '#9333EA',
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

let dualPinClipSeq = 0;

function createDualPinIcon(paymentStatus: PaymentMarkerStatus, pickupStatus: PickupMarkerStatus) {
  const paymentHex = PAYMENT_MARKER_HEX[paymentStatus];
  const pickupHex = PICKUP_MARKER_HEX[pickupStatus];
  const clipId = `desalink-house-pin-${paymentStatus}-${pickupStatus}-${++dualPinClipSeq}`;
  const pinPath =
    'M 20 3 C 10.6 3, 3 10.6, 3 20 C 3 30.8, 14.5 41.2, 20 47.2 C 25.5 41.2, 37 30.8, 37 20 C 37 10.6, 29.4 3, 20 3 Z';

  return L.divIcon({
    className: 'desalink-pin-wrapper',
    html: `<div class="desalink-dual-pin"><svg viewBox="0 0 40 50" width="38" height="48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><clipPath id="${clipId}"><path d="${pinPath}"/></clipPath></defs><g clip-path="url(#${clipId})"><rect x="0" y="0" width="20" height="50" fill="${paymentHex}"/><rect x="20" y="0" width="20" height="50" fill="${pickupHex}"/><line x1="20" y1="2" x2="20" y2="48" stroke="rgba(255,255,255,0.45)" stroke-width="1"/></g><path d="${pinPath}" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linejoin="round"/><path d="M 20 11.5 L 28.5 18.8 L 26.2 18.8 L 26.2 26.2 L 22 26.2 L 22 21.8 L 18 21.8 L 18 26.2 L 13.8 26.2 L 13.8 18.8 L 11.5 18.8 Z" fill="#FFFFFF"/></svg></div>`,
    iconSize: [38, 48],
    iconAnchor: [19, 46],
    popupAnchor: [0, -46],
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
      const isDual = Boolean(item.paymentStatus && item.pickupStatus);
      const m = L.marker([item.lat, item.lng], {
        icon: isDual
          ? createDualPinIcon(item.paymentStatus!, item.pickupStatus!)
          : createPinIcon(item.color),
      });
      m.bindTooltip(
        `<div style="font-weight:700;font-size:12px;">${item.label}</div>${
          item.sublabel ? `<div style="font-size:11px;color:#4E6359;">${item.sublabel}</div>` : ''
        }`,
        { direction: 'top', offset: [0, isDual ? -44 : -28] }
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
    <div className="relative isolate z-0 overflow-hidden rounded-2xl border border-outline-variant bg-surface-muted">
      <div ref={containerRef} className={className} />
      {showLegend && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-[calc(100%-1.5rem)] rounded-xl border border-outline-variant bg-surface/95 px-3.5 py-2.5 text-xs text-on-surface shadow-soft backdrop-blur">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-on-surface-muted">
                Status Pembayaran
              </p>
              <div className="mt-1.5 flex flex-col gap-1 font-semibold">
                <span className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ background: PAYMENT_MARKER_HEX.paid }}
                  />
                  Lunas
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ background: PAYMENT_MARKER_HEX.unpaid }}
                  />
                  Belum Lunas
                </span>
              </div>
            </div>

            <div className="border-t border-outline-variant/70 pt-2 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-on-surface-muted">
                Status Pengangkutan
              </p>
              <div className="mt-1.5 flex flex-col gap-1 font-semibold">
                <span className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ background: PICKUP_MARKER_HEX.pending }}
                  />
                  Belum Diambil
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ background: PICKUP_MARKER_HEX.picked_up }}
                  />
                  Sudah Diambil
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ background: PICKUP_MARKER_HEX.skipped }}
                  />
                  Terlewat
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
