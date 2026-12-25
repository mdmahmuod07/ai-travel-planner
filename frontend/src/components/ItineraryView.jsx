import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Clock,
  MapPin,
  Lightbulb,
  Sun,
  Sunset,
  Moon,
  RefreshCw,
  ExternalLink,
  Crosshair,
  Lock,
  Unlock,
  Wind,
  Droplets,
  WifiOff,
  Sparkles,
  Loader2,
  ArrowDown
} from 'lucide-react';
import { convertAmount } from './CurrencySelector';
import {
  buildStopGoogleMapsUrl,
  resolveCityBaseCoords,
  computeDayRouteStats
} from '../utils/geoUtils';
import { getSlotHour, formatSlotWeatherLine } from '../utils/weather';
import { WeatherIcon } from './WeatherBadge';
import CopyButton from './CopyButton';

export default function ItineraryView({
  itinerary,
  currency,
  onSwapActivity,
  onToggleLock,
  onViewOnMap,
  onRefinePlan,
  isRefining = false,
  centerCoords = null,
  onNotify,
  activeDay: controlledActiveDay,
  onDayChange,
  destination = '',
  weatherData = null,
  weatherLoading = false
}) {
  const [internalActiveDay, setInternalActiveDay] = useState(1);
  const [showAllDaysSchedule, setShowAllDaysSchedule] = useState(false);

  const activeDay = controlledActiveDay !== undefined ? controlledActiveDay : internalActiveDay;
  const setActiveDay = (dayNum) => {
    if (onDayChange) {
      onDayChange(dayNum);
    } else {
      setInternalActiveDay(dayNum);
    }
  };

  const cityBase = useMemo(
    () => resolveCityBaseCoords({ center_coords: centerCoords, destination, itinerary }),
    [centerCoords, destination, itinerary]
  );

  if (!itinerary || itinerary.length === 0) return null;

  const quickTweaks = [
    { label: 'Indoor / Rain-Safe', prompt: `Make Day ${activeDay} afternoon indoor museum` },
    { label: 'Peaceful Park', prompt: `Add peaceful park walk on Day ${activeDay} afternoon` },
    { label: 'Local Market', prompt: `Swap Day ${activeDay} evening for local market` },
    { label: 'Save ~15% Budget', prompt: 'Lower budget cheaper' }
  ];

  const getTimeIcon = (slot) => {
    const s = (slot || '').toLowerCase();
    if (s.includes('morning')) return <Sun className="w-4 h-4 text-amber-400 shrink-0" />;
    if (s.includes('late afternoon')) return <Sunset className="w-4 h-4 text-amber-500 shrink-0" />;
    if (s.includes('afternoon')) return <Sunset className="w-4 h-4 text-orange-400 shrink-0" />;
    return <Moon className="w-4 h-4 text-indigo-400 shrink-0" />;
  };

  return (
    <motion.section
      id="schedule-section"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="scroll-mt-28 bg-slate-900/75 backdrop-blur-md border border-white/10 rounded-2xl p-5 sm:p-6 shadow-xl mb-8 print:bg-white print:border-slate-300 print:shadow-none print:p-2"
    >
      {/* Header & Tabs */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h3 className="text-xl font-bold text-white print:text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-sky-400 print:text-sky-600" /> Day-by-Day Master Schedule
          </h3>
          <p className="text-xs text-slate-300 print:text-slate-600 mt-0.5">
            Geographically clustered by authentic wards. Lock must-visit stops to protect them across swaps and route optimization.
          </p>
        </div>

        {/* Day Navigation Tabs (Hidden on Print) */}
        <div className="flex items-center gap-1 bg-slate-950/80 p-1.5 rounded-xl border border-white/10 overflow-x-auto max-w-full print:hidden">
          {itinerary.length > 1 && (
            <button
              type="button"
              onClick={() => setShowAllDaysSchedule((prev) => !prev)}
              title="Toggle between single-day focus and all days stacked"
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                showAllDaysSchedule
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              All Days
            </button>
          )}
          {itinerary.map((day) => (
            <button
              type="button"
              key={day.day_number}
              onClick={() => {
                setShowAllDaysSchedule(false);
                setActiveDay(day.day_number);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                !showAllDaysSchedule && activeDay === day.day_number
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/25'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              Day {day.day_number}
            </button>
          ))}
        </div>
      </div>

      {/* One-Click Quick Tweak Bar */}
      {onRefinePlan && (
        <div className="mb-6 p-3.5 rounded-xl bg-slate-950/75 border border-indigo-500/25 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-300 mr-1">
                <Sparkles className="w-3.5 h-3.5" /> Quick Tweak Day {activeDay}:
              </span>
              {quickTweaks.map((qt) => (
                <button
                  type="button"
                  key={qt.label}
                  disabled={isRefining}
                  onClick={() => onRefinePlan(qt.prompt)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-indigo-600/25 border border-white/10 hover:border-indigo-400/40 text-[11px] font-semibold text-slate-200 transition disabled:opacity-50"
                >
                  {qt.label}
                </button>
              ))}
            </div>
            {isRefining && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Updating schedule...
              </span>
            )}
          </div>
        </div>
      )}

      {/* Sequential Multi-Day Renderer (Active day shown on screen; ALL days rendered on print) */}
      <div className="space-y-8 print:space-y-6">
        {itinerary.map((day) => {
          const isCurrentActive = activeDay === day.day_number;
          const dayWeather = weatherData?.daysByNumber?.[day.day_number] || null;
          const dayRoute = computeDayRouteStats(day.activities || [], cityBase);

          return (
            <div
              key={day.day_number}
              className={`${
                showAllDaysSchedule || isCurrentActive ? 'block' : 'hidden'
              } print:!block print:mb-8 print:break-inside-avoid print:page-break-inside-avoid`}
            >
              {/* Day Banner */}
              <div className="bg-gradient-to-r from-sky-900/40 to-slate-900 border border-sky-500/20 rounded-xl p-4 mb-3 flex items-center justify-between flex-wrap gap-3 print:bg-slate-100 print:border-slate-300 print:text-slate-900">
                <div>
                  <div className="flex items-center gap-2 text-xs text-sky-400 print:text-sky-700 font-bold uppercase tracking-wider flex-wrap">
                    <span>Day {day.day_number}</span>
                    {dayWeather?.displayDate && (
                      <>
                        <span>•</span>
                        <span>{dayWeather.displayDate}</span>
                      </>
                    )}
                    <span>•</span>
                    <span>{day.theme}</span>
                  </div>
                  <p className="text-sm text-slate-200 print:text-slate-700 mt-1">{day.summary}</p>
                </div>
                <div className="bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-semibold text-slate-300 print:bg-white print:border-slate-300 print:text-slate-800">
                  Daily Budget: <span className="text-emerald-400 print:text-emerald-700 font-bold">{convertAmount(day.daily_estimated_cost, currency)}</span>
                </div>
              </div>

              {/* Day Weather Summary Strip */}
              {weatherLoading && !dayWeather && (
                <div className="mb-4 px-3.5 py-2 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center gap-2 text-xs text-slate-400 animate-pulse print:hidden">
                  <span className="w-3.5 h-3.5 rounded-full bg-sky-500/30 inline-block" />
                  <span>Fetching Open-Meteo weather outlook for Day {day.day_number}...</span>
                </div>
              )}

              {dayWeather && (
                <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/70 flex flex-wrap items-center justify-between gap-2.5 text-xs print:bg-slate-50 print:border-slate-300 print:text-slate-800">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100 print:text-slate-900">
                      <WeatherIcon icon={dayWeather.icon} className="w-4 h-4" />
                      <span>{dayWeather.displayDate}:</span>
                      <span className="text-sky-300 print:text-sky-700">{dayWeather.condition}</span>
                    </span>

                    {dayWeather.tempMaxC !== null && dayWeather.tempMinC !== null && (
                      <span className="text-slate-300 print:text-slate-800 font-mono font-semibold">
                        {dayWeather.tempMaxC}° / {dayWeather.tempMinC}°C
                      </span>
                    )}

                    {dayWeather.precipProbMax !== null && dayWeather.precipProbMax !== undefined ? (
                      <span className="inline-flex items-center gap-1 text-sky-300 print:text-sky-800">
                        <Droplets className="w-3.5 h-3.5 text-sky-400 print:text-sky-600" />
                        {dayWeather.precipProbMax}% rain
                      </span>
                    ) : dayWeather.precipSumMm !== null && dayWeather.precipSumMm !== undefined ? (
                      <span className="inline-flex items-center gap-1 text-sky-300 print:text-sky-800">
                        <Droplets className="w-3.5 h-3.5 text-sky-400 print:text-sky-600" />
                        {dayWeather.precipSumMm} mm rain
                      </span>
                    ) : null}

                    {dayWeather.windKmh !== null && dayWeather.windKmh !== undefined && (
                      <span className="inline-flex items-center gap-1 text-slate-300 print:text-slate-700">
                        <Wind className="w-3.5 h-3.5 text-slate-400 print:text-slate-600" />
                        {dayWeather.windKmh} km/h
                      </span>
                    )}
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                      dayWeather.sourceType === 'archive'
                        ? 'bg-amber-500/10 text-amber-300 border-amber-500/30 print:bg-amber-50 print:text-amber-900 print:border-amber-300'
                        : 'bg-sky-500/10 text-sky-300 border-sky-500/30 print:bg-sky-50 print:text-sky-900 print:border-sky-300'
                    }`}
                  >
                    {dayWeather.sourceLabel}
                  </span>
                </div>
              )}

              {!weatherLoading && !dayWeather && weatherData && weatherData.status !== 'ok' && (
                <div className="mb-4 px-3.5 py-2 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-2 text-[11px] text-slate-400 print:bg-slate-50 print:border-slate-200 print:text-slate-600">
                  <WifiOff className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>{weatherData.error || 'Weather forecast unavailable offline'}</span>
                </div>
              )}

              {/* Activities List */}
              {day.activities && day.activities.length > 0 ? (
                <div className="space-y-3.5">
                  {day.activities.map((act, idx) => {
                    const isLocked = Boolean(act.locked);
                    const mapsUrl = buildStopGoogleMapsUrl(act, destination);
                    const slotHour = getSlotHour(act.time_slot);
                    const slotWeather = dayWeather?.slots?.[slotHour] || null;
                    const slotWeatherLine = formatSlotWeatherLine(slotWeather);

                    return (
                      <React.Fragment key={`${day.day_number}-${idx}-${act.venue_name || act.title}`}>
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.16) }}
                        className={`p-4 rounded-xl bg-slate-950/60 border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg flex flex-col sm:flex-row gap-4 print:bg-white print:border-slate-200 print:p-3 print:transform-none print:shadow-none ${
                          isLocked ? 'border-amber-500/50 bg-slate-900/90' : 'border-white/10 hover:border-sky-400/35'
                        }`}
                      >
                        {/* Time Slot & Duration */}
                        <div className="sm:w-36 shrink-0 flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 border-b sm:border-b-0 sm:border-r border-white/10 print:border-slate-200 pb-2 sm:pb-0 sm:pr-4">
                          <span className="px-2.5 py-1 rounded-md bg-slate-800 border border-white/10 text-slate-100 text-xs font-semibold flex items-center gap-1.5 print:bg-slate-100 print:border-slate-300 print:text-slate-800">
                            {getTimeIcon(act.time_slot)}
                            {act.time_slot}
                          </span>
                          <span className="text-xs text-slate-300 print:text-slate-600 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" /> {act.duration}
                          </span>
                          <span className="hidden sm:inline-flex text-[10px] font-bold text-sky-400 print:text-sky-700">
                            Map Pin #{idx + 1}
                          </span>
                        </div>

                        {/* Activity Content */}
                        <div className="grow min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-1 flex-wrap">
                            <h4 className="text-base font-bold text-white print:text-slate-900 flex items-center gap-2 flex-wrap">
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-sky-400 hover:underline inline-flex items-center gap-1.5 transition"
                                title={`Open ${act.venue_name || act.title} on Google Maps`}
                              >
                                <span>{act.title}</span>
                                <ExternalLink className="w-3.5 h-3.5 text-sky-400 opacity-70 hover:opacity-100 print:hidden shrink-0" />
                              </a>
                              {act.category && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800/90 text-slate-300 border border-white/10 print:bg-slate-100 print:text-slate-600 print:border-slate-300">
                                  {act.category}
                                </span>
                              )}
                            </h4>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {onToggleLock && (
                                <button
                                  type="button"
                                  onClick={() => onToggleLock(day.day_number, idx)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition print:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                    isLocked
                                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                                      : 'bg-slate-800/90 border-white/10 text-slate-300 hover:text-white hover:border-slate-500'
                                  }`}
                                  title={
                                    isLocked
                                      ? 'Locked: protected from Swap, Optimize Route & What-If edits. Click to unlock.'
                                      : 'Lock this stop to keep it pinned during Swap, Pace & Duration changes'
                                  }
                                  aria-label={isLocked ? 'Unlock stop' : 'Lock stop'}
                                >
                                  {isLocked ? (
                                    <>
                                      <Lock className="w-3 h-3" /> Locked
                                    </>
                                  ) : (
                                    <>
                                      <Unlock className="w-3 h-3" /> Lock
                                    </>
                                  )}
                                </button>
                              )}

                              {onSwapActivity && (
                                <button
                                  type="button"
                                  onClick={() => onSwapActivity(day.day_number, idx)}
                                  disabled={isLocked}
                                  className="p-1.5 text-slate-300 hover:text-sky-300 bg-slate-800/70 hover:bg-slate-800 border border-white/10 rounded-lg transition disabled:opacity-35 disabled:cursor-not-allowed print:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                                  title={
                                    isLocked
                                      ? 'Unlock this stop to swap it for another activity'
                                      : 'Swap this activity with a unique alternative'
                                  }
                                  aria-label="Swap this activity with another suggestion"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Slot Weather Prediction Line */}
                          {slotWeatherLine && (
                            <div className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/25 text-[11px] font-medium text-sky-200 print:bg-sky-50 print:border-sky-200 print:text-slate-800">
                              <WeatherIcon icon={slotWeather.icon} className="w-3.5 h-3.5" />
                              <span className="text-slate-300 print:text-slate-600 font-semibold">{slotHour}:</span>
                              <span>{slotWeatherLine}</span>
                            </div>
                          )}

                          {act.venue_name && (
                            <div className="text-xs font-semibold text-sky-300 print:text-sky-800 mb-1 flex items-center gap-1.5 flex-wrap">
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-sky-200 hover:underline transition"
                                title={`Open ${act.venue_name} in Google Maps`}
                              >
                                <span>🏛️ {act.venue_name}</span>
                              </a>
                              {act.neighborhood && (
                                <span className="text-[11px] text-slate-300 print:text-slate-600 font-normal">
                                  • {act.neighborhood}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="text-xs text-slate-300 print:text-slate-700 flex items-center flex-wrap gap-1.5 mb-2">
                            <MapPin className="w-3.5 h-3.5 text-sky-400 print:text-sky-600 shrink-0" />
                            <span className="text-slate-200 print:text-slate-800 font-medium">{act.location}</span>
                            {act.location && (
                              <CopyButton
                                text={act.location}
                                label="Copy address"
                                successMessage="Copied address"
                                onCopied={onNotify}
                              />
                            )}
                          </div>

                          <p className="text-xs text-slate-300 print:text-slate-700 leading-relaxed">{act.description}</p>

                          {act.tips && (
                            <div className="mt-3 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-200 print:bg-amber-50 print:border-amber-300 print:text-amber-900 text-xs flex items-start gap-2">
                              <Lightbulb className="w-4 h-4 shrink-0 text-amber-400 print:text-amber-700 mt-0.5" />
                              <span><strong>Insider Tip:</strong> {act.tips}</span>
                            </div>
                          )}

                          <div className="mt-2.5 flex flex-wrap items-center gap-3 print:hidden">
                            {onViewOnMap && (
                              <button
                                type="button"
                                onClick={() => onViewOnMap(day.day_number, idx)}
                                title="Scroll to map and highlight this stop marker"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-200 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                              >
                                <Crosshair className="w-3 h-3 text-sky-400" /> View on Map
                              </button>
                            )}

                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:text-sky-200 font-medium underline"
                            >
                              <ExternalLink className="w-3 h-3" /> Open in Google Maps ↗
                            </a>
                          </div>
                        </div>
                      </motion.div>
                      {idx < day.activities.length - 1 && dayRoute.legs[idx] && (
                        <div className="flex items-center justify-center py-0.5 print:hidden">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/90 border border-white/10 text-[11px] text-sky-300 font-medium">
                            <ArrowDown className="w-3 h-3 text-sky-400" />
                            <span>
                              {dayRoute.legs[idx].km} km to Stop #{idx + 2} (~{dayRoute.legs[idx].walkMins}m walk · ~{dayRoute.legs[idx].transitMins}m transit)
                            </span>
                          </span>
                        </div>
                      )}
                      </React.Fragment>
                    );
                  })}
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-slate-900/70 border border-amber-500/30 text-xs text-amber-200 print:bg-amber-50 print:border-amber-300 print:text-amber-900">
                  All unique curated landmarks for this destination have already been scheduled on earlier days. Use this day for relaxed local wandering, revisiting favorite cafés, or free-form exploration without duplicate attractions.
                </div>
              )}
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}
