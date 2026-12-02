/**
 * EmergencyPage.tsx — /emergency
 *
 * A calm, high-contrast 4-step emergency intake flow designed for a
 * stressed person on a phone. One decision per screen, large touch targets,
 * clear plain-language copy.
 *
 * Steps:
 *   1. Severity  — CRITICAL / MODERATE / MILD
 *   2. Location  — GPS with consent, typed address, or "tell later"
 *   3. Register  — minimal patient form
 *   4. Confirm   — case code, status timeline, share link
 *
 * Rules:
 *  - Never block submission on optional fields.
 *  - If the network is down, save offline and retry automatically.
 *  - No external images. No external map SDK loaded at runtime.
 *  - OSM iframe used for the draggable pin; falls back to a text field.
 *  - All clinical choices are advisory — hospital staff confirm severity.
 */

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { Link } from 'react-router-dom';
import {
  PhoneCall,
  ArrowLeft,
  AlertTriangle,
  AlertCircle,
  Heart,
  MapPin,
  Navigation,
  Check,
  ChevronRight,
  Clock,
  Share2,
  RefreshCw,
  WifiOff,
  User,
  Clipboard,
  Ambulance,
  CheckCircle2,
} from 'lucide-react';

import { useLanguage } from '../context/LanguageContext';
import { LanguageToggle } from '../components/common/LanguageToggle';
import { ThemeToggle } from '../components/common/ThemeToggle';
import {
  Severity,
  GeolocationCapture,
  EmergencyCase,
  CaseStatus,
  newCaseId,
  submitEmergencyCase,
  getCaseStatus,
  buildShareLink,
  retryPendingCases,
  SubmitResult,
} from '../services/emergencyService';

/* ─── Env ──────────────────────────────────────────────────────────────────── */
const ENV_PHONE = import.meta.env.VITE_EMERGENCY_PHONE as string | undefined;
const IS_DEV    = import.meta.env.DEV as boolean;
const HOTLINE   = ENV_PHONE || '+91 80556 67888';
const AMBULANCE = '108';

/* ─── Types ────────────────────────────────────────────────────────────────── */
type Step = 1 | 2 | 3 | 4;

interface FormState {
  name: string;
  age: string;
  sex: '' | 'male' | 'female' | 'other';
  contactPhone: string;
  reportedBy: '' | 'patient' | 'family' | 'bystander';
  symptoms: string[];
  customSymptom: string;
  conscious: boolean | null;
  breathingNormally: boolean | null;
  allergies: string;
}

const SYMPTOM_CHIPS = [
  'Chest pain',
  'Difficulty breathing',
  'Head injury',
  'High fever',
  'Severe pain',
  'Bleeding',
  'Fracture / broken bone',
  'Fainting / unconscious',
  'Stroke signs',
  'Allergic reaction',
  'Burns',
  'Poisoning',
];

/* ─── Progress bar ─────────────────────────────────────────────────────────── */
const ProgressBar: React.FC<{ step: Step }> = ({ step }) => {
  const labels = ['Severity', 'Location', 'Register', 'Confirm'];
  return (
    <nav aria-label="Emergency intake progress" className="px-4 pt-4 pb-2 max-w-lg mx-auto w-full">
      <div className="flex items-center gap-1">
        {labels.map((label, i) => {
          const n = (i + 1) as Step;
          const done = n < step;
          const active = n === step;
          return (
            <React.Fragment key={n}>
              <div className="flex flex-col items-center gap-1 flex-shrink-0">
                <div
                  className={[
                    'w-8 h-8 rounded-full flex items-center justify-center text-sm font-black border-2 transition-colors',
                    done   ? 'bg-white border-white text-[#0D2346]' :
                    active ? 'bg-white/20 border-white text-white'  :
                             'bg-white/5  border-white/20 text-white/30',
                  ].join(' ')}
                  aria-current={active ? 'step' : undefined}
                >
                  {done ? <Check className="w-4 h-4" /> : n}
                </div>
                <span className={`text-[10px] font-semibold tracking-wide ${active ? 'text-white' : 'text-white/30'}`}>
                  {label}
                </span>
              </div>
              {i < labels.length - 1 && (
                <div className={`flex-1 h-0.5 mb-4 rounded-full ${n < step ? 'bg-white' : 'bg-white/15'}`} aria-hidden="true" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </nav>
  );
};

/* ─── Emergency phone banner ───────────────────────────────────────────────── */
const PhoneBanner: React.FC<{ visible: boolean }> = ({ visible }) => {
  if (!visible) return null;
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="bg-danger text-white px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 animate-in slide-in-from-top duration-200"
    >
      <div className="flex items-center gap-3">
        <AlertCircle className="w-6 h-6 shrink-0 animate-pulse" aria-hidden="true" />
        <span className="text-base font-bold leading-snug">Call the emergency number now</span>
      </div>
      <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-end">
        <a
          href={`tel:${HOTLINE}`}
          className="inline-flex items-center gap-2 bg-white text-danger font-black text-lg px-5 py-2.5 rounded-xl hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
          aria-label={`Call hospital emergency line ${HOTLINE}`}
        >
          <PhoneCall className="w-5 h-5" aria-hidden="true" />
          {HOTLINE}
        </a>
        <a
          href={`tel:${AMBULANCE}`}
          className="inline-flex items-center gap-2 bg-white/20 border-2 border-white/40 text-white font-black text-lg px-5 py-2.5 rounded-xl hover:bg-white/30 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
          aria-label="Call national ambulance 108"
        >
          <Ambulance className="w-5 h-5" aria-hidden="true" />
          108
        </a>
      </div>
    </div>
  );
};

/* ─── STEP 1 — Severity ────────────────────────────────────────────────────── */
const Step1Severity: React.FC<{
  onSelect: (s: Severity) => void;
}> = ({ onSelect }) => (
  <div className="max-w-lg mx-auto w-full space-y-4">
    <h1 className="text-3xl sm:text-4xl font-black text-white leading-tight" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      How serious is it?
    </h1>
    <p className="text-white/60 text-base">Choose the option that best describes the situation.</p>

    <div className="space-y-3 mt-4">
      {/* CRITICAL */}
      <button
        onClick={() => onSelect('CRITICAL')}
        className={[
          'w-full min-h-[80px] rounded-2xl border-2 border-red-400 bg-red-900/60',
          'flex items-center gap-4 px-5 py-4 text-left',
          'hover:bg-red-800/80 active:scale-[0.98] transition-all',
          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-400/60',
        ].join(' ')}
        aria-label="Critical emergency"
      >
        <AlertCircle className="w-9 h-9 text-red-400 shrink-0" aria-hidden="true" />
        <div>
          <span className="block text-xl font-black text-white tracking-tight">CRITICAL</span>
          <span className="block text-sm text-red-200 leading-snug mt-0.5">
            Not breathing, unconscious, heavy bleeding, chest pain, stroke signs
          </span>
        </div>
        <ChevronRight className="ml-auto w-6 h-6 text-red-400 shrink-0" aria-hidden="true" />
      </button>

      {/* MODERATE */}
      <button
        onClick={() => onSelect('MODERATE')}
        className={[
          'w-full min-h-[80px] rounded-2xl border-2 border-amber-400 bg-amber-900/40',
          'flex items-center gap-4 px-5 py-4 text-left',
          'hover:bg-amber-800/60 active:scale-[0.98] transition-all',
          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/60',
        ].join(' ')}
        aria-label="Moderate emergency"
      >
        <AlertTriangle className="w-9 h-9 text-amber-400 shrink-0" aria-hidden="true" />
        <div>
          <span className="block text-xl font-black text-white tracking-tight">MODERATE</span>
          <span className="block text-sm text-amber-200 leading-snug mt-0.5">
            Serious pain, broken bone, high fever, difficulty breathing but awake
          </span>
        </div>
        <ChevronRight className="ml-auto w-6 h-6 text-amber-400 shrink-0" aria-hidden="true" />
      </button>

      {/* MILD */}
      <button
        onClick={() => onSelect('MILD')}
        className={[
          'w-full min-h-[80px] rounded-2xl border-2 border-green-400 bg-green-900/30',
          'flex items-center gap-4 px-5 py-4 text-left',
          'hover:bg-green-800/50 active:scale-[0.98] transition-all',
          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-400/60',
        ].join(' ')}
        aria-label="Mild emergency"
      >
        <Heart className="w-9 h-9 text-green-400 shrink-0" aria-hidden="true" />
        <div>
          <span className="block text-xl font-black text-white tracking-tight">MILD</span>
          <span className="block text-sm text-green-200 leading-snug mt-0.5">
            Minor injury or illness that still needs a doctor
          </span>
        </div>
        <ChevronRight className="ml-auto w-6 h-6 text-green-400 shrink-0" aria-hidden="true" />
      </button>
    </div>
  </div>
);

/* ─── STEP 2 — Location ────────────────────────────────────────────────────── */
type LocationStep = 'consent' | 'requesting' | 'map' | 'typed' | 'denied' | 'low-accuracy';

const Step2Location: React.FC<{
  onComplete: (loc: GeolocationCapture | null) => void;
  onSkip: () => void;
  onBack: () => void;
}> = ({ onComplete, onSkip, onBack }) => {
  const [sub, setSub] = useState<LocationStep>('consent');
  const [consented, setConsented] = useState(false);
  const [capture, setCapture] = useState<GeolocationCapture | null>(null);
  const [typedAddress, setTypedAddress] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const watchRef = useRef<number | null>(null);

  const LOW_ACCURACY_THRESHOLD = 150; // metres

  const requestGPS = useCallback(() => {
    if (!navigator.geolocation) {
      setErrorMsg('Your device does not support GPS location.');
      setSub('denied');
      return;
    }
    setSub('requesting');
    const id = navigator.geolocation.watchPosition(
      pos => {
        const c: GeolocationCapture = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
          method: 'gps',
        };
        setCapture(c);
        if (pos.coords.accuracy > LOW_ACCURACY_THRESHOLD) {
          setSub('low-accuracy');
        } else {
          setSub('map');
        }
      },
      err => {
        if (err.code === 1) {
          setErrorMsg('Location access was denied. You can type your address instead.');
          setSub('denied');
        } else if (err.code === 3) {
          setErrorMsg('Location timed out. Please type your address or landmark instead.');
          setSub('denied');
        } else {
          setErrorMsg('Could not get your location. Please type your address instead.');
          setSub('denied');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
    watchRef.current = id;
  }, []);

  useEffect(() => {
    return () => {
      if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    };
  }, []);

  /* Consent screen */
  if (sub === 'consent') {
    return (
      <div className="max-w-lg mx-auto w-full space-y-6">
        <button onClick={onBack} className="flex items-center gap-1.5 text-white/60 hover:text-white text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <h2 className="text-3xl font-black text-white leading-tight">Where are you?</h2>
        <p className="text-white/70 text-base leading-relaxed">
          Sharing your location helps our ambulance team find you faster.
          Your location is used only for this emergency request and is not stored permanently.
        </p>
        <label className="flex items-start gap-3 cursor-pointer">
          <div className="relative mt-0.5">
            <input
              type="checkbox"
              className="sr-only"
              checked={consented}
              onChange={e => setConsented(e.target.checked)}
            />
            <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors ${consented ? 'bg-white border-white' : 'border-white/40 bg-white/10'}`}>
              {consented && <Check className="w-4 h-4 text-[#0D2346]" aria-hidden="true" />}
            </div>
          </div>
          <span className="text-white text-base font-semibold leading-snug">
            I consent to sharing my location for this emergency request
          </span>
        </label>
        <div className="space-y-3">
          <button
            disabled={!consented}
            onClick={requestGPS}
            className={[
              'w-full min-h-[64px] rounded-2xl flex items-center justify-center gap-3 text-xl font-black transition-all',
              consented
                ? 'bg-white text-[#0D2346] hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40'
                : 'bg-white/10 text-white/30 cursor-not-allowed',
            ].join(' ')}
          >
            <Navigation className="w-7 h-7" aria-hidden="true" />
            Share my location
          </button>
          <button
            onClick={() => setSub('typed')}
            className="w-full min-h-[56px] rounded-2xl border-2 border-white/30 text-white text-lg font-semibold hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
          >
            Type address or landmark instead
          </button>
          <button
            onClick={onSkip}
            className="w-full min-h-[48px] text-white/50 hover:text-white/80 text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-xl"
          >
            I will tell you my location when you arrive
          </button>
        </div>
      </div>
    );
  }

  /* Requesting GPS */
  if (sub === 'requesting') {
    return (
      <div className="max-w-lg mx-auto w-full flex flex-col items-center gap-6 py-8">
        <div className="w-16 h-16 rounded-full border-4 border-white/20 border-t-white animate-spin" role="status" aria-label="Getting your location…" />
        <p className="text-white text-xl font-semibold text-center">Getting your location…</p>
        <button onClick={() => setSub('typed')} className="text-white/60 hover:text-white underline text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded">
          Type address instead
        </button>
      </div>
    );
  }

  /* Denied / timeout */
  if (sub === 'denied') {
    return (
      <div className="max-w-lg mx-auto w-full space-y-5">
        <button onClick={() => setSub('consent')} className="flex items-center gap-1.5 text-white/60 hover:text-white text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="bg-amber-900/50 border border-amber-400/40 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-amber-200 text-base">{errorMsg}</p>
        </div>
        <input
          type="text"
          value={typedAddress}
          onChange={e => setTypedAddress(e.target.value)}
          placeholder="e.g. Beside MLRIT, Dundigal or House number and street"
          className="w-full min-h-[64px] text-lg bg-white/10 border-2 border-white/30 rounded-2xl px-5 text-white placeholder:text-white/40 focus:outline-none focus:border-white/60"
        />
        <div className="flex flex-col gap-3">
          <button
            onClick={() => onComplete({ latitude: 0, longitude: 0, accuracyMeters: 0, method: 'typed', typedAddress })}
            className="w-full min-h-[64px] bg-white text-[#0D2346] font-black text-xl rounded-2xl hover:opacity-90 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
          >
            Continue with this address
          </button>
          <button onClick={onSkip} className="w-full min-h-[48px] text-white/50 hover:text-white/80 text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-xl">
            Skip — I will tell you later
          </button>
        </div>
      </div>
    );
  }

  /* Low accuracy warning */
  if (sub === 'low-accuracy' && capture) {
    return (
      <div className="max-w-lg mx-auto w-full space-y-5">
        <div className="bg-amber-900/50 border border-amber-400/40 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-amber-200 font-semibold">Low GPS accuracy ({capture.accuracyMeters} m)</p>
            <p className="text-amber-200/80 text-sm mt-1">Your location is approximate. You can type a more precise address or use it anyway.</p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <button
            onClick={() => onComplete(capture)}
            className="w-full min-h-[64px] bg-white text-[#0D2346] font-black text-xl rounded-2xl hover:opacity-90 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
          >
            Use this location anyway
          </button>
          <button onClick={() => setSub('typed')} className="w-full min-h-[56px] border-2 border-white/30 text-white text-lg font-semibold rounded-2xl hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40">
            Type a more precise address
          </button>
          <button onClick={onSkip} className="w-full min-h-[48px] text-white/50 hover:text-white/80 text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-xl">
            Skip
          </button>
        </div>
      </div>
    );
  }

  /* Typed address */
  if (sub === 'typed') {
    return (
      <div className="max-w-lg mx-auto w-full space-y-5">
        <button onClick={() => setSub('consent')} className="flex items-center gap-1.5 text-white/60 hover:text-white text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <h2 className="text-2xl font-black text-white">Type your address or landmark</h2>
        <input
          type="text"
          autoFocus
          value={typedAddress}
          onChange={e => setTypedAddress(e.target.value)}
          placeholder="e.g. Shop 12, Main Street, Dundigal or near water tower"
          className="w-full min-h-[64px] text-lg bg-white/10 border-2 border-white/30 rounded-2xl px-5 text-white placeholder:text-white/40 focus:outline-none focus:border-white/60"
        />
        <div className="flex flex-col gap-3">
          <button
            onClick={() => onComplete({ latitude: 0, longitude: 0, accuracyMeters: 0, method: 'typed', typedAddress })}
            className="w-full min-h-[64px] bg-white text-[#0D2346] font-black text-xl rounded-2xl hover:opacity-90 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
          >
            Continue with this address
          </button>
          <button onClick={onSkip} className="w-full min-h-[48px] text-white/50 hover:text-white/80 text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-xl">
            Skip — I will tell you later
          </button>
        </div>
      </div>
    );
  }

  /* Map confirmation (GPS acquired) */
  if (sub === 'map' && capture) {
    const { latitude: lat, longitude: lng, accuracyMeters } = capture;
    // OSM iframe embed with draggable marker — no JS SDK loaded
    const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.003},${lat - 0.003},${lng + 0.003},${lat + 0.003}&layer=mapnik&marker=${lat},${lng}`;

    return (
      <div className="max-w-lg mx-auto w-full space-y-4">
        <button onClick={() => setSub('consent')} className="flex items-center gap-1.5 text-white/60 hover:text-white text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="flex items-center gap-2">
          <MapPin className="w-6 h-6 text-green-400" aria-hidden="true" />
          <h2 className="text-2xl font-black text-white">Your location</h2>
        </div>
        <p className="text-white/70 text-sm">
          Accuracy: <span className="font-bold text-white">{accuracyMeters} metres</span> ·
          If the pin is wrong, type your address instead.
        </p>

        {/* Map iframe — loads from OSM, no API key needed */}
        <div className="rounded-2xl overflow-hidden border-2 border-white/20 h-52">
          <iframe
            title="Your location on map"
            src={mapSrc}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin"
          />
        </div>

        <p className="text-white/50 text-xs text-center">
          Map: © <a href="https://www.openstreetmap.org/copyright" className="underline" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors
        </p>

        <div className="flex flex-col gap-3">
          <button
            onClick={() => onComplete(capture)}
            className="w-full min-h-[64px] bg-white text-[#0D2346] font-black text-xl rounded-2xl hover:opacity-90 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
          >
            <span className="flex items-center justify-center gap-2">
              <Check className="w-6 h-6" aria-hidden="true" />
              Confirm my location
            </span>
          </button>
          <button onClick={() => setSub('typed')} className="w-full min-h-[48px] border-2 border-white/30 text-white text-base font-semibold rounded-2xl hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40">
            Type address instead
          </button>
        </div>
      </div>
    );
  }

  return null;
};

/* ─── STEP 3 — Register ────────────────────────────────────────────────────── */
const Step3Register: React.FC<{
  form: FormState;
  onChange: (f: Partial<FormState>) => void;
  onSubmit: () => void;
  onBack: () => void;
  submitting: boolean;
  offline: boolean;
}> = ({ form, onChange, onSubmit, onBack, submitting, offline }) => {
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (form.age !== '' && (isNaN(Number(form.age)) || Number(form.age) < 0 || Number(form.age) > 150)) {
      e.age = 'Enter a valid age';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (validate()) onSubmit();
  };

  const toggleSymptom = (chip: string) => {
    const next = form.symptoms.includes(chip)
      ? form.symptoms.filter(s => s !== chip)
      : [...form.symptoms, chip];
    onChange({ symptoms: next });
  };

  const BoolButton: React.FC<{
    label: string;
    value: boolean | null;
    target: boolean;
    onPress: (v: boolean) => void;
  }> = ({ label, value, target, onPress }) => (
    <button
      type="button"
      onClick={() => onPress(target)}
      className={[
        'flex-1 min-h-[52px] rounded-xl text-lg font-bold border-2 transition-all',
        value === target
          ? (target ? 'bg-green-600 border-green-400 text-white' : 'bg-red-700 border-red-400 text-white')
          : 'border-white/20 text-white/60 hover:text-white hover:border-white/40',
        'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30',
      ].join(' ')}
      aria-pressed={value === target}
    >
      {label}
    </button>
  );

  return (
    <div className="max-w-lg mx-auto w-full">
      <button onClick={onBack} className="flex items-center gap-1.5 text-white/60 hover:text-white text-sm mb-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded">
        <ArrowLeft className="w-4 h-4" /> Back
      </button>
      <h2 className="text-3xl font-black text-white mb-2 leading-tight">Register now</h2>
      <p className="text-white/60 text-sm mb-6">Only the name is required. Fill in as much as you can.</p>

      {offline && (
        <div className="bg-amber-900/50 border border-amber-400/40 rounded-2xl p-3 flex items-center gap-3 mb-4">
          <WifiOff className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
          <p className="text-amber-200 text-sm">No network. Your case will be saved and sent when connection returns.</p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Name */}
        <div>
          <label htmlFor="em-name" className="block text-white font-semibold text-base mb-1.5">
            Patient name <span className="text-red-400">*</span>
          </label>
          <input
            id="em-name"
            type="text"
            autoComplete="name"
            value={form.name}
            onChange={e => onChange({ name: e.target.value })}
            aria-required="true"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'em-name-err' : undefined}
            className={`w-full min-h-[56px] text-lg bg-white/10 border-2 ${errors.name ? 'border-red-400' : 'border-white/30'} rounded-2xl px-4 text-white placeholder:text-white/40 focus:outline-none focus:border-white/60`}
            placeholder="Full name"
          />
          {errors.name && <p id="em-name-err" className="text-red-400 text-sm mt-1" role="alert">{errors.name}</p>}
        </div>

        {/* Age + Sex row */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="em-age" className="block text-white font-semibold text-sm mb-1.5">Age</label>
            <input
              id="em-age"
              type="number"
              inputMode="numeric"
              min="0"
              max="150"
              value={form.age}
              onChange={e => onChange({ age: e.target.value })}
              aria-invalid={!!errors.age}
              className={`w-full min-h-[52px] text-lg bg-white/10 border-2 ${errors.age ? 'border-red-400' : 'border-white/30'} rounded-2xl px-4 text-white placeholder:text-white/40 focus:outline-none focus:border-white/60`}
              placeholder="Years"
            />
            {errors.age && <p className="text-red-400 text-xs mt-1" role="alert">{errors.age}</p>}
          </div>
          <div>
            <label htmlFor="em-sex" className="block text-white font-semibold text-sm mb-1.5">Sex</label>
            <select
              id="em-sex"
              value={form.sex}
              onChange={e => onChange({ sex: e.target.value as FormState['sex'] })}
              className="w-full min-h-[52px] text-base bg-white/10 border-2 border-white/30 rounded-2xl px-4 text-white focus:outline-none focus:border-white/60 appearance-none"
            >
              <option value="" className="bg-[#0D2346]">Select…</option>
              <option value="male" className="bg-[#0D2346]">Male</option>
              <option value="female" className="bg-[#0D2346]">Female</option>
              <option value="other" className="bg-[#0D2346]">Other</option>
            </select>
          </div>
        </div>

        {/* Contact phone */}
        <div>
          <label htmlFor="em-phone" className="block text-white font-semibold text-sm mb-1.5">Contact phone</label>
          <input
            id="em-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={form.contactPhone}
            onChange={e => onChange({ contactPhone: e.target.value })}
            className="w-full min-h-[52px] text-lg bg-white/10 border-2 border-white/30 rounded-2xl px-4 text-white placeholder:text-white/40 focus:outline-none focus:border-white/60"
            placeholder="+91 ..."
          />
        </div>

        {/* Who is reporting */}
        <div>
          <span className="block text-white font-semibold text-sm mb-2">Who is reporting?</span>
          <div className="flex flex-wrap gap-2">
            {(['patient', 'family', 'bystander'] as const).map(r => (
              <button
                key={r}
                type="button"
                onClick={() => onChange({ reportedBy: r })}
                aria-pressed={form.reportedBy === r}
                className={[
                  'px-4 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all',
                  form.reportedBy === r
                    ? 'bg-white text-[#0D2346] border-white'
                    : 'border-white/25 text-white/60 hover:text-white hover:border-white/50',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
                ].join(' ')}
              >
                {r.charAt(0).toUpperCase() + r.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Symptom chips */}
        <div>
          <span className="block text-white font-semibold text-sm mb-2">Main problem (choose all that apply)</span>
          <div className="flex flex-wrap gap-2">
            {SYMPTOM_CHIPS.map(chip => (
              <button
                key={chip}
                type="button"
                onClick={() => toggleSymptom(chip)}
                aria-pressed={form.symptoms.includes(chip)}
                className={[
                  'px-3.5 py-2 rounded-full text-sm font-semibold border-2 transition-all',
                  form.symptoms.includes(chip)
                    ? 'bg-white text-[#0D2346] border-white'
                    : 'border-white/25 text-white/60 hover:text-white hover:border-white/50',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
                ].join(' ')}
              >
                {chip}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={form.customSymptom}
            onChange={e => onChange({ customSymptom: e.target.value })}
            placeholder="Other — describe in your words"
            className="mt-3 w-full min-h-[48px] text-base bg-white/10 border-2 border-white/30 rounded-2xl px-4 text-white placeholder:text-white/40 focus:outline-none focus:border-white/60"
          />
        </div>

        {/* Conscious */}
        <div>
          <span className="block text-white font-semibold text-sm mb-2">Is the patient conscious?</span>
          <div className="flex gap-3">
            <BoolButton label="Yes" value={form.conscious} target={true}  onPress={v => onChange({ conscious: v })} />
            <BoolButton label="No"  value={form.conscious} target={false} onPress={v => onChange({ conscious: v })} />
          </div>
        </div>

        {/* Breathing */}
        <div>
          <span className="block text-white font-semibold text-sm mb-2">Breathing normally?</span>
          <div className="flex gap-3">
            <BoolButton label="Yes" value={form.breathingNormally} target={true}  onPress={v => onChange({ breathingNormally: v })} />
            <BoolButton label="No"  value={form.breathingNormally} target={false} onPress={v => onChange({ breathingNormally: v })} />
          </div>
        </div>

        {/* Allergies */}
        <div>
          <label htmlFor="em-allergies" className="block text-white font-semibold text-sm mb-1.5">
            Known allergies <span className="text-white/40 font-normal">(optional)</span>
          </label>
          <input
            id="em-allergies"
            type="text"
            value={form.allergies}
            onChange={e => onChange({ allergies: e.target.value })}
            className="w-full min-h-[48px] text-base bg-white/10 border-2 border-white/30 rounded-2xl px-4 text-white placeholder:text-white/40 focus:outline-none focus:border-white/60"
            placeholder="e.g. penicillin, latex"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className={[
            'w-full min-h-[64px] text-xl font-black rounded-2xl transition-all mt-2',
            submitting
              ? 'bg-white/30 text-white/50 cursor-not-allowed'
              : 'bg-white text-[#0D2346] hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40',
          ].join(' ')}
          aria-busy={submitting}
        >
          {submitting ? (
            <span className="flex items-center justify-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin" aria-hidden="true" />
              Sending…
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <Ambulance className="w-6 h-6" aria-hidden="true" />
              Submit emergency request
            </span>
          )}
        </button>
      </form>
    </div>
  );
};

/* ─── STEP 4 — Confirmation ────────────────────────────────────────────────── */
const STATUS_STEPS: { key: CaseStatus; label: string; icon: React.ReactNode }[] = [
  { key: 'received',          label: 'Request received',         icon: <Clipboard className="w-5 h-5" /> },
  { key: 'reviewing',         label: 'Staff reviewing',          icon: <User className="w-5 h-5" /> },
  { key: 'ambulance_assigned',label: 'Ambulance assigned',       icon: <Ambulance className="w-5 h-5" /> },
  { key: 'on_the_way',        label: 'Ambulance on the way',     icon: <Navigation className="w-5 h-5" /> },
  { key: 'arrived',           label: 'Arrived at your location', icon: <CheckCircle2 className="w-5 h-5" /> },
];

const SEVERITY_LABEL: Record<Severity, { text: string; colour: string }> = {
  CRITICAL: { text: 'Critical',  colour: 'text-red-400'   },
  MODERATE: { text: 'Moderate',  colour: 'text-amber-400' },
  MILD:     { text: 'Mild',      colour: 'text-green-400' },
};

const Step4Confirm: React.FC<{
  result: SubmitResult;
  severity: Severity;
  offline: boolean;
}> = ({ result, severity, offline }) => {
  const [status, setStatus] = useState<CaseStatus>('received');
  const [eta, setEta] = useState<number | undefined>();
  const [copied, setCopied] = useState(false);
  const shareLink = buildShareLink(result.caseCode);

  /* Poll for status updates every 8 s */
  useEffect(() => {
    if (!result.ok && !result.savedOffline) return;
    const tick = async () => {
      try {
        const upd = await getCaseStatus(result.caseId);
        setStatus(upd.status);
        setEta(upd.estimatedArrivalMins);
      } catch {}
    };
    tick();
    const id = setInterval(tick, 8000);
    return () => clearInterval(id);
  }, [result.caseId, result.ok, result.savedOffline]);

  /* Retry online queue */
  useEffect(() => {
    if (offline) return;
    const id = setInterval(retryPendingCases, 15000);
    retryPendingCases();
    return () => clearInterval(id);
  }, [offline]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  const currentIdx = STATUS_STEPS.findIndex(s => s.key === status);
  const sevInfo = SEVERITY_LABEL[severity];

  return (
    <div className="max-w-lg mx-auto w-full space-y-6">
      {/* Case code */}
      <div className="bg-white/10 border-2 border-white/20 rounded-3xl p-6 text-center space-y-1">
        <p className="text-white/60 text-sm font-semibold uppercase tracking-widest">Your case code</p>
        <p className="text-5xl font-black font-mono text-white tracking-widest">{result.caseCode}</p>
        <p className="text-white/50 text-xs">Save this — you can use it to check status at /track/{result.caseCode}</p>
      </div>

      {/* Offline notice */}
      {offline && (
        <div className="bg-amber-900/50 border border-amber-400/40 rounded-2xl p-4 flex items-start gap-3">
          <WifiOff className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-amber-200 font-bold">Saved — will send when network returns</p>
            <p className="text-amber-200/80 text-sm mt-1">Please call directly in the meantime:</p>
            <a href={`tel:${HOTLINE}`} className="inline-flex items-center gap-2 mt-2 bg-danger text-white font-black text-lg px-4 py-2 rounded-xl">
              <PhoneCall className="w-5 h-5" /> {HOTLINE}
            </a>
          </div>
        </div>
      )}

      {/* Status timeline */}
      <div className="space-y-1" aria-label="Case status timeline" role="list">
        {STATUS_STEPS.map((s, i) => {
          const done    = i < currentIdx;
          const current = i === currentIdx;
          return (
            <div
              key={s.key}
              role="listitem"
              className={[
                'flex items-center gap-4 p-3.5 rounded-2xl transition-colors',
                current ? 'bg-white/15 border border-white/25' :
                done    ? 'opacity-80' : 'opacity-30',
              ].join(' ')}
              aria-current={current ? 'true' : undefined}
            >
              <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${done || current ? 'bg-white/20' : 'bg-white/5'}`}>
                {done ? <Check className="w-5 h-5 text-green-400" /> : s.icon}
              </div>
              <div className="flex-1">
                <p className={`font-bold text-base ${current ? 'text-white' : done ? 'text-green-300' : 'text-white/50'}`}>
                  {s.label}
                </p>
                {current && eta !== undefined && eta > 0 && (
                  <p className="text-white/60 text-sm flex items-center gap-1 mt-0.5">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    Estimated arrival: {eta} min{eta !== 1 ? 's' : ''}
                  </p>
                )}
                {current && s.key === 'received' && (
                  <p className="text-white/60 text-sm animate-pulse">Staff are reviewing your request…</p>
                )}
              </div>
              {current && <div className="w-2.5 h-2.5 rounded-full bg-white animate-pulse shrink-0" aria-hidden="true" />}
            </div>
          );
        })}
      </div>

      {/* Share with family */}
      <div className="bg-white/10 border border-white/20 rounded-2xl p-4 space-y-3">
        <p className="text-white font-semibold text-sm flex items-center gap-2">
          <Share2 className="w-4 h-4" aria-hidden="true" />
          Share status with family
        </p>
        <p className="font-mono text-white/70 text-sm break-all">{shareLink}</p>
        <button
          onClick={handleCopy}
          className="w-full min-h-[44px] border-2 border-white/30 text-white font-semibold rounded-xl hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
        >
          {copied ? '✓ Copied to clipboard' : 'Copy link'}
        </button>
      </div>

      {/* Clinical disclaimer */}
      <div className="bg-blue-900/30 border border-blue-400/30 rounded-2xl p-4">
        <p className="text-blue-200 text-sm leading-relaxed">
          You chose <span className={`font-bold ${sevInfo.colour}`}>{sevInfo.text}</span>.{' '}
          Hospital staff will confirm the level of care needed after reviewing your case.{' '}
          <span className="font-semibold">This is not a medical diagnosis.</span>
        </p>
      </div>

      {/* Phone numbers always visible */}
      <div className="flex flex-col gap-2">
        <a href={`tel:${HOTLINE}`} className="w-full min-h-[56px] bg-danger text-white font-black text-lg rounded-2xl flex items-center justify-center gap-3 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-danger/60">
          <PhoneCall className="w-6 h-6" aria-hidden="true" /> {HOTLINE}
        </a>
        <a href={`tel:${AMBULANCE}`} className="w-full min-h-[48px] bg-white/10 border-2 border-white/20 text-white font-bold text-lg rounded-2xl flex items-center justify-center gap-3 hover:bg-white/20 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40">
          <Ambulance className="w-5 h-5" aria-hidden="true" /> National Ambulance 108
        </a>
      </div>
    </div>
  );
};

/* ─── Root page component ──────────────────────────────────────────────────── */
const EmergencyPageInner: React.FC = () => {
  const [step, setStep] = useState<Step>(1);
  const [severity, setSeverity] = useState<Severity | null>(null);
  const [showCallBanner, setShowCallBanner] = useState(false);
  const [location, setLocation] = useState<GeolocationCapture | null>(null);
  const [form, setForm] = useState<FormState>({
    name: '', age: '', sex: '', contactPhone: '', reportedBy: '',
    symptoms: [], customSymptom: '', conscious: null, breathingNormally: null, allergies: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  const [offline, setOffline] = useState(!navigator.onLine);

  // Track online/offline
  useEffect(() => {
    const on  = () => { setOffline(false); retryPendingCases(); };
    const off = () => setOffline(true);
    window.addEventListener('online',  on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  // Scroll to top on step change
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [step]);

  const handleSelectSeverity = (s: Severity) => {
    setSeverity(s);
    if (s === 'CRITICAL') setShowCallBanner(true);
    setStep(2);
  };

  const handleLocationComplete = (loc: GeolocationCapture | null) => {
    setLocation(loc);
    setStep(3);
  };

  const handleFormChange = (patch: Partial<FormState>) => {
    setForm(prev => ({ ...prev, ...patch }));
  };

  const handleSubmit = async () => {
    if (!severity) return;
    setSubmitting(true);
    const caseData: EmergencyCase = {
      caseId: newCaseId(),
      severity,
      location: location ?? undefined,
      patient: {
        name: form.name,
        age: form.age === '' ? '' : Number(form.age),
        sex: form.sex,
        contactPhone: form.contactPhone,
        reportedBy: form.reportedBy,
      },
      symptoms: form.symptoms,
      customSymptom: form.customSymptom,
      conscious: form.conscious,
      breathingNormally: form.breathingNormally,
      allergies: form.allergies,
      submittedAt: new Date().toISOString(),
    };
    const result = await submitEmergencyCase(caseData);
    setSubmitResult(result);
    setSubmitting(false);
    setStep(4);
  };

  return (
    <div className="min-h-screen bg-[#0D2346] flex flex-col">
      {/* Phone banner for critical cases — sticky */}
      <PhoneBanner visible={showCallBanner && step !== 1} />

      {/* Top bar */}
      <header className="px-4 pt-4 pb-2 flex items-center justify-between gap-3 max-w-lg mx-auto w-full">
        {step > 1 && step < 4 ? (
          <button
            onClick={() => setStep((step - 1) as Step)}
            className="flex items-center gap-1.5 text-white/60 hover:text-white text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded"
            aria-label="Go back one step"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        ) : step === 1 ? (
          <Link to="/" className="flex items-center gap-1.5 text-white/60 hover:text-white text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded">
            <ArrowLeft className="w-4 h-4" /> Home
          </Link>
        ) : (
          <div /> /* step 4 — no back */
        )}

        <div className="flex items-center gap-2">
          <LanguageToggle compact />
          <ThemeToggle compact />
          <a
            href={`tel:${HOTLINE}`}
            className="inline-flex items-center gap-1.5 bg-danger text-white text-xs font-bold px-3 py-1.5 rounded-lg hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/60"
            aria-label={`Emergency call ${HOTLINE}`}
          >
            <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{HOTLINE}</span>
            <span className="sm:hidden">Call</span>
          </a>
        </div>
      </header>

      {/* Progress indicator (steps 1–3) */}
      {step < 4 && <ProgressBar step={step} />}

      {/* Dev notice */}
      {IS_DEV && !ENV_PHONE && (
        <div className="max-w-lg mx-auto w-full px-4 mb-2">
          <p className="bg-amber-900/50 border border-amber-500/40 rounded-lg px-3 py-2 text-amber-200 text-xs">
            ⚠ Dev: add VITE_EMERGENCY_PHONE to .env.local
          </p>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 px-4 pb-10 max-w-lg mx-auto w-full" id="main-content">
        {step === 1 && <Step1Severity onSelect={handleSelectSeverity} />}

        {step === 2 && severity && (
          <Step2Location
            onComplete={handleLocationComplete}
            onSkip={() => { setLocation(null); setStep(3); }}
            onBack={() => setStep(1)}
          />
        )}

        {step === 3 && (
          <Step3Register
            form={form}
            onChange={handleFormChange}
            onSubmit={handleSubmit}
            onBack={() => setStep(2)}
            submitting={submitting}
            offline={offline}
          />
        )}

        {step === 4 && submitResult && severity && (
          <Step4Confirm
            result={submitResult}
            severity={severity}
            offline={offline || !!submitResult.savedOffline}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="text-center text-white/70 text-xs py-3 border-t border-white/10 px-4">
        Decision support only. A clinician decides. · AIMS Emergency Portal
      </footer>
    </div>
  );
};

export const EmergencyPage: React.FC = () => <EmergencyPageInner />;
