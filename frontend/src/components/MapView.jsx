import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Navigation,
  Clock,
  MapPin,
  ExternalLink,
  Route,
  RotateCcw,
  Footprints,
  Train,
  AlertTriangle,
  Crosshair,
  Lock,
  CheckCircle2,
  Layers
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  resolveCityBaseCoords,
  computeDayRouteStats,
  getStopCoords,
  buildStopGoogleMapsUrl,
  buildDayWalkingRouteUrl,
  buildTransitNextStopUrl
} from '../utils/geoUtils';
import { getSlotHour, formatSlotWeatherLine } from '../utils/weather';
import { WeatherIcon } from './WeatherBadge';

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const CARTO_VOYAGER_URL = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const CARTO_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

const ALL_DAYS_COLORS = ['#0284c7', '#6366f1', '#10b981', '#d97706', '#e11d48', '#8b5cf6', '#0d9488'];

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function MapView({
  plan,
  activeDay = 1,
  onSelectDay,
  focusedStop,
  onOptimizeDayRoute,
  onResetDayRoute,
  dayOptimizationInfo,
  canResetOrder = false,
  weatherData = null
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const overlayLayerRef = useRef(null);
  const markersMapRef = useRef({});
  const prevDayRenderedRef = useRef(activeDay);

  const [tileStatus, setTileStatus] = useState('loading'); // 'loading' | 'ok' | 'fallback' | 'offline'
  const [showAllDays, setShowAllDays] = useState(false);

  useEffect(() => {
    setShowAllDays(false);
  }, [plan?.trip_id]);

  useEffect(() => {
    if (focusedStop) {
      setShowAllDays(false);
    }
  }, [focusedStop]);

  const hasPlan = Boolean(plan && plan.itinerary && plan.itinerary.length > 0);
  const currentDay = useMemo(() => {
    if (!hasPlan) return null;
    return plan.itinerary.find((d) => d.day_number === activeDay) || plan.itinerary[0];
  }, [hasPlan, plan, activeDay]);

  const activities = useMemo(() => currentDay?.activities || [], [currentDay]);
  const cityBase = useMemo(() => resolveCityBaseCoords(plan), [plan]);
  const routeStats = useMemo(() => computeDayRouteStats(activities, cityBase), [activities, cityBase]);

  const walkingRouteUrl = useMemo(
    () => buildDayWalkingRouteUrl(activities, plan?.destination || '', cityBase),
    [activities, plan?.destination, cityBase]
  );

  const transitNextUrl = useMemo(
    () => buildTransitNextStopUrl(activities, plan?.destination || '', cityBase, 0),
    [activities, plan?.destination, cityBase]
  );

  const unlockedCount = useMemo(
    () => activities.filter((a) => !a?.locked).length,
    [activities]
  );

  // Effect 1: Initialize Leaflet Map ONCE per mount (React 18 StrictMode & ResizeObserver safe)
  useEffect(() => {
    if (!hasPlan || !mapContainerRef.current) return;

    // Defensively clean any stale instance left from StrictMode re-mount
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const firstCoord =
      activities.length > 0 ? getStopCoords(activities[0], cityBase, 0) : cityBase;

    const map = L.map(mapContainerRef.current, {
      center: [firstCoord.lat, firstCoord.lng],
      zoom: 13,
      scrollWheelZoom: false
    });

    mapInstanceRef.current = map;
    overlayLayerRef.current = L.layerGroup().addTo(map);
    setTileStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'loading');

    let osmErrorCount = 0;
    let cartoErrorCount = 0;
    let switchedToFallback = false;

    const attachFallbackTiles = () => {
      if (!mapInstanceRef.current) return;
      if (tileLayerRef.current) {
        mapInstanceRef.current.removeLayer(tileLayerRef.current);
      }
      const cartoLayer = L.tileLayer(CARTO_VOYAGER_URL, {
        maxZoom: 19,
        subdomains: 'abcd',
        attribution: CARTO_ATTRIBUTION
      });
      cartoLayer.on('tileload', () => {
        setTileStatus('fallback');
      });
      cartoLayer.on('tileerror', () => {
        cartoErrorCount += 1;
        if (cartoErrorCount >= 3 || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
          setTileStatus('offline');
        }
      });
      cartoLayer.addTo(mapInstanceRef.current);
      tileLayerRef.current = cartoLayer;
    };

    const osmLayer = L.tileLayer(OSM_TILE_URL, {
      maxZoom: 19,
      attribution: OSM_ATTRIBUTION
    });

    osmLayer.on('tileload', () => {
      if (!switchedToFallback) {
        setTileStatus('ok');
      }
    });

    osmLayer.on('tileerror', () => {
      if (switchedToFallback) return;
      osmErrorCount += 1;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setTileStatus('offline');
        return;
      }
      if (osmErrorCount >= 3) {
        switchedToFallback = true;
        setTileStatus('fallback');
        attachFallbackTiles();
      }
    });

    osmLayer.addTo(map);
    tileLayerRef.current = osmLayer;

    // ResizeObserver + short delay ensures container sizing settles inside animations/tabs
    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      });
      resizeObserver.observe(mapContainerRef.current);
    }

    const initTimer = setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 250);

    return () => {
      clearTimeout(initTimer);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      markersMapRef.current = {};
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      overlayLayerRef.current = null;
      tileLayerRef.current = null;
    };
    // Only re-create map container if mount presence toggles; day/route changes update layers smoothly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPlan]);

  // Effect 2: Render numbered markers, dashed polyline, fitBounds & invalidateSize on day/route updates
  useEffect(() => {
    const map = mapInstanceRef.current;
    const overlay = overlayLayerRef.current;
    if (!hasPlan || !map || !overlay) return;

    overlay.clearLayers();
    markersMapRef.current = {};

    const validLatLngs = [];

    if (showAllDays && plan?.itinerary?.length > 1) {
      plan.itinerary.forEach((dayItem, dIdx) => {
        const dayColor = ALL_DAYS_COLORS[dIdx % ALL_DAYS_COLORS.length];
        const dayLatLngs = [];
        (dayItem.activities || []).forEach((act, idx) => {
          const coord = getStopCoords(act, cityBase, idx);
          const pt = [coord.lat, coord.lng];
          dayLatLngs.push(pt);
          validLatLngs.push(pt);

          const customPin = L.divIcon({
            className: 'custom-map-marker',
            html: `
              <div style="
                background: ${dayColor};
                color: #ffffff;
                min-width: 34px;
                height: 30px;
                padding: 0 6px;
                border-radius: 999px;
                display: flex;
                align-items: center;
                justify-content: center;
                border: 2px solid #ffffff;
                box-shadow: 0 4px 10px rgba(0,0,0,0.45);
                cursor: pointer;
                font-weight: 800;
                font-size: 11px;
                font-family: 'Plus Jakarta Sans', sans-serif;
              ">D${dayItem.day_number}#${idx + 1}</div>
            `,
            iconSize: [38, 30],
            iconAnchor: [19, 15],
            popupAnchor: [0, -16]
          });

          const gmapsStopUrl = buildStopGoogleMapsUrl(act, plan?.destination || '');
          const popupContent = `
            <div style="font-family: 'Plus Jakarta Sans', sans-serif; min-width: 200px; max-width: 250px;">
              <span style="background: ${dayColor}20; color: ${dayColor}; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; text-transform: uppercase;">
                Day ${dayItem.day_number} • Stop #${idx + 1}
              </span>
              <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin: 4px 0 2px; line-height: 1.35;">
                ${escapeHtml(act.venue_name || act.title)}
              </div>
              <div style="font-size: 11px; color: #64748b; margin-bottom: 5px;">
                ${escapeHtml(act.neighborhood || act.location || '')}
              </div>
              <div style="display: flex; justify-content: flex-end; border-top: 1px solid #e2e8f0; padding-top: 6px; font-size: 11px;">
                <a href="${gmapsStopUrl}" target="_blank" rel="noopener noreferrer" style="color: #0284c7; font-weight: 700; text-decoration: underline;">
                  Open in Google Maps ↗
                </a>
              </div>
            </div>
          `;

          L.marker(pt, { icon: customPin, zIndexOffset: 400 + dIdx * 20 + idx })
            .bindPopup(popupContent, { maxWidth: 270 })
            .addTo(overlay);
        });

        if (dayLatLngs.length > 1) {
          L.polyline(dayLatLngs, {
            color: dayColor,
            weight: 3.5,
            opacity: 0.85,
            dashArray: '6, 6'
          }).addTo(overlay);
        }
      });

      if (validLatLngs.length > 1) {
        const bounds = L.latLngBounds(validLatLngs);
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [45, 45], maxZoom: 14 });
        }
      } else if (validLatLngs.length === 1) {
        map.setView(validLatLngs[0], 13);
      } else {
        map.setView([cityBase.lat, cityBase.lng], 13);
      }

      map.invalidateSize();
      const timer = setTimeout(() => {
        if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
      }, 250);
      return () => clearTimeout(timer);
    }

    activities.forEach((act, idx) => {
      const stopNumber = idx + 1;
      const coord = getStopCoords(act, cityBase, idx);
      validLatLngs.push([coord.lat, coord.lng]);

      const isLocked = Boolean(act.locked);
      const pinBg = isLocked
        ? 'linear-gradient(135deg, #d97706, #b45309)'
        : 'linear-gradient(135deg, #0284c7, #0369a1)';

      const customPin = L.divIcon({
        className: 'custom-map-marker',
        html: `
          <div style="
            background: ${pinBg};
            color: #ffffff;
            width: 34px;
            height: 34px;
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            display: flex;
            align-items: center;
            justify-content: center;
            border: 2.5px solid #ffffff;
            box-shadow: 0 4px 12px rgba(0,0,0,0.45);
            cursor: pointer;
            position: relative;
          ">
            <span style="
              transform: rotate(45deg);
              font-weight: 800;
              font-size: 12px;
              line-height: 1;
              font-family: 'Plus Jakarta Sans', sans-serif;
            ">#${stopNumber}</span>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 34],
        popupAnchor: [0, -34]
      });

      const gmapsStopUrl = buildStopGoogleMapsUrl(act, plan?.destination || '');
      const legInfo = idx > 0 ? routeStats.legs[idx - 1] : null;
      const legBadge = legInfo
        ? `<div style="font-size: 10px; color: #0369a1; font-weight: 600; margin-bottom: 4px;">From Stop #${idx}: ${legInfo.km} km (~${legInfo.walkMins}m walk / ~${legInfo.transitMins}m transit)</div>`
        : '';
      const lockBadge = isLocked
        ? `<span style="background: #fef3c7; color: #92400e; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; margin-left: 4px;">LOCKED</span>`
        : '';

      const popupContent = `
        <div style="font-family: 'Plus Jakarta Sans', sans-serif; min-width: 210px; max-width: 260px;">
          <div style="display: flex; align-items: center; flex-wrap: wrap; margin-bottom: 5px;">
            <span style="background: #e0f2fe; color: #0369a1; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; text-transform: uppercase;">
              Stop #${stopNumber} • ${escapeHtml(act.time_slot)}
            </span>
            ${lockBadge}
          </div>
          <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 2px; line-height: 1.35;">
            ${escapeHtml(act.venue_name || act.title)}
          </div>
          <div style="font-size: 11px; color: #64748b; margin-bottom: 5px;">
            ${escapeHtml(act.neighborhood || act.location || '')}
          </div>
          ${legBadge}
          <div style="display: flex; justify-content: flex-end; align-items: center; border-top: 1px solid #e2e8f0; padding-top: 6px; margin-top: 4px; font-size: 11px;">
            <a href="${gmapsStopUrl}" target="_blank" rel="noopener noreferrer" style="color: #0284c7; font-weight: 700; text-decoration: underline;">
              Open in Google Maps ↗
            </a>
          </div>
        </div>
      `;

      const marker = L.marker([coord.lat, coord.lng], {
        icon: customPin,
        zIndexOffset: 500 + stopNumber
      })
        .bindPopup(popupContent, { maxWidth: 280 })
        .addTo(overlay);

      markersMapRef.current[idx] = marker;
    });

    if (validLatLngs.length > 1) {
      L.polyline(validLatLngs, {
        color: '#0284c7',
        weight: 4,
        opacity: 0.9,
        dashArray: '8, 8'
      }).addTo(overlay);

      const bounds = L.latLngBounds(validLatLngs);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
      }
    } else if (validLatLngs.length === 1) {
      map.setView(validLatLngs[0], 14);
    } else {
      map.setView([cityBase.lat, cityBase.lng], 13);
    }

    map.invalidateSize();
    const timer = setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [hasPlan, activeDay, showAllDays, plan?.itinerary, activities, cityBase, plan?.destination, routeStats.legs]);

  // Effect 3: Pan/zoom & open marker popup when "View on Map" targets a specific stop
  useEffect(() => {
    const map = mapInstanceRef.current;
    const daySwitched = prevDayRenderedRef.current !== activeDay;
    prevDayRenderedRef.current = activeDay;

    if (!hasPlan || !map || !focusedStop) return;
    if (focusedStop.dayNumber !== activeDay) return;

    const delayMs = daySwitched ? 300 : 60;

    const focusTimer = setTimeout(() => {
      const targetMarker = markersMapRef.current[focusedStop.stopIndex];
      if (targetMarker && mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
        const latLng = targetMarker.getLatLng();
        mapInstanceRef.current.setView(latLng, 15, { animate: true });
        targetMarker.openPopup();
      }
    }, delayMs);

    return () => clearTimeout(focusTimer);
  }, [hasPlan, activeDay, focusedStop]);

  if (!hasPlan) return null;

  const handleFocusStop = (idx) => {
    const marker = markersMapRef.current[idx];
    const map = mapInstanceRef.current;
    if (marker && map) {
      map.invalidateSize();
      map.setView(marker.getLatLng(), 15, { animate: true });
      marker.openPopup();
    }
  };

  return (
    <div
      id="map-section"
      className="scroll-mt-28 bg-slate-900/75 backdrop-blur-md border border-white/10 rounded-2xl p-5 sm:p-6 shadow-xl mb-8 print:bg-white print:border-slate-300 print:p-4 print:break-inside-avoid"
    >
      {/* Top Header & Route Optimization Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-4 gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-xl bg-sky-500/15 border border-sky-500/30 print:bg-slate-100 print:border-slate-300 shrink-0 mt-0.5">
            <Navigation className="w-5 h-5 text-sky-400 print:text-sky-600" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold text-white print:text-slate-900">
                {showAllDays
                  ? `Interactive Route Map • Full ${plan.itinerary.length}-Day Trip Overview`
                  : `Interactive Route Map • Day ${activeDay}: ${currentDay?.theme || 'Daily Itinerary'}`}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30 print:bg-sky-50 print:text-sky-800 print:border-sky-200 flex items-center gap-1">
                <Footprints className="w-3 h-3" /> Total Day Distance: {routeStats.totalKm.toFixed(1)} km
                {routeStats.totalKm > 0 && (
                  <span className="text-slate-400 font-normal print:text-slate-600">
                    (~{routeStats.totalWalkMins}m walk / ~{routeStats.totalTransitMins}m transit)
                  </span>
                )}
              </span>
            </div>

            {dayOptimizationInfo && (
              <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 print:text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                {dayOptimizationInfo.distanceSavedKm > 0.05 ? (
                  <span>
                    Nearest-Neighbor Route Optimized: {dayOptimizationInfo.originalKm.toFixed(1)} km →{' '}
                    {dayOptimizationInfo.optimizedKm.toFixed(1)} km (Saved {dayOptimizationInfo.distanceSavedKm.toFixed(1)} km)
                  </span>
                ) : (
                  <span>
                    Route already shortest Haversine sequence ({routeStats.totalKm.toFixed(1)} km)
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Day Quick Switch + Optimize / Reset Controls */}
        <div className="flex items-center gap-2 flex-wrap print:hidden">
          {onSelectDay && plan.itinerary.length > 1 && (
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-700">
              <button
                type="button"
                onClick={() => setShowAllDays(true)}
                title="View all trip days color-coded on one map"
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                  showAllDays
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Layers className="w-3 h-3" /> All
              </button>
              {plan.itinerary.map((d) => (
                <button
                  type="button"
                  key={d.day_number}
                  onClick={() => {
                    setShowAllDays(false);
                    onSelectDay(d.day_number);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                    !showAllDays && activeDay === d.day_number
                      ? 'bg-sky-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  D{d.day_number}
                </button>
              ))}
            </div>
          )}

          {onOptimizeDayRoute && (
            <button
              type="button"
              onClick={() => onOptimizeDayRoute(activeDay)}
              disabled={unlockedCount < 2}
              title={
                unlockedCount < 2
                  ? 'Unlock at least 2 stops on this day to reorder route'
                  : 'Compute shortest nearest-neighbor route using Haversine coordinates (respects locked stops)'
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition"
            >
              <Route className="w-3.5 h-3.5" />
              Optimize Route
            </button>
          )}

          {canResetOrder && onResetDayRoute && (
            <button
              type="button"
              onClick={() => onResetDayRoute(activeDay)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 font-semibold text-xs border border-slate-600 transition"
              title="Restore original chronological stop order"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Order
            </button>
          )}
        </div>
      </div>

      {/* Full-Trip Day Color Legend (when All Days view is active) */}
      {showAllDays && plan?.itinerary?.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 mb-3 px-3 py-2 rounded-xl bg-slate-950/70 border border-white/10 text-[11px] print:hidden">
          <span className="text-slate-300 font-semibold mr-1">Route Legend:</span>
          {plan.itinerary.map((d, dIdx) => {
            const color = ALL_DAYS_COLORS[dIdx % ALL_DAYS_COLORS.length];
            return (
              <button
                type="button"
                key={d.day_number}
                onClick={() => {
                  setShowAllDays(false);
                  onSelectDay?.(d.day_number);
                }}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-900 border border-white/10 text-slate-200 hover:border-sky-400/50 transition"
                title={`Focus Day ${d.day_number}`}
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span>Day {d.day_number}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Embedded Leaflet Map Container with Explicit Non-Zero Height */}
      <div className="relative rounded-xl overflow-hidden border border-slate-700 shadow-inner bg-slate-950 mb-4 print:border-slate-300">
        <div
          ref={mapContainerRef}
          className="h-[420px] min-h-[360px] w-full relative z-0 print:h-[260px]"
        />

        {tileStatus === 'fallback' && (
          <div className="absolute top-3 left-3 z-[450] bg-slate-900/90 border border-sky-500/40 text-sky-200 text-[11px] px-2.5 py-1 rounded-lg shadow pointer-events-none print:hidden">
            Using CartoDB Voyager backup tiles
          </div>
        )}

        {tileStatus === 'offline' && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-md z-[450] bg-amber-950/95 border border-amber-500/50 text-amber-200 text-xs px-3.5 py-2.5 rounded-xl shadow-lg flex items-start gap-2 print:hidden">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Map background tiles could not load (offline or blocked network). Numbered stop markers, Haversine route distances, and Google Maps links remain fully active.
            </span>
          </div>
        )}
      </div>

      {/* External Google Maps Deep Links Bar (Using native <a> tags so popup blockers never block them) */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 p-3 rounded-xl bg-slate-900/70 border border-slate-700/70 print:hidden">
        <span className="text-xs text-slate-400">
          Open verified coordinates directly in Google Maps:
        </span>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={walkingRouteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-md shadow-sky-600/25 transition"
            title="Opens full multi-stop walking route across all stops of the day"
          >
            <Footprints className="w-3.5 h-3.5" />
            <span>Open Day Route (Google Maps)</span>
            <ExternalLink className="w-3.5 h-3.5 text-sky-200" />
          </a>

          {transitNextUrl && (
            <a
              href={transitNextUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md shadow-indigo-600/25 transition"
              title="Opens live public transit directions from Stop 1 to Stop 2"
            >
              <Train className="w-3.5 h-3.5" />
              <span>Open Transit (Stop 1 → Next)</span>
              <ExternalLink className="w-3.5 h-3.5 text-indigo-200" />
            </a>
          )}
        </div>
      </div>

      {/* Sequential Stop Cards Below Map */}
      {activities.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {activities.map((act, i) => {
            const gmapsStopUrl = buildStopGoogleMapsUrl(act, plan?.destination || '');
            const leg = i > 0 ? routeStats.legs[i - 1] : null;
            const coord = getStopCoords(act, cityBase, i);
            const dayWeather = weatherData?.daysByNumber?.[activeDay] || null;
            const slotWeather = dayWeather?.slots?.[getSlotHour(act.time_slot)] || null;
            const slotWeatherText = formatSlotWeatherLine(slotWeather);

            return (
              <div
                key={`${activeDay}-${i}-${act.venue_name || act.title}`}
                className={`bg-slate-900/80 border rounded-xl p-3.5 print:bg-slate-50 print:border-slate-200 flex flex-col justify-between transition ${
                  act.locked ? 'border-amber-500/50' : 'border-slate-700/70'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 print:bg-sky-100 print:text-sky-800 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                      #{i + 1} • {act.time_slot}
                      {act.locked && <Lock className="w-2.5 h-2.5 text-amber-400" />}
                    </span>
                    <span className="text-[11px] text-slate-400 print:text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {act.duration}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-100 print:text-slate-900 line-clamp-1 mb-1">
                    <a
                      href={gmapsStopUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-sky-400 hover:underline transition"
                      title={`Open ${act.venue_name || act.title} in Google Maps (${coord.lat}, ${coord.lng})`}
                    >
                      {act.venue_name || act.title}
                    </a>
                  </h4>
                  <p className="text-[11px] text-slate-400 print:text-slate-600 flex items-center gap-1 truncate mb-1">
                    <MapPin className="w-3 h-3 text-sky-400 shrink-0" />
                    <span className="truncate">{act.neighborhood || act.location}</span>
                  </p>
                  {leg && (
                    <p className="text-[10px] text-sky-300/90 print:text-sky-700 mb-1.5 font-medium">
                      ↳ {leg.km} km from Stop #{i} (~{leg.walkMins}m walk / ~{leg.transitMins}m transit)
                    </p>
                  )}
                  {slotWeatherText && (
                    <div className="mt-1 mb-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/20 text-[10px] text-sky-200 print:bg-sky-50 print:border-sky-200 print:text-slate-700">
                      <WeatherIcon icon={slotWeather.icon} className="w-3 h-3" />
                      <span className="truncate">{slotWeatherText}</span>
                    </div>
                  )}
                </div>

                <div className="pt-2 mt-1 border-t border-slate-800 flex items-center justify-end gap-2 text-[11px] print:hidden">
                  <button
                    type="button"
                    onClick={() => handleFocusStop(i)}
                    className="text-slate-300 hover:text-sky-300 font-medium inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 transition"
                    title="Center map and open marker popup"
                  >
                    <Crosshair className="w-3 h-3 text-sky-400" /> View on Map
                  </button>
                  <a
                    href={gmapsStopUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-400 hover:text-sky-300 font-medium inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md hover:bg-slate-800/80 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 transition"
                  >
                    Maps ↗
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-slate-400">No scheduled activities for this day.</p>
      )}
    </div>
  );
}
