/**
 * HospitalImage.tsx
 *
 * A safe, accessible image component for all hospital photography.
 *
 * Behaviour:
 *  - Reads alt text, dimensions and credit from public/images/real/manifest.json
 *    fetched at module load (once, then cached) so it is always current without
 *    a rebuild.
 *  - Lazy-loads with a soft blur / skeleton placeholder until the image decodes.
 *  - If the file is missing (onError) it replaces itself with a branded navy
 *    gradient + a ShieldPlus icon — never shows a broken-image glyph.
 *  - Always renders accessible alt text (from the manifest, overridable via prop).
 *  - Prefers WebP when the browser supports it via <picture> + <source>.
 *  - Respects prefers-reduced-motion by skipping the blur-in transition.
 *  - Zero external network requests — all paths are relative to /public.
 *
 * Usage:
 *   <HospitalImage id="hero-building" className="w-full h-64 object-cover" />
 *   <HospitalImage id="icu" priority />        ← sets fetchPriority="high"
 *   <HospitalImage id="campus" alt="…override…" />
 */

import React, { useState, useEffect, useRef } from 'react';
import { ShieldPlus } from 'lucide-react';

/* ─── Types ────────────────────────────────────────────────────────────────── */

interface ManifestEntry {
  id: string;
  src: string;
  webp: string;
  alt: string;
  credit: string;
  width: number;
  height: number;
  usage: string;
}

interface Manifest {
  credit: string;
  images: ManifestEntry[];
}

/* ─── Manifest cache ───────────────────────────────────────────────────────── */

let _manifest: Manifest | null = null;
let _manifestPromise: Promise<Manifest> | null = null;

async function loadManifest(): Promise<Manifest> {
  if (_manifest) return _manifest;
  if (_manifestPromise) return _manifestPromise;

  _manifestPromise = fetch('/images/real/manifest.json')
    .then(r => r.json() as Promise<Manifest>)
    .then(data => {
      _manifest = data;
      return data;
    })
    .catch(() => {
      // If the manifest fetch fails, return an empty manifest
      const empty: Manifest = { credit: 'Photo: Government Hospital', images: [] };
      _manifest = empty;
      return empty;
    });

  return _manifestPromise;
}

export function getImageEntry(manifest: Manifest, id: string): ManifestEntry | undefined {
  return manifest.images.find(img => img.id === id);
}

/* ─── Props ────────────────────────────────────────────────────────────────── */

export interface HospitalImageProps {
  /** Manifest image id (e.g. "hero-building", "icu") */
  id: string;
  /** Override the manifest alt text (rarely needed) */
  alt?: string;
  /** Additional class names applied to the wrapper <figure> */
  className?: string;
  /** Additional class names applied to the <img> element */
  imgClassName?: string;
  /** Set fetchPriority="high" for LCP images (hero, above-the-fold) */
  priority?: boolean;
  /** Show the photo credit as a <figcaption> */
  showCredit?: boolean;
  /** Called once the image fully loads */
  onLoad?: () => void;
}

/* ─── States ───────────────────────────────────────────────────────────────── */

type LoadState = 'idle' | 'loading' | 'loaded' | 'error';

/* ─── Fallback gradient — rendered when image is missing / broken ─────────── */
const BrandedFallback: React.FC<{ alt: string; credit: string; className: string }> = ({
  alt,
  credit,
  className,
}) => {
  const positionClass = /\b(absolute|fixed|sticky)\b/.test(className) ? '' : 'relative';
  return (
    <figure
      className={`${positionClass} overflow-hidden bg-gradient-to-br from-[#0D2346] to-[#1a3a6e] flex items-center justify-center ${className}`.trim()}
      aria-label={alt}
    >
    <div className="flex flex-col items-center gap-2 text-white/30 select-none pointer-events-none">
      <ShieldPlus className="w-10 h-10" aria-hidden="true" />
      <span className="text-[11px] font-medium tracking-wide">Government Hospital</span>
    </div>
    <figcaption className="sr-only">{credit}</figcaption>
  </figure>
  );
};

/* ─── Component ────────────────────────────────────────────────────────────── */

export const HospitalImage: React.FC<HospitalImageProps> = ({
  id,
  alt: altOverride,
  className = '',
  imgClassName = '',
  priority = false,
  showCredit = false,
  onLoad,
}) => {
  const [manifest, setManifest] = useState<Manifest | null>(_manifest);
  const [loadState, setLoadState] = useState<LoadState>('idle');

  // Detect prefers-reduced-motion once at component mount
  const reducedMotion = useRef(
    typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  // Load manifest if not already cached
  useEffect(() => {
    if (_manifest) {
      setManifest(_manifest);
      return;
    }
    loadManifest().then(m => setManifest(m));
  }, []);

  // Start loading state once we have the manifest and an entry
  useEffect(() => {
    if (manifest) {
      setLoadState('loading');
    }
  }, [manifest]);

  // ── Not yet loaded ─────────────────────────────────────────────────────
  if (!manifest) {
    return (
      <div
        className={`bg-surface-muted animate-pulse ${className}`}
        aria-hidden="true"
        role="presentation"
      />
    );
  }

  const entry = getImageEntry(manifest, id);
  const alt = altOverride ?? entry?.alt ?? `${id} — Government Hospital`;
  const credit = entry?.credit ?? manifest.credit;

  // ── No manifest entry or image error ──────────────────────────────────
  if (!entry || loadState === 'error') {
    return (
      <BrandedFallback alt={alt} credit={credit} className={className} />
    );
  }

  // ── Normal image render ────────────────────────────────────────────────
  const isLoaded = loadState === 'loaded';
  const skipAnim = reducedMotion.current;
  const positionClass = /\b(absolute|fixed|sticky)\b/.test(className) ? '' : 'relative';

  return (
    <figure className={`${positionClass} overflow-hidden ${className}`.trim()}>
      {/* Skeleton placeholder shown while loading */}
      {!isLoaded && (
        <div
          className="absolute inset-0 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-800 animate-pulse"
          aria-hidden="true"
        />
      )}

      {/* <picture> gives the browser a chance to use WebP */}
      <picture>
        <source srcSet={entry.webp} type="image/webp" />
        <img
          src={entry.src}
          alt={alt}
          width={entry.width}
          height={entry.height}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          onLoad={() => {
            setLoadState('loaded');
            onLoad?.();
          }}
          onError={() => setLoadState('error')}
          className={[
            'w-full h-full object-cover',
            skipAnim
              ? ''
              : isLoaded
                ? 'opacity-100 transition-opacity duration-500'
                : 'opacity-0',
            imgClassName,
          ].join(' ')}
        />
      </picture>

      {/* Optional visible credit line */}
      {showCredit && isLoaded && (
        <figcaption className="absolute bottom-0 inset-x-0 px-3 py-1.5 bg-black/40 text-white/60 text-[10px] text-right leading-tight">
          {credit}
        </figcaption>
      )}

      {/* Always-present SR-only credit */}
      {!showCredit && (
        <figcaption className="sr-only">{credit}</figcaption>
      )}
    </figure>
  );
};
