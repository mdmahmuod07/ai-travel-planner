import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Luggage,
  ShieldAlert,
  CloudSun,
  CheckSquare,
  Square,
  CreditCard,
  Info,
  Landmark,
  Zap,
  Train,
  RotateCcw,
  Plus,
  X
} from 'lucide-react';
import CopyButton from './CopyButton';

function extractConsularContacts(text) {
  if (!text) return { phones: [], emails: [] };
  const rawPhones = text.match(/\+\d[\d\s-]{6,}\d/g) || [];
  const rawEmails = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const phones = [...new Set(rawPhones.map((p) => p.trim()))].slice(0, 2);
  const emails = [...new Set(rawEmails.map((e) => e.trim()))].slice(0, 2);
  return { phones, emails };
}

const CATEGORY_LABEL_MAP = {
  essential_documents: 'Essential Documents & Travel Funds',
  clothing: 'Clothing & Climate-Appropriate Apparel',
  electronics: 'Electronics, Power & Navigation',
  health: 'Health, Medications & Personal Care'
};

const DEFAULT_CATEGORY_FALLBACKS = {
  essential_documents: [
    'Original Passport (valid for 6+ months) & 2 printed photocopies',
    'Official Visa / Travel Authorization documentation & confirmation',
    'Return flight e-tickets and confirmed hotel vouchers',
    'International credit/debit card & modest local cash funds',
    'Comprehensive travel & health insurance policy certificate'
  ],
  clothing: [
    'Comfortable, broken-in walking shoes for cobblestones & monuments',
    'Versatile breathable daytime layers & evening jacket',
    'Modest attire covering shoulders & knees for sacred monuments',
    'Lightweight rain shell or compact travel umbrella'
  ],
  electronics: [
    'Destination-compatible power plug adapter & dual-voltage charger',
    '10,000mAh+ portable power bank for all-day navigation',
    'USB-C / Lightning multi-charging cables',
    'eSIM QR profile activated or local SIM card'
  ],
  health: [
    'Prescription medications in original containers with doctor note',
    'Compact travel first-aid kit (pain relief, antacids, blister bandages)',
    'Broad-spectrum sunscreen (SPF 30+) & moisturizing lip balm',
    'Reusable insulated water bottle'
  ]
};

function normalizeCategories(packingData) {
  if (!packingData) return [];

  let result = [];

  // Case 1: packingData is an Object: { essential_documents: [...], clothing: [...], ... }
  if (!Array.isArray(packingData) && typeof packingData === 'object') {
    result = Object.entries(packingData).map(([key, val]) => {
      const catKey = key.toLowerCase();
      const catName = CATEGORY_LABEL_MAP[catKey] || key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      const rawItems = Array.isArray(val) ? val : (val ? [val] : []);
      let items = rawItems.map(item => {
        if (typeof item === 'string') return item.trim();
        if (typeof item === 'object' && item !== null) {
          return (item.item || item.name || item.text || item.title || '').trim();
        }
        return String(item).trim();
      }).filter(Boolean);

      if (items.length === 0 && DEFAULT_CATEGORY_FALLBACKS[catKey]) {
        items = DEFAULT_CATEGORY_FALLBACKS[catKey];
      }

      return { category_name: catName, items };
    });
  } else if (Array.isArray(packingData)) {
    // Case 2: packingData is an Array
    result = packingData.map((cat, idx) => {
      if (typeof cat !== 'object' || cat === null) {
        return { category_name: `Category ${idx + 1}`, items: [String(cat)] };
      }

      // Check if cat has any dedicated category key
      for (const [key, label] of Object.entries(CATEGORY_LABEL_MAP)) {
        if (cat[key] && Array.isArray(cat[key]) && cat[key].length > 0) {
          const items = cat[key].map(i => (typeof i === 'object' ? (i?.item || i?.name || String(i)) : String(i)));
          return { category_name: cat.category_name || label, items };
        }
      }

      const catName =
        cat.category_name ||
        cat.name ||
        cat.title ||
        cat.category ||
        (cat.essential_documents && CATEGORY_LABEL_MAP.essential_documents) ||
        (cat.clothing && CATEGORY_LABEL_MAP.clothing) ||
        (cat.electronics && CATEGORY_LABEL_MAP.electronics) ||
        (cat.health && CATEGORY_LABEL_MAP.health) ||
        `Category ${idx + 1}`;

      const rawItems =
        cat.items ||
        cat.checklist ||
        cat.list ||
        cat.essential_documents ||
        cat.clothing ||
        cat.electronics ||
        cat.health ||
        [];

      const itemsList = Array.isArray(rawItems) ? rawItems : [rawItems];
      let items = itemsList
        .map(item => {
          if (typeof item === 'string') return item.trim();
          if (typeof item === 'object' && item !== null) {
            return (item.item || item.name || item.text || item.title || '').trim();
          }
          return String(item || '').trim();
        })
        .filter(Boolean);

      // Match key for default fallback if items are empty
      const matchedKey = Object.keys(DEFAULT_CATEGORY_FALLBACKS).find(k =>
        catName.toLowerCase().includes(k.replace('_', ' ')) || catName.toLowerCase().includes(k)
      );
      if (items.length === 0 && matchedKey) {
        items = DEFAULT_CATEGORY_FALLBACKS[matchedKey];
      }

      return { category_name: catName, items };
    });
  }

  // Ensure items are non-empty
  return result.filter(c => c && c.items && c.items.length > 0);
}

export default function PackingChecklist({ packingList, travelTips, onNotify }) {
  const [checkedItems, setCheckedItems] = useState({});
  const [customItems, setCustomItems] = useState([]);
  const [newCustomItem, setNewCustomItem] = useState('');

  const toggleItem = (itemKey) => {
    setCheckedItems((prev) => ({
      ...prev,
      [itemKey]: !prev[itemKey]
    }));
  };

  const handleAddCustomItem = (e) => {
    e.preventDefault();
    const text = newCustomItem.trim();
    if (!text) return;
    setCustomItems((prev) => [...prev, text]);
    setNewCustomItem('');
    onNotify?.(`Added "${text}" to packing checklist`);
  };

  const handleRemoveCustomItem = (idxToRemove) => {
    setCustomItems((prev) => prev.filter((_, idx) => idx !== idxToRemove));
    setCheckedItems((prev) => {
      const next = {};
      Object.entries(prev).forEach(([k, val]) => {
        if (!k.startsWith('custom-')) {
          next[k] = val;
        } else {
          const idx = Number(k.replace('custom-', ''));
          if (idx < idxToRemove) next[k] = val;
          else if (idx > idxToRemove) next[`custom-${idx - 1}`] = val;
        }
      });
      return next;
    });
  };

  const categories = useMemo(() => normalizeCategories(packingList), [packingList]);
  const totalItems = useMemo(
    () => categories.reduce((sum, c) => sum + c.items.length, 0) + customItems.length,
    [categories, customItems.length]
  );
  const checkedCount = useMemo(() => {
    let count = 0;
    categories.forEach((cat, catIdx) => {
      cat.items.forEach((_, itemIdx) => {
        if (checkedItems[`${catIdx}-${itemIdx}`]) count += 1;
      });
    });
    customItems.forEach((_, idx) => {
      if (checkedItems[`custom-${idx}`]) count += 1;
    });
    return count;
  }, [categories, customItems, checkedItems]);
  const pctPacked = totalItems > 0 ? Math.round((checkedCount / totalItems) * 100) : 0;
  const consularContacts = useMemo(
    () => extractConsularContacts(travelTips?.embassy_info),
    [travelTips?.embassy_info]
  );

  return (
    <motion.section
      id="packing-section"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="scroll-mt-28 grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 print:break-inside-avoid"
    >
      {/* Packing Checklist */}
      {categories.length > 0 && (
        <div className="bg-slate-900/75 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl print:bg-white print:border-slate-300 print:text-slate-900">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
            <h3 className="text-lg font-bold text-white print:text-slate-900 flex items-center gap-2">
              <Luggage className="w-5 h-5 text-indigo-400 print:text-indigo-600" /> Climate &amp; Destination-Aware Packing Checklist
            </h3>
            {checkedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCheckedItems({});
                  onNotify?.('Cleared packing checks', 'info');
                }}
                title="Reset all checked packing items"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-semibold text-slate-200 transition print:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <RotateCcw className="w-3 h-3" /> Clear Checks
              </button>
            )}
          </div>

          {/* Live Packing Progress Bar */}
          <div className="mb-4 p-3 rounded-xl bg-slate-950/70 border border-white/10 print:hidden">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 font-semibold">Packing Progress</span>
              <span className="font-bold text-indigo-300 font-mono">
                {checkedCount} / {totalItems} packed • {pctPacked}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${pctPacked}%` }}
              />
            </div>
          </div>

          <div className="space-y-4">
            {categories.map((cat, catIdx) => (
              <div key={catIdx} className="bg-slate-950/60 rounded-xl p-4 border border-white/10 print:bg-slate-50 print:border-slate-200">
                <h4 className="text-xs font-bold text-sky-400 print:text-sky-700 uppercase tracking-wider mb-2.5">
                  {cat.category_name}
                </h4>
                <div className="space-y-2">
                  {cat.items.map((item, itemIdx) => {
                    const key = `${catIdx}-${itemIdx}`;
                    const isChecked = !!checkedItems[key];
                    return (
                      <div
                        role="checkbox"
                        aria-checked={isChecked}
                        tabIndex={0}
                        key={itemIdx}
                        onClick={() => toggleItem(key)}
                        onKeyDown={(e) => {
                          if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();
                            toggleItem(key);
                          }
                        }}
                        className="w-full flex items-start gap-2.5 text-left py-1 text-xs group cursor-pointer select-none print:text-slate-900 focus:outline-none"
                      >
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-400 print:text-emerald-700 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-500 print:text-slate-500 group-hover:text-slate-300 shrink-0 mt-0.5" />
                        )}
                        <span className={`transition leading-relaxed ${isChecked ? 'line-through text-slate-500 print:text-slate-400' : 'text-slate-200 print:text-slate-900'}`}>
                          {item}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Personal Custom Packing Items */}
            <div className="bg-slate-950/60 rounded-xl p-4 border border-white/10 print:bg-slate-50 print:border-slate-200">
              <h4 className="text-xs font-bold text-indigo-300 print:text-indigo-700 uppercase tracking-wider mb-2.5">
                Your Custom Items
              </h4>
              {customItems.length > 0 && (
                <div className="space-y-2 mb-3">
                  {customItems.map((item, idx) => {
                    const key = `custom-${idx}`;
                    const isChecked = !!checkedItems[key];
                    return (
                      <div key={key} className="flex items-center justify-between gap-2 text-xs">
                        <div
                          role="checkbox"
                          aria-checked={isChecked}
                          tabIndex={0}
                          onClick={() => toggleItem(key)}
                          onKeyDown={(e) => {
                            if (e.key === ' ' || e.key === 'Enter') {
                              e.preventDefault();
                              toggleItem(key);
                            }
                          }}
                          className="grow flex items-start gap-2.5 py-0.5 cursor-pointer select-none focus:outline-none"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400 print:text-emerald-700 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          )}
                          <span className={isChecked ? 'line-through text-slate-500' : 'text-slate-200 print:text-slate-900'}>
                            {item}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomItem(idx)}
                          aria-label={`Remove ${item}`}
                          className="p-1 text-slate-400 hover:text-rose-400 rounded transition print:hidden"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <form onSubmit={handleAddCustomItem} className="flex items-center gap-2 print:hidden">
                <input
                  type="text"
                  value={newCustomItem}
                  onChange={(e) => setNewCustomItem(e.target.value)}
                  placeholder="Add personal item (e.g. Umbrella, Adapter)..."
                  className="w-full bg-slate-900 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-400"
                />
                <button
                  type="submit"
                  disabled={!newCustomItem.trim()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-xs font-bold shrink-0 transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Travel Safety, Legal & Infrastructure Guide */}
      {travelTips && (
        <div className="bg-slate-900/75 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl flex flex-col justify-between print:bg-white print:border-slate-300 print:text-slate-900">
          <div>
            <h3 className="text-lg font-bold text-white print:text-slate-900 flex items-center gap-2 mb-4">
              <ShieldAlert className="w-5 h-5 text-purple-400 print:text-purple-600" /> Travel Safety, Legal &amp; Infrastructure Guide
            </h3>

            <div className="space-y-3.5 text-xs">
              {/* Weather */}
              {travelTips.weather_summary && (
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-white/10 print:bg-slate-50 print:border-slate-200">
                  <div className="flex items-center gap-2 font-semibold text-slate-100 print:text-slate-900 mb-1">
                    <CloudSun className="w-4 h-4 text-amber-400 print:text-amber-600" /> Weather Expectations
                  </div>
                  <p className="text-slate-300 print:text-slate-700 leading-relaxed">{travelTips.weather_summary}</p>
                </div>
              )}

              {/* Bilateral Visa & Entry Guidance */}
              {travelTips.visa_and_entry && (
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-white/10 print:bg-slate-50 print:border-slate-200">
                  <div className="flex items-center gap-2 font-semibold text-slate-100 print:text-slate-900 mb-1">
                    <Info className="w-4 h-4 text-sky-400 print:text-sky-600" /> Bilateral Visa &amp; Entry Evaluation
                  </div>
                  <p className="text-slate-200 print:text-slate-800 leading-relaxed">{travelTips.visa_and_entry}</p>
                </div>
              )}

              {/* Electrical Standards */}
              {travelTips.electrical_specs && (
                <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/30 print:bg-amber-50 print:border-amber-200">
                  <div className="flex items-center gap-2 font-semibold text-amber-300 print:text-amber-900 mb-1">
                    <Zap className="w-4 h-4 text-amber-400 print:text-amber-600" /> Electrical Standards &amp; Power Plugs
                  </div>
                  <p className="text-amber-200/95 print:text-amber-900 leading-relaxed font-mono text-[11px]">
                    {travelTips.electrical_specs}
                  </p>
                </div>
              )}

              {/* Transit Infrastructure */}
              {travelTips.transit_tips && (
                <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 print:bg-emerald-50 print:border-emerald-200">
                  <div className="flex items-center gap-2 font-semibold text-emerald-300 print:text-emerald-900 mb-1">
                    <Train className="w-4 h-4 text-emerald-400 print:text-emerald-600" /> Contactless Transit &amp; Mobility Card
                  </div>
                  <p className="text-emerald-200/95 print:text-emerald-900 leading-relaxed">
                    {travelTips.transit_tips}
                  </p>
                </div>
              )}

              {/* Diplomatic Mission Assistance */}
              {travelTips.embassy_info && (
                <div className="p-3.5 rounded-xl bg-sky-950/40 border border-sky-500/30 print:bg-sky-50 print:border-sky-300">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 font-bold text-sky-300 print:text-sky-800">
                      <Landmark className="w-4 h-4 text-sky-400 print:text-sky-600" /> Consular &amp; Diplomatic Mission Assistance
                    </div>
                    <CopyButton
                      text={travelTips.embassy_info}
                      label="Copy Info"
                      successMessage="Copied embassy details"
                      onCopied={onNotify}
                      compact={false}
                      className="text-[10px] py-0.5 px-2"
                    />
                  </div>
                  <p className="text-slate-200 print:text-slate-800 leading-relaxed text-[11px] whitespace-pre-line font-mono">
                    {travelTips.embassy_info}
                  </p>
                  {(consularContacts.phones.length > 0 || consularContacts.emails.length > 0) && (
                    <div className="mt-2.5 pt-2 border-t border-sky-500/20 flex flex-wrap items-center gap-1.5 print:hidden">
                      {consularContacts.phones.map((ph, idx) => (
                        <CopyButton
                          key={`ph-${idx}`}
                          text={ph}
                          label={ph}
                          successMessage={`Copied phone ${ph}`}
                          onCopied={onNotify}
                          compact={false}
                          className="text-[10px] font-mono py-0.5 px-2 bg-slate-900/80"
                        />
                      ))}
                      {consularContacts.emails.map((em, idx) => (
                        <CopyButton
                          key={`em-${idx}`}
                          text={em}
                          label={em}
                          successMessage={`Copied email ${em}`}
                          onCopied={onNotify}
                          compact={false}
                          className="text-[10px] font-mono py-0.5 px-2 bg-slate-900/80"
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Payment & Currency */}
              {travelTips.currency_and_payment_tips && (
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-white/10 print:bg-slate-50 print:border-slate-200">
                  <div className="flex items-center gap-2 font-semibold text-slate-100 print:text-slate-900 mb-1">
                    <CreditCard className="w-4 h-4 text-emerald-400 print:text-emerald-600" /> Currency &amp; Payment Practices
                  </div>
                  <p className="text-slate-300 print:text-slate-700 leading-relaxed">{travelTips.currency_and_payment_tips}</p>
                </div>
              )}

              {/* Local Customs & Etiquette */}
              {travelTips.local_customs && travelTips.local_customs.length > 0 && (
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-white/10 print:bg-slate-50 print:border-slate-200">
                  <span className="font-semibold text-slate-100 print:text-slate-900 block mb-1">Local Etiquette &amp; Customs</span>
                  <ul className="list-disc list-inside space-y-1 text-slate-300 print:text-slate-700 leading-relaxed">
                    {travelTips.local_customs.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </motion.section>
  );
}
