import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Calendar,
  Compass,
  Send,
  Coins,
  Navigation,
  CheckCircle2,
  ArrowLeftRight
} from 'lucide-react';
import { CURRENCY_RATES, formatCurrencyValue, computeStayTier } from '../utils/currency';
import CityAutocomplete from './CityAutocomplete';

const CURRENCY_BUDGET_CHIPS = {
  INR: [
    { label: '₹30,000', value: 30000, tier: 'Budget' },
    { label: '₹50,000', value: 50000, tier: 'Budget' },
    { label: '₹1,00,000', value: 100000, tier: 'Moderate' },
    { label: '₹2,00,000', value: 200000, tier: 'Luxury' },
    { label: 'Custom', value: null, tier: null }
  ],
  USD: [
    { label: '$400', value: 400, tier: 'Budget' },
    { label: '$1,000', value: 1000, tier: 'Budget' },
    { label: '$2,500', value: 2500, tier: 'Moderate' },
    { label: '$5,000', value: 5000, tier: 'Luxury' },
    { label: 'Custom', value: null, tier: null }
  ],
  EUR: [
    { label: '€400', value: 400, tier: 'Budget' },
    { label: '€1,000', value: 1000, tier: 'Budget' },
    { label: '€2,500', value: 2500, tier: 'Moderate' },
    { label: '€5,000', value: 5000, tier: 'Luxury' },
    { label: 'Custom', value: null, tier: null }
  ],
  GBP: [
    { label: '£350', value: 350, tier: 'Budget' },
    { label: '£800', value: 800, tier: 'Budget' },
    { label: '£2,000', value: 2000, tier: 'Moderate' },
    { label: '£4,000', value: 4000, tier: 'Luxury' },
    { label: 'Custom', value: null, tier: null }
  ],
  JPY: [
    { label: '¥60,000', value: 60000, tier: 'Budget' },
    { label: '¥150,000', value: 150000, tier: 'Budget' },
    { label: '¥300,000', value: 300000, tier: 'Moderate' },
    { label: '¥600,000', value: 600000, tier: 'Luxury' },
    { label: 'Custom', value: null, tier: null }
  ],
  TRY: [
    { label: '₺15,000', value: 15000, tier: 'Budget' },
    { label: '₺30,000', value: 30000, tier: 'Budget' },
    { label: '₺60,000', value: 60000, tier: 'Moderate' },
    { label: '₺120,000', value: 120000, tier: 'Luxury' },
    { label: 'Custom', value: null, tier: null }
  ],
  AUD: [
    { label: 'A$600', value: 600, tier: 'Budget' },
    { label: 'A$1,500', value: 1500, tier: 'Budget' },
    { label: 'A$3,500', value: 3500, tier: 'Moderate' },
    { label: 'A$7,000', value: 7000, tier: 'Luxury' },
    { label: 'Custom', value: null, tier: null }
  ],
  CAD: [
    { label: 'C$550', value: 550, tier: 'Budget' },
    { label: 'C$1,400', value: 1400, tier: 'Budget' },
    { label: 'C$3,200', value: 3200, tier: 'Moderate' },
    { label: 'C$6,500', value: 6500, tier: 'Luxury' },
    { label: 'Custom', value: null, tier: null }
  ]
};

export default function TravelForm({ onSubmit, initialValues, isLoading, onCurrencyChange, externalCurrency }) {
  const [formData, setFormData] = useState({
    destination: 'Tokyo, Japan',
    destination_lat: 35.6762,
    destination_lng: 139.6503,
    destination_country: 'Japan',
    destination_timezone: 'Asia/Tokyo',
    origin: 'Bangalore, Karnataka, India',
    origin_lat: 12.9716,
    origin_lng: 77.5946,
    origin_country: 'India',
    start_date: '',
    duration_days: 5,
    target_budget: 50000,
    currency: 'INR',
    travel_style: 'Budget',
    budget: 'Budget',
    companions: 'Couple',
    dietary_restrictions: ['Vegetarian'],
    interests: ['Food', 'History', 'Nature'],
    special_requests: ''
  });

  const [activeChip, setActiveChip] = useState('₹50,000');
  const [budgetInputText, setBudgetInputText] = useState('50000');
  const [validationErrors, setValidationErrors] = useState({});

  const chips = CURRENCY_BUDGET_CHIPS[formData.currency] || CURRENCY_BUDGET_CHIPS.USD;

  useEffect(() => {
    if (externalCurrency && externalCurrency !== formData.currency) {
      setFormData((prev) => ({ ...prev, currency: externalCurrency }));
      setActiveChip('Custom');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCurrency]);

  useEffect(() => {
    if (initialValues) {
      const nextCurr = initialValues.currency || formData.currency || 'INR';
      const currChips = CURRENCY_BUDGET_CHIPS[nextCurr] || CURRENCY_BUDGET_CHIPS.USD;
      const nextBudget = initialValues.target_budget !== undefined ? initialValues.target_budget : formData.target_budget;
      setFormData((prev) => ({
        ...prev,
        ...initialValues,
        destination_lat: initialValues.destination_lat ?? null,
        destination_lng: initialValues.destination_lng ?? null,
        destination_country: initialValues.destination_country ?? null,
        destination_timezone: initialValues.destination_timezone ?? null,
        target_budget: nextBudget,
        currency: nextCurr,
        travel_style: initialValues.travel_style || initialValues.budget || prev.travel_style
      }));

      if (nextBudget !== null && nextBudget !== undefined && nextBudget !== '') {
        setBudgetInputText(String(nextBudget));
        const found = currChips.find((c) => c.value === Number(nextBudget));
        setActiveChip(found ? found.label : 'Custom');
      }
      setValidationErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialValues]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (field === 'currency' && onCurrencyChange) {
      onCurrencyChange(value);
      const currChips = CURRENCY_BUDGET_CHIPS[value] || CURRENCY_BUDGET_CHIPS.USD;
      const found = currChips.find((c) => c.value === formData.target_budget);
      setActiveChip(found ? found.label : 'Custom');
    }
  };

  const handleDestinationPlaceSelect = (place) => {
    if (!place) {
      setFormData((prev) => ({
        ...prev,
        destination_lat: null,
        destination_lng: null,
        destination_country: null,
        destination_timezone: null
      }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      destination: place.primary,
      destination_lat: Number.isFinite(place.lat) ? place.lat : null,
      destination_lng: Number.isFinite(place.lng) ? place.lng : null,
      destination_country: place.country || null,
      destination_timezone: place.timezone || null
    }));
  };

  const handleOriginPlaceSelect = (place) => {
    if (!place) {
      setFormData((prev) => ({
        ...prev,
        origin_lat: null,
        origin_lng: null,
        origin_country: null
      }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      origin: place.primary,
      origin_lat: Number.isFinite(place.lat) ? place.lat : null,
      origin_lng: Number.isFinite(place.lng) ? place.lng : null,
      origin_country: place.country || null
    }));
  };

  const handleChipSelect = (chip) => {
    setActiveChip(chip.label);
    if (chip.value !== null) {
      setBudgetInputText(String(chip.value));
      setValidationErrors((prev) => ({ ...prev, budget: null }));
      setFormData((prev) => ({
        ...prev,
        target_budget: chip.value,
        travel_style: chip.tier || prev.travel_style,
        budget: chip.tier || prev.budget
      }));
    }
  };

  const handleBudgetNumberChange = (rawVal) => {
    // Strip commas and spaces cleanly while allowing arbitrary positive numbers (e.g. 50000, 47350, 12345, 10003)
    const stripped = String(rawVal).replace(/[,\s]/g, '');
    const digitsOnly = stripped.replace(/[^0-9.]/g, '');
    setBudgetInputText(digitsOnly);

    if (digitsOnly === '') {
      setFormData((prev) => ({ ...prev, target_budget: '' }));
      setActiveChip('Custom');
      return;
    }

    const num = Number(digitsOnly);
    if (Number.isFinite(num)) {
      setFormData((prev) => ({ ...prev, target_budget: num }));
      setValidationErrors((prev) => ({ ...prev, budget: num > 0 ? null : 'Please enter a budget greater than 0.' }));
      const found = chips.find((c) => c.value === num);
      setActiveChip(found ? found.label : 'Custom');
    }
  };

  const toggleDietary = (item) => {
    setFormData((prev) => {
      const exists = prev.dietary_restrictions.includes(item);
      const updated = exists
        ? prev.dietary_restrictions.filter((d) => d !== item)
        : [...prev.dietary_restrictions, item];
      return { ...prev, dietary_restrictions: updated };
    });
  };

  const toggleInterest = (item) => {
    setFormData((prev) => {
      const exists = prev.interests.includes(item);
      const updated = exists
        ? prev.interests.filter((i) => i !== item)
        : [...prev.interests, item];
      return { ...prev, interests: updated };
    });
  };

  const handleSwapOriginDestination = () => {
    setValidationErrors((prev) => ({ ...prev, destination: null }));
    setFormData((prev) => ({
      ...prev,
      origin: prev.destination,
      destination: prev.origin,
      origin_lat: prev.destination_lat,
      origin_lng: prev.destination_lng,
      origin_country: prev.destination_country,
      destination_lat: prev.origin_lat,
      destination_lng: prev.origin_lng,
      destination_country: prev.origin_country,
      destination_timezone: null
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!formData.destination.trim()) {
      errs.destination = 'Please enter or select a destination city.';
    }
    const numericBudget = Number(formData.target_budget);
    if (!formData.target_budget || !Number.isFinite(numericBudget) || numericBudget <= 0) {
      errs.budget = 'Please enter a valid positive trip budget (e.g. 50000).';
    }
    if (Object.keys(errs).length > 0) {
      setValidationErrors(errs);
      return;
    }
    setValidationErrors({});
    const finalData = {
      ...formData,
      start_date: formData.start_date ? formData.start_date : null,
      target_budget: numericBudget,
      budget: formData.travel_style
    };
    onSubmit(finalData);
  };

  const dietaryOptions = ['Vegetarian', 'Vegan', 'Halal', 'Kosher', 'Gluten-Free', 'Dairy-Free', 'Nut Allergy'];
  const interestOptions = ['Food', 'History', 'Art', 'Nature', 'Shopping', 'Nightlife', 'Relaxation', 'Anime & Tech'];

  const numericBudget = Number(formData.target_budget);
  const hasValidBudget = Number.isFinite(numericBudget) && numericBudget > 0;
  const recommendedTier = hasValidBudget
    ? computeStayTier(numericBudget * 0.4, formData.duration_days, formData.currency)
    : 'moderate';

  return (
    <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-6 sm:p-8 backdrop-blur-md shadow-xl print:hidden">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <Compass className="w-6 h-6 text-sky-400" /> Plan Your Next Journey
        </h2>
        <p className="text-slate-400 text-sm mt-1">
          Search any city or town worldwide, set your budget ceiling, and let our 5 specialized AI agents orchestrate your itinerary.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {/* Destination & Origin Worldwide Autocomplete */}
        <div className="space-y-2">
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={handleSwapOriginDestination}
              title="Swap departure and destination cities"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-sky-300 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <ArrowLeftRight className="w-3 h-3" /> Swap From ↔ To
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="origin-input" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                From (Origin)
              </label>
              {formData.origin_lat !== null && formData.origin_lng !== null && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                  <CheckCircle2 className="w-3 h-3" /> {formData.origin_country || 'Pinned'}
                </span>
              )}
            </div>
            <CityAutocomplete
              id="origin-input"
              value={formData.origin}
              onChange={(val) => handleChange('origin', val)}
              onSelectPlace={handleOriginPlaceSelect}
              placeholder="Search any departure city or town..."
              required={false}
              icon={Navigation}
              iconColor="text-emerald-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="destination-input" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                To (Destination) *
              </label>
              {formData.destination_lat !== null && formData.destination_lng !== null && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-400">
                  <CheckCircle2 className="w-3 h-3" /> {formData.destination_lat.toFixed(2)}, {formData.destination_lng.toFixed(2)}
                </span>
              )}
            </div>
            <CityAutocomplete
              id="destination-input"
              value={formData.destination}
              onChange={(val) => {
                handleChange('destination', val);
                if (val.trim()) setValidationErrors((prev) => ({ ...prev, destination: null }));
              }}
              onSelectPlace={handleDestinationPlaceSelect}
              placeholder="Search any destination worldwide..."
              required={true}
              icon={MapPin}
              iconColor="text-sky-400"
            />
            {validationErrors.destination && (
              <p className="mt-1.5 text-xs text-rose-400 font-medium">{validationErrors.destination}</p>
            )}
          </div>
          </div>
        </div>

        {/* Total Budget & Currency Section */}
        <div className="bg-slate-900/90 border border-slate-700/90 rounded-xl p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div>
              <label htmlFor="target-budget-input" className="block text-xs font-bold text-emerald-400 uppercase tracking-wider">
                Total Trip Budget &amp; Currency *
              </label>
              <p className="text-[11px] text-slate-400">Strict ceiling enforced across lodging, dining, transit &amp; sightseeing.</p>
            </div>

            {/* Currency Dropdown */}
            <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg shrink-0">
              <Coins className="w-4 h-4 text-emerald-400" />
              <label htmlFor="form-currency-select" className="text-xs text-slate-400 font-semibold">Currency:</label>
              <select
                id="form-currency-select"
                value={formData.currency}
                onChange={(e) => handleChange('currency', e.target.value)}
                className="bg-transparent text-xs font-bold text-emerald-300 focus:outline-none cursor-pointer"
              >
                {Object.keys(CURRENCY_RATES).map((code) => (
                  <option key={code} value={code} className="bg-slate-900 text-slate-100">
                    {CURRENCY_RATES[code].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Preset Chips */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="text-xs text-slate-400 font-medium">Quick Select:</span>
            {chips.map((chip) => (
              <button
                type="button"
                key={chip.label}
                onClick={() => handleChipSelect(chip)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  activeChip === chip.label
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm shadow-emerald-500/20 font-bold'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Numerical Input Field (Accepts any positive integer without browser step restrictions) */}
          <div className="relative">
            <span className="absolute left-3.5 top-2.5 text-base font-bold text-emerald-400">
              {CURRENCY_RATES[formData.currency]?.symbol || '₹'}
            </span>
            <input
              id="target-budget-input"
              type="text"
              inputMode="numeric"
              value={budgetInputText}
              onChange={(e) => handleBudgetNumberChange(e.target.value)}
              placeholder="e.g. 50000"
              aria-invalid={Boolean(validationErrors.budget)}
              className={`w-full bg-slate-950 border rounded-xl py-2.5 pl-9 pr-24 text-slate-100 font-mono text-base font-bold placeholder-slate-600 focus:outline-none transition ${
                validationErrors.budget
                  ? 'border-rose-500 focus:border-rose-400 focus:ring-1 focus:ring-rose-500/40'
                  : 'border-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40'
              }`}
            />
            <span className="absolute right-3.5 top-3 text-xs text-slate-400 font-semibold uppercase">
              {formData.currency} Ceiling
            </span>
          </div>

          {validationErrors.budget && (
            <p className="mt-2 text-xs text-rose-400 font-medium">{validationErrors.budget}</p>
          )}

          {hasValidBudget && (
            <div className="mt-2 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
              <span>
                Daily Allocation: ~{formatCurrencyValue(Math.round(numericBudget / formData.duration_days), formData.currency)} / day
              </span>
              <span className="text-emerald-400 font-medium">
                {recommendedTier === 'budget'
                  ? 'Hostels, guesthouses & value inns recommended'
                  : recommendedTier === 'luxury'
                  ? 'Luxury boutique hotels & premier stays recommended'
                  : '3-4 Star comfort & boutique hotels recommended'}
              </span>
            </div>
          )}
        </div>

        {/* Start Date, Duration, Travel Style & Companions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="start-date-input" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Start Date (Optional)
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-sky-400 absolute left-3 top-3 pointer-events-none" />
              <input
                id="start-date-input"
                type="date"
                value={formData.start_date}
                onChange={(e) => handleChange('start_date', e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl py-2.5 pl-9 pr-3 text-slate-100 focus:outline-none focus:border-sky-500 text-sm [color-scheme:dark]"
              />
            </div>
            <span className="text-[10px] text-slate-500 mt-1 block">
              {formData.start_date ? 'Used for Open-Meteo weather dates' : 'Blank = starts today (16-day forecast)'}
            </span>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label htmlFor="duration-range" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Duration
              </label>
              <span className="text-xs font-bold text-sky-400">{formData.duration_days} Days</span>
            </div>
            <input
              id="duration-range"
              type="range"
              min="1"
              max="15"
              value={formData.duration_days}
              onChange={(e) => handleChange('duration_days', parseInt(e.target.value, 10))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-500 mt-3"
            />
            <div className="flex justify-between text-[10px] text-slate-500 mt-1.5">
              <span>1 day</span>
              <span>15 days</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Travel Style / Tier
            </label>
            <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-700">
              {['Budget', 'Moderate', 'Luxury'].map((style) => (
                <button
                  type="button"
                  key={style}
                  onClick={() => {
                    handleChange('travel_style', style);
                    handleChange('budget', style);
                  }}
                  className={`py-1.5 text-xs font-semibold rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    formData.travel_style === style
                      ? 'bg-sky-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="companions-select" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Companions
            </label>
            <select
              id="companions-select"
              value={formData.companions}
              onChange={(e) => handleChange('companions', e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl py-2.5 px-3 text-slate-100 focus:outline-none focus:border-sky-500 text-sm"
            >
              <option value="Solo">Solo Traveler</option>
              <option value="Couple">Couple / Partners</option>
              <option value="Family">Family with Kids</option>
              <option value="Friends">Group of Friends</option>
            </select>
          </div>
        </div>

        {/* Interests Selection */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
            Trip Interests &amp; Highlights
          </label>
          <div className="flex flex-wrap gap-2">
            {interestOptions.map((interest) => {
              const active = formData.interests.includes(interest);
              return (
                <button
                  type="button"
                  key={interest}
                  onClick={() => toggleInterest(interest)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    active
                      ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {interest}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dietary Preferences */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
            Dietary Preferences
          </label>
          <div className="flex flex-wrap gap-2">
            {dietaryOptions.map((diet) => {
              const active = formData.dietary_restrictions.includes(diet);
              return (
                <button
                  type="button"
                  key={diet}
                  onClick={() => toggleDietary(diet)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {diet}
                </button>
              );
            })}
          </div>
        </div>

        {/* Special Requests */}
        <div>
          <label htmlFor="special-requests-input" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
            Special Requests / Notes (Optional)
          </label>
          <textarea
            id="special-requests-input"
            rows="2"
            value={formData.special_requests}
            onChange={(e) => handleChange('special_requests', e.target.value)}
            placeholder="e.g. Prefer rail travel, quiet boutique stays, slow-paced mornings..."
            className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40 transition text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 via-sky-600 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 text-white font-bold text-base shadow-lg shadow-sky-500/25 flex items-center justify-center gap-2 transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        >
          {isLoading ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Agents Orchestrating Itinerary...
            </>
          ) : (
            <>
              <Send className="w-5 h-5" /> Generate Multi-Agent Travel Plan
            </>
          )}
        </button>
      </form>
    </div>
  );
}
