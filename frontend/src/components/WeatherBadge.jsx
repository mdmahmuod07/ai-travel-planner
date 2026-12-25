import React from 'react';
import {
  Sun,
  CloudSun,
  Cloud,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudSnow,
  CloudLightning
} from 'lucide-react';

export function WeatherIcon({ icon, className = 'w-3.5 h-3.5' }) {
  switch (icon) {
    case 'sun':
      return <Sun className={`${className} text-amber-400 print:text-amber-600 shrink-0`} />;
    case 'cloud-sun':
      return <CloudSun className={`${className} text-sky-300 print:text-sky-600 shrink-0`} />;
    case 'cloud':
      return <Cloud className={`${className} text-slate-300 print:text-slate-600 shrink-0`} />;
    case 'cloud-fog':
      return <CloudFog className={`${className} text-slate-400 print:text-slate-600 shrink-0`} />;
    case 'cloud-drizzle':
      return <CloudDrizzle className={`${className} text-sky-400 print:text-sky-600 shrink-0`} />;
    case 'cloud-rain':
      return <CloudRain className={`${className} text-blue-400 print:text-blue-600 shrink-0`} />;
    case 'cloud-snow':
      return <CloudSnow className={`${className} text-cyan-200 print:text-cyan-700 shrink-0`} />;
    case 'cloud-lightning':
      return <CloudLightning className={`${className} text-amber-300 print:text-amber-700 shrink-0`} />;
    default:
      return <CloudSun className={`${className} text-sky-300 print:text-sky-600 shrink-0`} />;
  }
}
