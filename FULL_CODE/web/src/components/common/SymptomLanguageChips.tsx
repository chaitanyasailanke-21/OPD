/**
 * SymptomLanguageChips — V7 multilingual symptom chips.
 * 25 OPD symptoms with Telugu and Hindi translations.
 * Marked "needs native-speaker review" per spec.
 * Used in triage intake forms to help patients describe symptoms.
 */
import React, { useMemo, useState } from 'react';
import { Languages } from 'lucide-react';
import type { SupportedLanguage } from '../../types';
import conditionCatalog from '../../data/conditions_catalog.json';

export interface SymptomEntry {
  id: string;
  en: string;
  te: string;  // needs native-speaker review
  hi: string;  // needs native-speaker review
  aliases?: string[]; // Search aliases improve matching; they do not translate or diagnose.
}

export const SYMPTOM_LEXICON: SymptomEntry[] = [
  { id: 's01', en: 'Chest pain',           te: 'గుండె నొప్పి',           hi: 'सीने में दर्द' },
  { id: 's02', en: 'Difficulty breathing', te: 'శ్వాస తీసుకోవడం కష్టం',   hi: 'सांस लेने में कठिनाई' },
  { id: 's03', en: 'High fever',           te: 'ఎక్కువ జ్వరం',            hi: 'तेज बुखार' },
  { id: 's04', en: 'Severe headache',      te: 'తీవ్రమైన తలనొప్పి',       hi: 'तेज सिरदर्द' },
  { id: 's05', en: 'Vomiting',             te: 'వాంతులు',                 hi: 'उल्टी' },
  { id: 's06', en: 'Diarrhoea',            te: 'విరేచనాలు',               hi: 'दस्त' },
  { id: 's07', en: 'Dizziness',            te: 'తల తిరుగుట',             hi: 'चक्कर आना' },
  { id: 's08', en: 'Fainting',             te: 'స్పృహ తప్పడం',           hi: 'बेहोशी' },
  { id: 's09', en: 'Abdominal pain',       te: 'పొట్ట నొప్పి',            hi: 'पेट दर्द' },
  { id: 's10', en: 'Seizure / convulsion', te: 'మూర్ఛ / తిమ్మిర్లు',    hi: 'दौरा / ऐंठन' },
  { id: 's11', en: 'Trauma / injury',      te: 'గాయం',                    hi: 'चोट / आघात' },
  { id: 's12', en: 'Burns',                te: 'కాలిన గాయాలు',           hi: 'जलन' },
  { id: 's13', en: 'Fracture',             te: 'ఎముక విరుపు',            hi: 'हड्डी टूटना' },
  { id: 's14', en: 'Bleeding',             te: 'రక్తస్రావం',             hi: 'खून बहना' },
  { id: 's15', en: 'Rash / skin lesion',   te: 'దద్దుర్లు / చర్మ సమస్య', hi: 'दाने / त्वचा घाव' },
  { id: 's16', en: 'Eye pain',             te: 'కంటి నొప్పి',            hi: 'आंख में दर्द' },
  { id: 's17', en: 'Ear pain',             te: 'చెవి నొప్పి',            hi: 'कान में दर्द' },
  { id: 's18', en: 'Tooth / jaw pain',     te: 'పళ్ళ / దవడ నొప్పి',     hi: 'दांत / जबड़े का दर्द' },
  { id: 's19', en: 'Back pain',            te: 'వీపు నొప్పి',            hi: 'पीठ दर्द' },
  { id: 's20', en: 'Leg swelling',         te: 'కాలు వాపు',              hi: 'पैर में सूजन' },
  { id: 's21', en: 'Weakness / fatigue',   te: 'బలహీనత / అలసట',         hi: 'कमज़ोरी / थकान' },
  { id: 's22', en: 'Altered consciousness',te: 'స్పృహలో మార్పు',         hi: 'चेतना में बदलाव' },
  { id: 's23', en: 'Palpitations',         te: 'గుండె దడ',               hi: 'धड़कन' },
  { id: 's24', en: 'Urinary problems',     te: 'మూత్ర సమస్యలు',         hi: 'मूत्र संबंधी समस्याएं' },
  { id: 's25', en: 'Difficulty swallowing',te: 'మింగడం కష్టం',           hi: 'निगलने में कठिनाई' },
];

// Common patient phrasing is matched to curated English chips; the typed complaint remains the clinical record.
const SEARCH_ALIASES: Record<string, string[]> = {
  'chest pain': ['chhati noppi', 'seene mein dard', 'seene me dard', 'chhati mein dard', 'chest dard'],
  'difficulty breathing': ['saans nahi aa rahi', 'saans lene mein takleef', 'saans lene me takleef', 'sans phoolna', 'dam phoolna', 'shwas kashtam', 'सांस फूलना', 'सांस नहीं आ रही'],
  'high fever': ['bukhar', 'jwaram', 'jvaram', 'taapam', 'బుకారం', 'జ్వరం', 'बुखार', 'तेज बुखार'],
  'severe headache': ['sar dard', 'sir dard', 'talanoppi', 'తలనొప్పి', 'सिर दर्द', 'तेज सिरदर्द'],
  vomiting: ['ulti', 'vomit', 'వాంతులు', 'उल्टी'],
  'abdominal pain': ['pet dard', 'kadupu noppi', 'పొట్ట నొప్పి', 'पेट दर्द'],
  dizziness: ['chakkar', 'tala tirugudu', 'తల తిరుగుట', 'चक्कर आना'],
  fainting: ['behoshi', 'moorchha', 'మూర్ఛ', 'बेहोशी'],
  diarrhoea: ['dast', 'loose motions', 'virechanalu', 'విరేచనాలు', 'दस्त'],
  bleeding: ['khoon behna', 'raktham', 'raktasrav', 'रक्तस्राव', 'खून बहना'],
  'weakness / fatigue': ['kamzori', 'balahinata', 'బలహీనత', 'कमज़ोरी'],
  'urinary problems': ['peshab mein dikkat', 'mutra samasya', 'మూత్ర సమస్యలు', 'मूत्र संबंधी समस्या'],
};

const catalogSymptoms: SymptomEntry[] = [...new Map((conditionCatalog as { typicalSymptoms?: string[] }[])
  .flatMap(condition => condition.typicalSymptoms ?? [])
  .map(value => value.trim()).filter(Boolean)
  .map(en => [en.toLocaleLowerCase(), { id: `catalog-${en.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, en, te: '', hi: '', aliases: SEARCH_ALIASES[en.toLocaleLowerCase()] ?? [] }])).values()];
const allSymptoms = [...SYMPTOM_LEXICON.map(item => ({ ...item, aliases: SEARCH_ALIASES[item.en.toLocaleLowerCase()] ?? [] })), ...catalogSymptoms];

export function symptomTextForId(id: string): string | undefined {
  return allSymptoms.find(item => item.id === id)?.en;
}
// Note: Telugu and Hindi translations need native-speaker review before clinical use.

interface Props {
  selected?: string[];
  onToggle?: (id: string) => void;
  language?: SupportedLanguage;
  readOnly?: boolean;
}

export const SymptomLanguageChips: React.FC<Props> = ({
  selected = [],
  onToggle,
  language = 'en',
  readOnly = false,
}) => {
  const [query, setQuery] = useState('');
  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    const includes = (value: string) => value.toLocaleLowerCase().includes(term);
    return (term
      ? allSymptoms.filter(item => [item.en, item.te, item.hi, ...(item.aliases ?? [])].some(includes))
      : SYMPTOM_LEXICON.map(item => ({ ...item, aliases: SEARCH_ALIASES[item.en.toLocaleLowerCase()] ?? [] })).slice(0, 60));
  }, [query]);
  return (
    <div>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1">
        <Languages className="w-3.5 h-3.5" aria-hidden="true" />
        Select symptoms
        {language !== 'en' && <span className="ml-1 text-amber-600 dark:text-amber-400">(translations need native-speaker review)</span>}
      </p>
      <label className="mb-2 block">
        <span className="sr-only">Search symptoms</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search all symptoms…" className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100" />
      </label>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Symptom selection">
        {visible.map(s => {
          const label = language === 'te' && s.te ? s.te : language === 'hi' && s.hi ? s.hi : s.en;
          const isSelected = selected.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => !readOnly && onToggle?.(s.id)}
              aria-pressed={isSelected}
              disabled={readOnly}
              className="min-h-[36px] px-3 py-1 rounded-full text-sm border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] disabled:cursor-default"
              style={{
                background: isSelected ? '#14532D' : 'transparent',
                color: isSelected ? '#fff' : '#475569',
                borderColor: isSelected ? '#14532D' : '#CBD5E1',
              }}
            >
              {label}
              {language !== 'en' && <span className="sr-only"> ({s.en})</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
};
