import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export default function CopyButton({
  text,
  label = 'Copy',
  successMessage = 'Copied to clipboard',
  onCopied,
  compact = true,
  className = ''
}) {
  const [copied, setCopied] = useState(false);

  if (!text) return null;

  const handleCopy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(String(text));
      setCopied(true);
      onCopied?.(successMessage);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopied?.('Clipboard copy unavailable in this browser');
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? 'Copied!' : label}
      aria-label={label}
      className={`inline-flex items-center gap-1 rounded-md border transition print:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
        copied
          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
          : 'bg-slate-800/90 border-white/10 text-slate-300 hover:text-sky-300 hover:border-sky-400/40 hover:bg-slate-800'
      } ${compact ? 'px-1.5 py-0.5 text-[10px] font-semibold' : 'px-2.5 py-1 text-xs font-semibold'} ${className}`}
    >
      {copied ? <Check className="w-3 h-3 shrink-0" /> : <Copy className="w-3 h-3 shrink-0" />}
      {(!compact || copied) && <span>{copied ? 'Copied!' : label}</span>}
    </button>
  );
}
