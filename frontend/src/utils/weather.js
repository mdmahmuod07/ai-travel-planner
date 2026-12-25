// Open-Meteo weather fetcher (Live Forecast <= 16 days, Historical Archive > 16 days) & WMO code formatter

const weatherCache = new Map();

export const WMO_CODE_MAP = {
  0: { label: 'Clear Sky', icon: 'sun' },
  1: { label: 'Mainly Clear', icon: 'sun' },
  2: { label: 'Partly Cloudy', icon: 'cloud-sun' },
  3: { label: 'Overcast', icon: 'cloud' },
  45: { label: 'Foggy', icon: 'cloud-fog' },
  48: { label: 'Rime Fog', icon: 'cloud-fog' },
  51: { label: 'Light Drizzle', icon: 'cloud-drizzle' },
  53: { label: 'Moderate Drizzle', icon: 'cloud-drizzle' },
  55: { label: 'Dense Drizzle', icon: 'cloud-drizzle' },
  56: { label: 'Freezing Drizzle', icon: 'cloud-drizzle' },
  57: { label: 'Dense Freezing Drizzle', icon: 'cloud-drizzle' },
  61: { label: 'Light Rain', icon: 'cloud-rain' },
  63: { label: 'Moderate Rain', icon: 'cloud-rain' },
  65: { label: 'Heavy Rain', icon: 'cloud-rain' },
  66: { label: 'Freezing Rain', icon: 'cloud-rain' },
  67: { label: 'Heavy Freezing Rain', icon: 'cloud-rain' },
  71: { label: 'Light Snow', icon: 'cloud-snow' },
  73: { label: 'Moderate Snow', icon: 'cloud-snow' },
  75: { label: 'Heavy Snow', icon: 'cloud-snow' },
  77: { label: 'Snow Grains', icon: 'cloud-snow' },
  80: { label: 'Light Showers', icon: 'cloud-rain' },
  81: { label: 'Rain Showers', icon: 'cloud-rain' },
  82: { label: 'Heavy Showers', icon: 'cloud-rain' },
  85: { label: 'Snow Showers', icon: 'cloud-snow' },
  86: { label: 'Heavy Snow Showers', icon: 'cloud-snow' },
  95: { label: 'Thunderstorm', icon: 'cloud-lightning' },
  96: { label: 'Thunderstorm & Hail', icon: 'cloud-lightning' },
  99: { label: 'Severe Thunderstorm', icon: 'cloud-lightning' }
};

export function decodeWmoCode(code) {
  const numeric = Number(code);
  return WMO_CODE_MAP[numeric] || { label: 'Variable Clouds', icon: 'cloud-sun' };
}

function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseLocalDate(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return null;
  const parts = isoStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  dt.setHours(0, 0, 0, 0);
  return dt;
}

function addDays(dateObj, offset) {
  const d = new Date(dateObj);
  d.setDate(d.getDate() + offset);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatReadableDate(isoStr) {
  const d = parseLocalDate(isoStr);
  if (!d) return isoStr;
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function shiftToPreviousYearSafe(dateObj, latestArchiveCutoff) {
  let targetYear = dateObj.getFullYear() - 1;
  const month = dateObj.getMonth();
  const day = dateObj.getDate();

  const makeDate = (yr) => {
    // Handle Feb 29 in non-leap year safely -> Feb 28
    const candidate = new Date(yr, month, day);
    if (candidate.getMonth() !== month) {
      return new Date(yr, month, 28);
    }
    return candidate;
  };

  let candidate = makeDate(targetYear);
  while (candidate > latestArchiveCutoff && targetYear > 1970) {
    targetYear -= 1;
    candidate = makeDate(targetYear);
  }
  return candidate;
}

export function getSlotHour(timeSlot) {
  const s = (timeSlot || '').toLowerCase();
  if (s.includes('morning')) return '09:00';
  if (s.includes('late afternoon')) return '17:00';
  if (s.includes('afternoon')) return '14:00';
  if (s.includes('night')) return '21:00';
  if (s.includes('evening')) return '19:00';
  return '12:00';
}

export function formatSlotWeatherLine(slotWeather) {
  if (!slotWeather) return null;
  const parts = [`${Math.round(slotWeather.tempC)}°C`, slotWeather.condition];
  if (slotWeather.precipProbability !== null && slotWeather.precipProbability !== undefined) {
    parts.push(`${Math.round(slotWeather.precipProbability)}% rain`);
  } else if (slotWeather.precipMm !== null && slotWeather.precipMm !== undefined) {
    const mm = Number(slotWeather.precipMm);
    parts.push(`${mm > 0 ? mm.toFixed(1) : '0'} mm rain`);
  }
  if (slotWeather.windKmh !== null && slotWeather.windKmh !== undefined) {
    parts.push(`${Math.round(slotWeather.windKmh)} km/h`);
  }
  return parts.join(' · ');
}

function buildDayEntriesFromPayload(payload, datePairs, isArchive) {
  const hourly = payload?.hourly || {};
  const daily = payload?.daily || {};
  const hTimes = hourly.time || [];
  const dTimes = daily.time || [];

  const hourlyIndex = new Map();
  hTimes.forEach((t, idx) => hourlyIndex.set(t, idx));

  const dailyIndex = new Map();
  dTimes.forEach((t, idx) => dailyIndex.set(t, idx));

  const entries = {};

  for (const pair of datePairs) {
    const queryIso = pair.queryIso;
    const dIdx = dailyIndex.get(queryIso);
    if (dIdx === undefined) continue;

    const wCode = daily.weather_code?.[dIdx];
    const decodedDaily = decodeWmoCode(wCode);

    const slotHours = ['09:00', '14:00', '17:00', '19:00', '21:00'];
    const slots = {};
    const windSamples = [];

    for (const hhmm of slotHours) {
      const hKey = `${queryIso}T${hhmm}`;
      const hIdx = hourlyIndex.get(hKey);
      if (hIdx === undefined) continue;

      const tempC = hourly.temperature_2m?.[hIdx];
      const humidity = hourly.relative_humidity_2m?.[hIdx];
      const hCode = hourly.weather_code?.[hIdx];
      const windKmh = hourly.wind_speed_10m?.[hIdx];
      const precipProbability = !isArchive ? hourly.precipitation_probability?.[hIdx] : null;
      const precipMm = isArchive ? hourly.precipitation?.[hIdx] : null;

      if (Number.isFinite(windKmh)) windSamples.push(windKmh);

      const decodedSlot = decodeWmoCode(hCode ?? wCode);
      slots[hhmm] = {
        time: hhmm,
        tempC: Number.isFinite(tempC) ? tempC : null,
        humidity: Number.isFinite(humidity) ? humidity : null,
        windKmh: Number.isFinite(windKmh) ? windKmh : null,
        precipProbability: Number.isFinite(precipProbability) ? precipProbability : null,
        precipMm: Number.isFinite(precipMm) ? precipMm : null,
        weatherCode: hCode ?? wCode,
        condition: decodedSlot.label,
        icon: decodedSlot.icon
      };
    }

    const avgWind =
      windSamples.length > 0
        ? Math.round(windSamples.reduce((a, b) => a + b, 0) / windSamples.length)
        : null;

    const archiveYear = parseLocalDate(queryIso)?.getFullYear();

    entries[pair.dayNumber] = {
      dayNumber: pair.dayNumber,
      dateIso: pair.tripIso,
      displayDate: formatReadableDate(pair.tripIso),
      sourceType: isArchive ? 'archive' : 'forecast',
      sourceLabel: isArchive
        ? `Historical Same-Date Reference (${archiveYear})`
        : 'Live Forecast (Open-Meteo)',
      condition: decodedDaily.label,
      icon: decodedDaily.icon,
      tempMaxC: Number.isFinite(daily.temperature_2m_max?.[dIdx])
        ? Math.round(daily.temperature_2m_max[dIdx])
        : null,
      tempMinC: Number.isFinite(daily.temperature_2m_min?.[dIdx])
        ? Math.round(daily.temperature_2m_min[dIdx])
        : null,
      precipProbMax: !isArchive && Number.isFinite(daily.precipitation_probability_max?.[dIdx])
        ? Math.round(daily.precipitation_probability_max[dIdx])
        : null,
      precipSumMm: isArchive && Number.isFinite(daily.precipitation_sum?.[dIdx])
        ? Number(daily.precipitation_sum[dIdx].toFixed(1))
        : null,
      windKmh: avgWind,
      slots
    };
  }

  return entries;
}

/**
 * Fetches Open-Meteo Live Forecast (within 16 days) or Historical Same-Date Archive (>16 days)
 * for the destination's exact coordinates. Returns { status, daysByNumber, error }.
 */
export async function fetchItineraryWeather({
  lat,
  lng,
  startDate,
  durationDays = 5,
  signal
}) {
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng)) || (Number(lat) === 0 && Number(lng) === 0)) {
    return {
      status: 'unavailable',
      daysByNumber: {},
      error: 'Weather forecast unavailable offline or without valid destination coordinates'
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      daysByNumber: {},
      error: 'Weather forecast unavailable offline'
    };
  }

  const latNum = Number(lat);
  const lngNum = Number(lng);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const parsedStart = parseLocalDate(startDate) || today;
  const daysCount = Math.max(1, Math.min(30, Number(durationDays) || 5));
  const forecastHorizonEnd = addDays(today, 15);
  const latestArchiveCutoff = addDays(today, -6);

  const cacheKey = `${latNum.toFixed(3)},${lngNum.toFixed(3)},${toISODate(parsedStart)},${daysCount}`;
  if (weatherCache.has(cacheKey)) {
    return weatherCache.get(cacheKey);
  }

  const forecastPairs = [];
  const archivePairs = [];

  for (let i = 0; i < daysCount; i++) {
    const tripDate = addDays(parsedStart, i);
    const tripIso = toISODate(tripDate);
    if (tripDate >= today && tripDate <= forecastHorizonEnd) {
      forecastPairs.push({ dayNumber: i + 1, tripIso, queryIso: tripIso });
    } else {
      const refDate = shiftToPreviousYearSafe(tripDate, latestArchiveCutoff);
      archivePairs.push({ dayNumber: i + 1, tripIso, queryIso: toISODate(refDate) });
    }
  }

  const mergedDays = {};
  let anySuccess = false;

  try {
    const requests = [];

    if (forecastPairs.length > 0) {
      const fStart = forecastPairs[0].queryIso;
      const fEnd = forecastPairs[forecastPairs.length - 1].queryIso;
      const fUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${latNum}&longitude=${lngNum}` +
        `&start_date=${fStart}&end_date=${fEnd}&timezone=auto` +
        `&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m` +
        `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code`;

      requests.push(
        fetch(fUrl, { signal }).then(async (res) => {
          if (!res.ok) throw new Error(`Forecast HTTP ${res.status}`);
          const data = await res.json();
          Object.assign(mergedDays, buildDayEntriesFromPayload(data, forecastPairs, false));
          anySuccess = true;
        })
      );
    }

    if (archivePairs.length > 0) {
      const sortedQueries = archivePairs.map((p) => p.queryIso).sort();
      const aStart = sortedQueries[0];
      const aEnd = sortedQueries[sortedQueries.length - 1];
      const aUrl =
        `https://archive-api.open-meteo.com/v1/archive?latitude=${latNum}&longitude=${lngNum}` +
        `&start_date=${aStart}&end_date=${aEnd}&timezone=auto` +
        `&hourly=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m` +
        `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code`;

      requests.push(
        fetch(aUrl, { signal }).then(async (res) => {
          if (!res.ok) throw new Error(`Archive HTTP ${res.status}`);
          const data = await res.json();
          Object.assign(mergedDays, buildDayEntriesFromPayload(data, archivePairs, true));
          anySuccess = true;
        })
      );
    }

    await Promise.all(requests);

    if (!anySuccess || Object.keys(mergedDays).length === 0) {
      return {
        status: 'offline',
        daysByNumber: {},
        error: 'Weather forecast unavailable offline'
      };
    }

    const result = {
      status: 'ok',
      daysByNumber: mergedDays,
      error: null
    };
    weatherCache.set(cacheKey, result);
    return result;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    return {
      status: 'offline',
      daysByNumber: {},
      error: 'Weather forecast unavailable offline'
    };
  }
}
