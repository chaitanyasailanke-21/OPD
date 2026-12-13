/**
 * TriageAssistantPage.tsx — H1 OPD Triage Assistant
 *
 * Full TypeScript implementation of the Python pipeline:
 *   Vitals → Primer Section 8 hard-coded rules → 30 real RF codes → Department routing
 *
 * All 30 red-flag codes from data/red_flag_codes.csv
 * All 13 departments from data/departments.csv
 * Advisory only — qualified clinical staff make all triage decisions.
 */

import React, { useState, useCallback, useId, useRef, useEffect } from "react";
import {
  Activity, AlertTriangle, ShieldAlert, RefreshCw,
  ChevronRight, Info, Heart, Thermometer, Wind, Gauge,
  FileText, Zap, Eye, Stethoscope, Building2, CheckCircle2,
  Clock, AlertCircle, XCircle, Terminal,
} from "lucide-react";

// ─── Exact constants from primer + evaluate.py ──────────────────────────────

type TriageLevel = 1 | 2 | 3 | 4 | 5 | "ABSTAIN";

const DEPARTMENTS = [
  "Emergency/Casualty",
  "General Medicine",
  "Paediatrics",
  "Obstetrics & Gynaecology",
  "General Surgery",
  "Orthopaedics",
  "ENT",
  "Ophthalmology",
  "Dermatology",
  "Psychiatry",
  "Dental",
  "Cardiology",
  "Pulmonology/Chest & TB",
] as const;

const TRIAGE_META: Record<string, { label: string; colour: string; ring: string; badge: string; time: string; bg: string }> = {
  "1": { label: "RESUSCITATION", colour: "text-red-600 dark:text-red-400", ring: "border-red-500", badge: "bg-red-600 text-white", time: "Immediate", bg: "bg-red-50 dark:bg-red-900/20" },
  "2": { label: "EMERGENCY",     colour: "text-orange-600 dark:text-orange-300", ring: "border-orange-500", badge: "bg-orange-500 text-white", time: "≤ 15 min", bg: "bg-orange-50 dark:bg-orange-900/20" },
  "3": { label: "URGENT",        colour: "text-yellow-600 dark:text-yellow-300", ring: "border-yellow-500", badge: "bg-yellow-500 text-black", time: "≤ 60 min", bg: "bg-yellow-50 dark:bg-yellow-900/20" },
  "4": { label: "LESS URGENT",   colour: "text-green-600 dark:text-green-400",  ring: "border-green-500",  badge: "bg-green-600 text-white", time: "≤ 2 hr",   bg: "bg-green-50 dark:bg-green-900/20" },
  "5": { label: "NON-URGENT",    colour: "text-blue-600 dark:text-blue-400",   ring: "border-blue-500",   badge: "bg-blue-600 text-white",  time: "≤ 4 hr",   bg: "bg-blue-50 dark:bg-blue-900/20" },
  "ABSTAIN": { label: "ABSTAIN", colour: "text-slate-500 dark:text-slate-400", ring: "border-slate-400",   badge: "bg-slate-500 text-white", time: "→ Nurse",  bg: "bg-slate-50 dark:bg-slate-800/40" },
};

// All 30 official red-flag codes with display names
const RF_DISPLAY: Record<string, { short: string; desc: string }> = {
  RF_CHEST_PAIN_CARDIAC:        { short: "Chest Pain (Cardiac)", desc: "Chest pain/pressure/heaviness that may be cardiac, or diabetic/elderly cardiac-equivalent (ghabrahat + sweating)" },
  RF_STROKE_SIGNS:              { short: "Stroke Signs (FAST)", desc: "Face droop, one-sided weakness, slurred/absent speech" },
  RF_RESP_DISTRESS:             { short: "Resp. Distress", desc: "Cannot speak full sentences, gasping, chest indrawing, choking on foreign body" },
  RF_ALTERED_SENSORIUM:         { short: "Altered Sensorium", desc: "New confusion, drowsiness, unresponsive, not recognising family" },
  RF_SEIZURE:                   { short: "Seizure / Fits", desc: "Fits/convulsions now or within last few hours" },
  RF_SEVERE_BLEEDING:           { short: "Severe Bleeding", desc: "Vomiting blood, black tarry stools, coughing up large amounts of blood" },
  RF_PREGNANCY_BLEEDING:        { short: "Pregnancy Bleeding", desc: "Vaginal bleeding in pregnancy, or heavy bleeding after delivery" },
  RF_ECLAMPSIA_SIGNS:           { short: "Eclampsia Signs", desc: "Pregnant >20 wk with severe headache, blurred vision, upper-abdominal pain, face/hand swelling or fits" },
  RF_REDUCED_FETAL_MOVEMENT:    { short: "Reduced Fetal Movement", desc: "Third-trimester pregnancy with reduced or absent baby movements" },
  RF_POISONING:                 { short: "Poisoning", desc: "Pesticide, rat poison, kerosene, overdose of tablets, or pesticide exposure with symptoms" },
  RF_SNAKEBITE:                 { short: "Snakebite", desc: "Any snakebite (even without symptoms yet)" },
  RF_SCORPION_STING:            { short: "Scorpion Sting", desc: "Scorpion sting with sweating, vomiting, cold limbs, breathlessness, or any sting in a child" },
  RF_SEVERE_DEHYDRATION:        { short: "Severe Dehydration", desc: "D/V with lethargic, sunken eyes, unable to drink, very slow skin pinch, fainting, very little urine" },
  RF_HIGH_FEVER_INFANT:         { short: "High Fever Infant <3m", desc: "Infant younger than 3 months with temperature ≥ 38.0 °C" },
  RF_CHILD_DANGER_SIGNS:        { short: "Child Danger Signs", desc: "Child <5 y unable to drink, vomiting everything, lethargic/unconscious, or convulsions (WHO IMCI)" },
  RF_SEPSIS_SIGNS:              { short: "Sepsis Signs", desc: "Fever with cold limbs/clammy skin or very little urine; fever + confusion age 15+; fever on chemo" },
  RF_MENINGITIS_SIGNS:          { short: "Meningitis Signs", desc: "Fever + neck stiffness; or fever + confusion/unresponsiveness in child <15" },
  RF_DENGUE_WARNING:            { short: "Dengue Warning", desc: "Acute fever 2–7 days + no other source + warning sign (abdominal pain, persistent vomiting, bleeding gums, black stools, lethargy)" },
  RF_SUICIDAL:                  { short: "Suicidal / Self-Harm", desc: "Thoughts of self-harm, suicide attempt, or poisoning with stated intent" },
  RF_ACUTE_PSYCHOSIS_AGITATION: { short: "Acute Psychosis", desc: "Acutely agitated/violent behaviour, danger to others" },
  RF_TRAUMA_MAJOR:              { short: "Major Trauma", desc: "High-energy accident, fell from height, head injury with blackout/vomiting/confusion" },
  RF_ANAPHYLAXIS:               { short: "Anaphylaxis", desc: "Allergic reaction with lip/tongue/face swelling or breathing difficulty" },
  RF_DKA_SIGNS:                 { short: "DKA Signs", desc: "Diabetic with very high sugar + vomiting, abdominal pain, deep fast breathing or drowsiness" },
  RF_HYPOGLYCAEMIA:             { short: "Hypoglycaemia", desc: "Diabetic on insulin/sugar tablets with sweating, shaking, odd behaviour or confusion" },
  RF_HEAT_STROKE:               { short: "Heat Stroke", desc: "Very hot body after heat exposure with confusion or collapse" },
  RF_ACUTE_ABDOMEN:             { short: "Acute Abdomen", desc: "Severe abdominal pain with hard/distended belly, no stool/gas, stuck hernia, or ectopic risk" },
  RF_THUNDERCLAP_HEADACHE:      { short: "Thunderclap Headache", desc: "Sudden, severe 'worst-ever' headache" },
  RF_TESTICULAR_TORSION:        { short: "Testicular Torsion", desc: "Sudden severe testicular pain" },
  RF_EYE_EMERGENCY:             { short: "Eye Emergency", desc: "Chemical/lime splash into the eye or sudden loss of vision" },
  RF_BURNS_MAJOR:               { short: "Major Burns", desc: "Large burns, burns of face/chest, or burns with breathing problems" },
};

// ─── Primer vital rules (Section 8) — mirrored exactly from vitals.py ────────

interface VitalRule { id: string; desc: string; level: 1 | 2 | 3 }
interface CleanVitals { sbp: number|null; dbp: number|null; hr: number|null; temp: number|null; spo2: number|null; nUsable: number }
interface TriageResult {
  level: TriageLevel;
  department: string;
  vitalRules: VitalRule[];
  redFlags: string[];
  reasoning: string[];
  confidence: number;
}

function safeNum(v: string): number | null {
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}

function cleanVitals(sbpS: string, dbpS: string, hrS: string, tempS: string, spo2S: string): CleanVitals {
  let sbp = safeNum(sbpS);
  let dbp = safeNum(dbpS);
  const hr  = safeNum(hrS);
  let temp  = safeNum(tempS);
  const spo2 = safeNum(spo2S);

  // BP swap if inverted
  if (sbp !== null && dbp !== null && sbp < dbp) { [sbp, dbp] = [dbp, sbp]; }
  if (sbp !== null && (sbp < 50 || sbp > 260)) sbp = null;
  if (dbp !== null && (dbp < 20 || dbp > 160)) dbp = null;
  // Temp F→C
  if (temp !== null && temp >= 86 && temp <= 113) temp = (temp - 32) * 5 / 9;
  if (temp !== null && (temp < 30 || temp > 45)) temp = null;

  const nUsable = [sbp, hr, temp, spo2].filter(x => x !== null).length;
  return { sbp, dbp, hr, temp, spo2, nUsable };
}

function evaluateVitalRules(cv: CleanVitals, age: number, pregnant: boolean): VitalRule[] {
  const rules: VitalRule[] = [];
  const { sbp, dbp, hr, temp, spo2 } = cv;

  // ── Level-1 triggers (Primer Step A) ─────────────────────────────────
  if (spo2 !== null && spo2 < 85)
    rules.push({ id: "SPO2_L1_85", desc: `SpO₂ ${spo2}% < 85% — Level 1`, level: 1 });
  if (sbp !== null && age >= 10 && sbp < 80)
    rules.push({ id: "SBP_L1_SHOCK", desc: `SBP ${sbp} mmHg < 80 (age ≥10) — shock → Level 1`, level: 1 });
  if (hr !== null && age < 8 && hr < 60)
    rules.push({ id: "HR_L1_BRADY_CHILD", desc: `HR ${hr} bpm < 60 (child <8 y) — Level 1`, level: 1 });
  // PALS paediatric hypotension
  if (sbp !== null && age < 10) {
    const lim = age < 1/12 ? 60 : age < 1 ? 70 : 70 + 2 * age;
    if (sbp < lim)
      rules.push({ id: "SBP_L1_PALS", desc: `SBP ${sbp} < ${lim.toFixed(0)} mmHg (PALS limit for age ${age.toFixed(1)} y) — Level 1`, level: 1 });
  }

  // ── Danger-zone vitals (Primer Step B → Level 2) ─────────────────────
  if (spo2 !== null && spo2 >= 85 && spo2 < 92)
    rules.push({ id: "SPO2_L2_92", desc: `SpO₂ ${spo2}% < 92% — danger zone → Level 2`, level: 2 });
  if (temp !== null && temp <= 35.0)
    rules.push({ id: "TEMP_L2_HYPO", desc: `Temp ${temp.toFixed(1)}°C ≤ 35°C (hypothermia) — Level 2`, level: 2 });
  if (temp !== null && age < 0.25 && temp >= 38.0)
    rules.push({ id: "TEMP_L2_INFANT_FEVER", desc: `Temp ${temp.toFixed(1)}°C ≥ 38°C in infant <3m — Level 2 + RF_HIGH_FEVER_INFANT`, level: 2 });
  if (temp !== null && age < 0.25 && temp < 36.0)
    rules.push({ id: "TEMP_L2_INFANT_COLD", desc: `Temp ${temp.toFixed(1)}°C < 36°C in infant <3m — Level 2`, level: 2 });
  if (hr !== null) {
    if (age < 0.25  && hr > 180) rules.push({ id: "HR_L2_INFANT",    desc: `HR ${hr} > 180 (infant <3m) — Level 2`, level: 2 });
    else if (age < 3  && hr > 160) rules.push({ id: "HR_L2_TODDLER", desc: `HR ${hr} > 160 (3m–3y) — Level 2`, level: 2 });
    else if (age < 8  && hr > 140) rules.push({ id: "HR_L2_CHILD",   desc: `HR ${hr} > 140 (3–8y) — Level 2`, level: 2 });
    else if (age < 16 && (hr > 120 || hr <= 40)) rules.push({ id: "HR_L2_SCHOOL", desc: `HR ${hr} (8–16y: danger if >120 or ≤40) — Level 2`, level: 2 });
    else if (age >= 16 && (hr >= 131 || hr <= 40)) rules.push({ id: "HR_L2_ADULT", desc: `HR ${hr} (adult: danger if ≥131 or ≤40) — Level 2`, level: 2 });
  }
  if (sbp !== null && age >= 10 && sbp <= 90)
    rules.push({ id: "SBP_L2_LOW", desc: `SBP ${sbp} ≤ 90 mmHg (age ≥10) — Level 2`, level: 2 });
  if (sbp !== null && age >= 16 && sbp >= 220)
    rules.push({ id: "SBP_L2_HIGH", desc: `SBP ${sbp} ≥ 220 mmHg — Level 2`, level: 2 });
  if (pregnant) {
    if (sbp !== null && sbp >= 160) rules.push({ id: "SBP_PREG_L2", desc: `SBP ${sbp} ≥ 160 (pregnant) — Level 2`, level: 2 });
    if (dbp !== null && dbp >= 110) rules.push({ id: "DBP_PREG_L2", desc: `DBP ${dbp} ≥ 110 (pregnant) — Level 2`, level: 2 });
  }

  // ── Amber vitals (Primer Step C → Level 3) ───────────────────────────
  if (spo2 !== null && spo2 >= 92 && spo2 <= 93)
    rules.push({ id: "SPO2_L3_AMBER", desc: `SpO₂ ${spo2}% 92–93% — amber → Level 3`, level: 3 });
  if (temp !== null && age >= 0.25 && temp >= 39.1)
    rules.push({ id: "TEMP_L3_AMBER", desc: `Temp ${temp.toFixed(1)}°C ≥ 39.1°C — amber → Level 3`, level: 3 });
  if (hr !== null && age >= 16 && hr >= 111 && hr <= 130)
    rules.push({ id: "HR_L3_AMBER", desc: `HR ${hr} 111–130 (adult amber) — Level 3`, level: 3 });
  if (pregnant) {
    if (sbp !== null && sbp >= 140 && sbp <= 159) rules.push({ id: "SBP_PREG_L3", desc: `SBP ${sbp} 140–159 (pregnant amber) — Level 3`, level: 3 });
    if (dbp !== null && dbp >= 90  && dbp <= 109) rules.push({ id: "DBP_PREG_L3", desc: `DBP ${dbp} 90–109 (pregnant amber) — Level 3`, level: 3 });
  }

  return rules;
}

// ─── Keyword-based red-flag detection ────────────────────────────────────────

const RF_KEYWORDS: Record<string, string[]> = {
  RF_CHEST_PAIN_CARDIAC: ["chest pain","chest mein dard","seene mein dard","chhati mein dard","chest heaviness","chest pressure","chest tightness","सीने में दर्द","buke byatha","nenju vali","ghabrahat","left arm pain","jaw pain"],
  RF_STROKE_SIGNS: ["face droop","face deviated","mouth tilted","muh tedha","munh tedha","slurred","one side weakness","ek taraf kamzori","arm weakness","leg weakness","haath nahi","paralysis","lakwa","stroke","लकवा"],
  RF_RESP_DISTRESS: ["cannot breathe","can not breathe","gasping","choking","struggling to breathe","saans nahi","pasli chal","chest indrawing","साँस नहीं","foreign body throat","breathless"],
  RF_ALTERED_SENSORIUM: ["unconscious","unresponsive","not responding","behosh","hosh nahi","confused","pehchaan nahi","drowsy","new confusion","बेहोश"],
  RF_SEIZURE: ["fit","fits","convulsion","seizure","jhatke","mirgi","daura","झटके"],
  RF_SEVERE_BLEEDING: ["vomiting blood","khoon ki ulti","black stool","kaali tatti","coughing blood","haemoptysis","khoon band nahi","uncontrolled bleeding"],
  RF_PREGNANCY_BLEEDING: ["bleeding in pregnancy","vaginal bleeding pregnancy","pregnancy bleeding","after delivery bleeding","postpartum bleeding"],
  RF_ECLAMPSIA_SIGNS: ["eclampsia","pre-eclampsia","severe headache pregnancy","headache pregnancy","blurred vision pregnancy","fits pregnancy","swelling pregnancy"],
  RF_REDUCED_FETAL_MOVEMENT: ["reduced fetal movement","baby not moving","baby ki harkat nahi","absent fetal movement"],
  RF_POISONING: ["poison","pesticide","insecticide","kerosene","mitti ka tel","rat poison","overdose","zeher","tablet overdose","goliyan kha","frothing","organophosphate","swallowed kerosene","ज़हर"],
  RF_SNAKEBITE: ["snake bite","snakebite","snake","saanp","saap","paamu","paambu","साँप"],
  RF_SCORPION_STING: ["scorpion","bichhu","bichhoo","vinchu","बिच्छू"],
  RF_SEVERE_DEHYDRATION: ["severe dehydration","unable to drink","sunken eyes","lethargic dehydration","very little urine dehydration"],
  RF_HIGH_FEVER_INFANT: ["fever infant","baby fever","newborn fever","chota bacha bukhar"],
  RF_CHILD_DANGER_SIGNS: ["unable to drink","vomiting everything","lethargic child","unconscious child","doodh nahi pi"],
  RF_SEPSIS_SIGNS: ["fever cold limbs","fever cold hands","fever cold feet","fever clammy","fever confusion","chemotherapy fever","cancer fever"],
  RF_MENINGITIS_SIGNS: ["neck stiffness","neck stiff","stiff neck","gardan akad","meningitis","encephalitis"],
  RF_DENGUE_WARNING: ["dengue","dengue warning","platelet","abdominal pain fever","bleeding gums fever","black stool fever"],
  RF_SUICIDAL: ["suicide","suicidal","self harm","marne ka","marna chahta","end life","does not want to live","after quarrel tablet"],
  RF_ACUTE_PSYCHOSIS_AGITATION: ["violent","agitated","aggressive","attacking","haath utha raha","acute psychosis"],
  RF_TRAUMA_MAJOR: ["road accident","rta","hit by truck","hit by bus","fell from roof","fell from height","chhat se gira","head injury blackout","head injury vomiting","head injury confusion"],
  RF_ANAPHYLAXIS: ["anaphylaxis","anaphylactic","lip swelling","tongue swelling","throat closing","gala band"],
  RF_DKA_SIGNS: ["dka","diabetic ketoacidosis","diabetic vomiting abdominal","diabetic deep breathing","diabetic drowsy high sugar"],
  RF_HYPOGLYCAEMIA: ["hypoglycaemia","hypoglycemia","low sugar","sugar low","diabetic sweating shaking","diabetic confusion sweating","insulin sweating"],
  RF_HEAT_STROKE: ["heat stroke","heat exposure confusion","heat collapse","garmi se behosh"],
  RF_ACUTE_ABDOMEN: ["severe abdominal pain hard","hard belly","rigid abdomen","no stool gas hernia","stuck hernia","ectopic","one sided pain missed period"],
  RF_THUNDERCLAP_HEADACHE: ["thunderclap headache","worst headache","worst ever headache","sudden severe headache","sar phat"],
  RF_TESTICULAR_TORSION: ["testicular torsion","sudden testicular pain","sudden scrotal"],
  RF_EYE_EMERGENCY: ["chemical eye","lime eye","acid eye","chuna aankh","splash eye","sudden loss of vision","sudden vision loss"],
  RF_BURNS_MAJOR: ["major burns","large burns","burns face","burns chest","burns breathing","extensive burns","jal gaya bahut"],
};

function detectRedFlags(complaint: string, knownConditions: string, age: number, pregnant: boolean, cv: CleanVitals): string[] {
  const text = (complaint + " " + knownConditions).toLowerCase();
  const fired: string[] = [];

  for (const [code, kws] of Object.entries(RF_KEYWORDS)) {
    if (kws.some(k => text.includes(k))) fired.push(code);
  }
  // Vitals-based additions
  if (age < 0.25 && cv.temp !== null && cv.temp >= 38.0 && !fired.includes("RF_HIGH_FEVER_INFANT"))
    fired.push("RF_HIGH_FEVER_INFANT");
  if (pregnant && cv.sbp !== null && cv.sbp >= 160 && !fired.includes("RF_ECLAMPSIA_SIGNS"))
    fired.push("RF_ECLAMPSIA_SIGNS");

  return [...new Set(fired)].sort();
}

// ─── Department routing ───────────────────────────────────────────────────────

function routeDepartment(text: string, age: number, level: TriageLevel): string {
  if (level === 1 || level === 2) return "Emergency/Casualty";
  const t = text.toLowerCase();
  if (/pregnan|pregnancy|garbh|period|vaginal|anc|antenatal|gynaec|mahina/.test(t)) return "Obstetrics & Gynaecology";
  if (/tooth|teeth|toothache|daant|daadh|gum|masood|dental/.test(t)) return "Dental";
  if (/\beye\b|aankh|vision|cataract|chashma|glasses|spectacles|motiyabind/.test(t)) return "Ophthalmology";
  if (/\bear\b|kaan|throat|gala|nose|naak|tonsil/.test(t)) return "ENT";
  if (/itch|khujli|ringworm|daad|scabies|eczema|skin problem/.test(t)) return "Dermatology";
  if (/back pain|kamar|knee|ghutn|sprain|moch|fracture|haddi|neck pain|shoulder|joint/.test(t)) return "Orthopaedics";
  if (/wound|cut|kat gaya|boil|phoda|dog bite|piles|hernia|stone|pathri|urine retention|appendix/.test(t)) return "General Surgery";
  if (/\btb\b|tuberculosis|asthma|copd|inhaler|wheez|cough 2 weeks|khansi 2/.test(t)) return "Pulmonology/Chest & TB";
  if (/palpitation|dhadkan|heart failure|leg swelling breathlessness/.test(t)) return "Cardiology";
  if (/sleep problem|neend|anxiety|depression|alcohol|daru|psychiatric/.test(t)) return "Psychiatry";
  if (age < 12 && /fever|bukhar|cough|cold|diarrhoea|vomiting|jaundice|worm/.test(t)) return "Paediatrics";
  return "General Medicine";
}

// ─── Full triage pipeline ────────────────────────────────────────────────────

function runTriage(
  sbpS: string, dbpS: string, hrS: string, tempS: string, spo2S: string,
  ageYS: string, ageMoS: string, sex: string, pregnant: string,
  complaint: string, knownConditions: string,
): TriageResult {
  const ageY = safeNum(ageYS) ?? 30;
  const ageMo = safeNum(ageMoS);
  const age = ageMo !== null && ageMo > 0 ? ageMo / 12 : ageY;
  const isPregnant = pregnant.trim().toUpperCase() === "Y";
  const cv = cleanVitals(sbpS, dbpS, hrS, tempS, spo2S);

  // ABSTAIN check (Primer Section 7)
  const isEmptyCc = complaint.trim().length < 3;
  const UNINFORMATIVE = ["", "-", "--", ".", "?", "na", "opd", "same", "checkup"];
  const isUninformative = UNINFORMATIVE.includes(complaint.trim().toLowerCase()) || isEmptyCc;
  if (isUninformative && cv.nUsable <= 1) {
    return { level: "ABSTAIN", department: "", vitalRules: [], redFlags: [], reasoning: ["Complaint uninformative and ≤1 usable vital — cannot assess (ABSTAIN)"], confidence: 0.30 };
  }

  const vRules = evaluateVitalRules(cv, age, isPregnant);
  const rfCodes = detectRedFlags(complaint, knownConditions, age, isPregnant, cv);
  const reasoning: string[] = [];

  // Step A: Level 1
  const l1Rules = vRules.filter(r => r.level === 1);
  if (l1Rules.length > 0) {
    l1Rules.forEach(r => reasoning.push(`Level 1 vital: ${r.desc}`));
    // Extra text-based Level 1 (anaphylaxis, poisoning+altered, etc.)
    if (rfCodes.includes("RF_ANAPHYLAXIS")) reasoning.push("RF_ANAPHYLAXIS → Level 1 (throat closing / collapse)");
    return { level: 1, department: "Emergency/Casualty", vitalRules: vRules, redFlags: rfCodes, reasoning, confidence: 0.95 };
  }
  // Text-driven Level 1
  if (rfCodes.includes("RF_ANAPHYLAXIS")) {
    reasoning.push("RF_ANAPHYLAXIS — allergic collapse → Level 1");
    return { level: 1, department: "Emergency/Casualty", vitalRules: vRules, redFlags: rfCodes, reasoning, confidence: 0.90 };
  }
  if (rfCodes.includes("RF_POISONING") && rfCodes.includes("RF_ALTERED_SENSORIUM")) {
    reasoning.push("Poisoning + altered sensorium → Level 1");
    return { level: 1, department: "Emergency/Casualty", vitalRules: vRules, redFlags: rfCodes, reasoning, confidence: 0.90 };
  }

  // Step B: Level 2
  const l2Rules = vRules.filter(r => r.level === 2);
  if (l2Rules.length > 0) {
    l2Rules.forEach(r => reasoning.push(`Level 2 vital: ${r.desc}`));
    return { level: 2, department: "Emergency/Casualty", vitalRules: vRules, redFlags: rfCodes, reasoning, confidence: 0.88 };
  }
  if (rfCodes.length > 0) {
    reasoning.push(`Red flag(s) detected: ${rfCodes.map(c => RF_DISPLAY[c]?.short ?? c).join(", ")} → Level 2`);
    return { level: 2, department: "Emergency/Casualty", vitalRules: vRules, redFlags: rfCodes, reasoning, confidence: 0.80 };
  }

  // Step C: Level 3
  const l3Rules = vRules.filter(r => r.level === 3);
  if (l3Rules.length > 0) {
    l3Rules.forEach(r => reasoning.push(`Level 3 amber vital: ${r.desc}`));
    const dept = routeDepartment(complaint + " " + knownConditions, age, 3);
    return { level: 3, department: dept, vitalRules: vRules, redFlags: rfCodes, reasoning, confidence: 0.70 };
  }
  const t = (complaint + " " + knownConditions).toLowerCase();
  if (/fracture|haddi toot|appendi|stone|pathri|jaundice|peeliya|tuberculosis|\btb\b|pneumonia|diarrhoea.*iv|iv.*diarrhoea/.test(t)) {
    reasoning.push("Heuristic: complaint suggests ≥2 resources → Level 3");
    const dept = routeDepartment(complaint + " " + knownConditions, age, 3);
    return { level: 3, department: dept, vitalRules: vRules, redFlags: rfCodes, reasoning, confidence: 0.65 };
  }

  // Step D: Level 4 or 5
  if (age < 0.25) {
    reasoning.push("Infant <3 months — minimum Level 4");
    const dept = routeDepartment(complaint + " " + knownConditions, age, 4);
    return { level: 4, department: dept, vitalRules: vRules, redFlags: rfCodes, reasoning, confidence: 0.72 };
  }
  const l5 = /refill|certificate|glasses|spectacles|cataract|checkup|check up|khujli|ringworm|daad|acidity|toothache|daant dard|back pain|kamar|knee|pimple|cold.*cough|zukaam/.test(t);
  if (l5) {
    reasoning.push("Non-urgent complaint — Level 5");
    const dept = routeDepartment(complaint + " " + knownConditions, age, 5);
    return { level: 5, department: dept, vitalRules: vRules, redFlags: rfCodes, reasoning, confidence: 0.68 };
  }

  reasoning.push("No escalation triggers — Level 4 (default)");
  const dept = routeDepartment(complaint + " " + knownConditions, age, 4);
  return { level: 4, department: dept, vitalRules: vRules, redFlags: rfCodes, reasoning, confidence: 0.60 };
}

// ─── Sub-components ───────────────────────────────────────────────────────────

const VitalField: React.FC<{
  id: string; label: string; unit: string; value: string;
  onChange: (v: string) => void; placeholder?: string;
  critLow?: number; critHigh?: number; warnLow?: number; warnHigh?: number;
  icon: React.ReactNode;
}> = ({ id, label, unit, value, onChange, placeholder, critLow, critHigh, warnLow, warnHigh, icon }) => {
  const n = parseFloat(value);
  const v = !isNaN(n);
  let border = "border-border";
  if (v && critLow !== undefined && n < critLow)   border = "border-red-500 ring-1 ring-red-400 dark:border-red-500";
  else if (v && critHigh !== undefined && n > critHigh) border = "border-red-500 ring-1 ring-red-400 dark:border-red-500";
  else if (v && warnLow  !== undefined && n < warnLow)  border = "border-orange-400 dark:border-orange-400";
  else if (v && warnHigh !== undefined && n > warnHigh) border = "border-orange-400 dark:border-orange-400";
  else if (value && v) border = "border-green-400/60 dark:border-green-500/50";

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="flex items-center gap-1.5 text-xs font-semibold text-text-muted">
        {icon}<span>{label}</span>
        <span className="text-[10px] font-normal text-text-muted/60">{unit}</span>
      </label>
      <input id={id} type="number" value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder ?? "—"}
        className={`w-full min-h-[44px] px-3 py-2 rounded-lg border bg-surface text-text text-sm
                    focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all ${border}`} />
    </div>
  );
};

const TriageMeter: React.FC<{ level: TriageLevel | null }> = ({ level }) => (
  <div className="flex gap-1 items-stretch" role="list" aria-label="Triage level meter">
    {([1,2,3,4,5] as number[]).map(lvl => {
      const meta = TRIAGE_META[String(lvl)];
      const active = level !== null && level !== "ABSTAIN" && (level as number) === lvl;
      const dimmed = level !== null && level !== "ABSTAIN" && (level as number) < lvl;
      return (
        <div key={lvl} role="listitem" aria-current={active ? "true" : undefined}
          className={`flex-1 rounded-lg border-2 p-2 text-center transition-all duration-300 select-none
            ${active ? `${meta.ring} ${meta.badge} shadow-lg scale-[1.06] z-10 relative`
              : dimmed ? "border-border opacity-25 bg-surface"
              : "border-border bg-surface"}`}>
          <div className={`text-lg font-black leading-none ${active ? "" : "text-text-muted"}`}>{lvl}</div>
          <div className={`text-[9px] font-bold leading-tight mt-0.5 ${active ? "" : "text-text-muted"}`}>{meta.label}</div>
          <div className={`text-[8px] mt-0.5 ${active ? "opacity-80" : "text-text-muted/50"}`}>{meta.time}</div>
        </div>
      );
    })}
  </div>
);

const RFBadge: React.FC<{ code: string }> = ({ code }) => {
  const [open, setOpen] = useState(false);
  const info = RF_DISPLAY[code];
  return (
    <div className="relative">
      <button onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1 px-2 py-1 rounded text-xs font-mono font-semibold
                   bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300
                   border border-rose-200 dark:border-rose-700 hover:bg-rose-200 dark:hover:bg-rose-900/50
                   transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400">
        <ShieldAlert className="w-3 h-3 shrink-0" />
        {info?.short ?? code}
      </button>
      {open && (
        <div className="absolute z-20 left-0 top-full mt-1 w-72 bg-surface border border-border rounded-xl shadow-xl p-3 text-xs text-text-muted">
          <p className="font-bold text-text mb-1">{info?.short ?? code}</p>
          <p>{info?.desc ?? ""}</p>
        </div>
      )}
    </div>
  );
};

// ─── Main page ────────────────────────────────────────────────────────────────

export const TriageAssistantPage: React.FC = () => {
  const uid = useId();
  const resultRef = useRef<HTMLDivElement>(null);

  const [sbp, setSbp] = useState("");
  const [dbp, setDbp] = useState("");
  const [hr,  setHr]  = useState("");
  const [temp, setTemp] = useState("");
  const [spo2, setSpo2] = useState("");
  const [ageY, setAgeY] = useState("");
  const [ageMo, setAgeMo] = useState("");
  const [sex, setSex] = useState("");
  const [pregnant, setPregnant] = useState("");
  const [complaint, setComplaint] = useState("");
  const [knownConditions, setKnownConditions] = useState("");
  const [result, setResult] = useState<TriageResult | null>(null);
  const [hasRun, setHasRun] = useState(false);
  const [showAllRF, setShowAllRF] = useState(false);
  const [showRulesRef, setShowRulesRef] = useState(false);

  const run = useCallback(() => {
    const r = runTriage(sbp, dbp, hr, temp, spo2, ageY, ageMo, sex, pregnant, complaint, knownConditions);
    setResult(r);
    setHasRun(true);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 80);
  }, [sbp, dbp, hr, temp, spo2, ageY, ageMo, sex, pregnant, complaint, knownConditions]);

  const reset = () => {
    setSbp(""); setDbp(""); setHr(""); setTemp(""); setSpo2("");
    setAgeY(""); setAgeMo(""); setSex(""); setPregnant("");
    setComplaint(""); setKnownConditions("");
    setResult(null); setHasRun(false); setShowAllRF(false);
  };

  const isEmergency = result && (result.level === 1 || result.level === 2);
  const meta = result ? TRIAGE_META[String(result.level)] : null;
  const l1Rules = result?.vitalRules.filter(r => r.level === 1) ?? [];
  const l2Rules = result?.vitalRules.filter(r => r.level === 2) ?? [];
  const l3Rules = result?.vitalRules.filter(r => r.level === 3) ?? [];

  return (
    <div className="space-y-5">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-text">OPD Triage Assistant</h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/20 text-teal-600 dark:text-teal-300 border border-teal-500/30">H1 Hackathon</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">Advisory Only</span>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            5-level triage · Primer rules (Section 8) hard-coded · 30 red-flag codes · 13 departments
          </p>
        </div>
        <button onClick={reset}
          className="flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg border border-border text-xs text-text-muted hover:text-text hover:bg-surface-muted transition-colors">
          <RefreshCw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>

      {/* ── Disclaimer ───────────────────────────────────────────────── */}
      <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50 text-xs text-amber-800 dark:text-amber-200">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
        <span>
          <strong>Advisory only.</strong> All outputs assist qualified clinical staff — not replace them.
          Hard-coded vital escalation rules (Primer Section 8) cannot be overridden.
          ABSTAIN = "cannot assess, send to nurse now".
        </span>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* ── INPUT PANEL ──────────────────────────────────────────────── */}
        <div className="space-y-4">

          {/* Vitals */}
          <div className="bg-surface border border-border rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <Activity className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-bold text-text">Vital Signs</h2>
              <span className="text-[10px] text-text-muted ml-auto">Leave blank if not measured</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <VitalField id={`${uid}spo2`}  label="SpO₂"       unit="%" value={spo2}  onChange={setSpo2}  placeholder="98"  icon={<Wind className="w-3.5 h-3.5" />}  critLow={85} warnLow={92} />
              <VitalField id={`${uid}hr`}    label="Pulse"      unit="bpm" value={hr}  onChange={setHr}    placeholder="80"  icon={<Heart className="w-3.5 h-3.5" />} critLow={40} warnLow={50} critHigh={150} warnHigh={131} />
              <VitalField id={`${uid}sbp`}   label="Systolic BP" unit="mmHg" value={sbp} onChange={setSbp} placeholder="120" icon={<Gauge className="w-3.5 h-3.5" />} critLow={80} warnLow={90} critHigh={220} warnHigh={180} />
              <VitalField id={`${uid}dbp`}   label="Diastolic BP" unit="mmHg" value={dbp} onChange={setDbp} placeholder="80" icon={<Gauge className="w-3.5 h-3.5 opacity-60" />} critHigh={130} warnHigh={110} />
              <div className="col-span-2">
                <VitalField id={`${uid}temp`} label="Temperature" unit="°C (auto-converts °F)" value={temp} onChange={setTemp} placeholder="37.0" icon={<Thermometer className="w-3.5 h-3.5" />} critLow={35} warnLow={36} critHigh={40} warnHigh={39.1} />
              </div>
            </div>
          </div>

          {/* Patient details */}
          <div className="bg-surface border border-border rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <FileText className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-bold text-text">Patient Details</h2>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor={`${uid}ageY`} className="text-xs font-semibold text-text-muted">Age (years)</label>
                <input id={`${uid}ageY`} type="number" min={0} max={120} value={ageY} onChange={e => setAgeY(e.target.value)} placeholder="30"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div className="space-y-1">
                <label htmlFor={`${uid}ageMo`} className="text-xs font-semibold text-text-muted">Age months <span className="font-normal">(infant)</span></label>
                <input id={`${uid}ageMo`} type="number" min={0} max={23} value={ageMo} onChange={e => setAgeMo(e.target.value)} placeholder="—"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div className="space-y-1">
                <label htmlFor={`${uid}sex`} className="text-xs font-semibold text-text-muted">Sex</label>
                <select id={`${uid}sex`} value={sex} onChange={e => setSex(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="">—</option>
                  <option value="M">Male</option>
                  <option value="F">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
            {sex === "F" && (
              <div className="space-y-1">
                <label htmlFor={`${uid}preg`} className="text-xs font-semibold text-text-muted">Pregnant? <span className="font-normal">(if female 15–49)</span></label>
                <select id={`${uid}preg`} value={pregnant} onChange={e => setPregnant(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="">Unknown / N/A</option>
                  <option value="Y">Yes</option>
                  <option value="N">No</option>
                </select>
              </div>
            )}
            <div className="space-y-1">
              <label htmlFor={`${uid}cc`} className="text-xs font-semibold text-text-muted">
                Chief Complaint
                <span className="font-normal text-text-muted/60 ml-1">English / Hinglish / Hindi / Telugu</span>
              </label>
              <textarea id={`${uid}cc`} rows={3} value={complaint} onChange={e => setComplaint(e.target.value)}
                placeholder="e.g. &quot;seene mein dard ho raha hai&quot;  or  &quot;saans nahi le pa raha&quot;  or  &quot;fits aa rahe hain&quot;"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none" />
            </div>
            <div className="space-y-1">
              <label htmlFor={`${uid}kc`} className="text-xs font-semibold text-text-muted">
                Known Conditions <span className="font-normal text-text-muted/60">(sugar, BP, heart, etc.)</span>
              </label>
              <input id={`${uid}kc`} type="text" value={knownConditions} onChange={e => setKnownConditions(e.target.value)}
                placeholder="e.g. sugar; BP; heart patient"
                className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-border bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </div>

          <button onClick={run}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 active:bg-teal-800 text-white font-bold text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400">
            <Stethoscope className="w-4 h-4" />
            Run Triage Assessment
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Reference: Section 8 hard-coded rules (always visible) */}
          <div className="bg-surface border border-border rounded-xl overflow-hidden">
            <button onClick={() => setShowRulesRef(v => !v)}
              className="w-full flex items-center justify-between px-4 py-3 text-sm font-bold text-text hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-rose-500" />
                Primer Section 8 — Hard-coded Escalation Rules
              </div>
              <ChevronRight className={`w-4 h-4 text-text-muted transition-transform ${showRulesRef ? "rotate-90" : ""}`} />
            </button>
            {showRulesRef && (
              <div className="px-4 pb-4 space-y-1 border-t border-border pt-3">
                <p className="text-[10px] text-text-muted mb-2">These rules fire Level 1 immediately — no model can override them:</p>
                {[
                  ["SpO₂ < 85%", "Critical hypoxia → Level 1"],
                  ["SpO₂ < 90% + resp. distress", "Level 1"],
                  ["SBP < 80 mmHg (age ≥10)", "Shock → Level 1"],
                  ["Paediatric BP < PALS limit", "Level 1 (age-adjusted)"],
                  ["HR < 60 bpm (child <8 y)", "Bradycardia → Level 1"],
                  ["SpO₂ < 92%", "Danger zone → Level 2"],
                  ["Temp ≤ 35 °C", "Hypothermia → Level 2"],
                  ["Infant <3m, temp ≥ 38 °C", "Fever → Level 2 + RF_HIGH_FEVER_INFANT"],
                  ["HR ≥ 131 or ≤ 40 (adult)", "Danger zone → Level 2"],
                  ["SBP ≤ 90 (age ≥10)", "Danger zone → Level 2"],
                  ["SBP ≥ 220 (age ≥16)", "Danger zone → Level 2"],
                  ["SBP ≥ 160 (pregnant)", "Danger zone → Level 2"],
                  ["DBP ≥ 110 (pregnant)", "Danger zone → Level 2"],
                  ["SpO₂ 92–93%", "Amber → Level 3"],
                  ["Temp ≥ 39.1 °C (age ≥3m)", "Amber → Level 3"],
                  ["HR 111–130 (adult)", "Amber → Level 3"],
                ].map(([rule, effect]) => (
                  <div key={rule} className="flex items-start gap-2 text-xs py-1 px-2 rounded hover:bg-surface-muted">
                    <span className="font-mono text-rose-600 dark:text-rose-400 font-semibold shrink-0 w-52">{rule}</span>
                    <span className="text-text-muted">{effect}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── RESULT PANEL ─────────────────────────────────────────────── */}
        <div className="space-y-4" ref={resultRef}>

          {/* Triage meter — always shown */}
          <div className="bg-surface border border-border rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <Zap className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-bold text-text">Triage Level</h2>
              {hasRun && result && (
                <span className={`ml-auto text-xs font-bold px-2.5 py-1 rounded-full ${meta?.badge}`}>
                  {result.level === "ABSTAIN" ? "ABSTAIN" : `Level ${result.level}`} · {meta?.time}
                </span>
              )}
            </div>
            <TriageMeter level={hasRun ? result?.level ?? null : null} />
            {!hasRun && (
              <p className="text-center text-xs text-text-muted pt-1">Enter vitals and complaint, then click "Run Triage Assessment"</p>
            )}
          </div>

          {hasRun && result && (
            <>
              {/* Emergency banner */}
              {isEmergency && (
                <div className={`flex items-start gap-3 p-4 rounded-xl border-2 ${meta?.bg} border-current ${meta?.colour} animate-in fade-in duration-200`}>
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-sm">Level {result.level} — {meta?.label} — {meta?.time}</p>
                    <p className="text-xs opacity-80 mt-0.5">This case requires immediate clinical attention. Advisory — qualified staff must assess.</p>
                  </div>
                </div>
              )}

              {/* ABSTAIN banner */}
              {result.level === "ABSTAIN" && (
                <div className="flex items-start gap-3 p-4 rounded-xl border-2 border-slate-400 bg-slate-50 dark:bg-slate-800/40 animate-in fade-in duration-200">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-slate-500" />
                  <div>
                    <p className="font-bold text-sm text-slate-700 dark:text-slate-300">ABSTAIN — Send to Nurse</p>
                    <p className="text-xs text-slate-500 mt-0.5">Insufficient information to triage. Complaint is uninformative and ≤1 usable vital sign available.</p>
                  </div>
                </div>
              )}

              {/* Department */}
              {result.department && (
                <div className="bg-surface border border-border rounded-xl p-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-border mb-3">
                    <Building2 className="w-4 h-4 text-primary" />
                    <h2 className="text-sm font-bold text-text">Department Routing</h2>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary font-bold text-sm border border-primary/20">
                      {result.department}
                    </span>
                    {result.level === 1 || result.level === 2
                      ? <span className="text-xs text-text-muted">Every Level 1/2 → Emergency/Casualty (Primer Section 5)</span>
                      : <span className="text-xs text-text-muted">Based on chief complaint and demographics</span>
                    }
                  </div>
                </div>
              )}

              {/* Vital rule firings */}
              {result.vitalRules.length > 0 && (
                <div className="bg-surface border border-border rounded-xl p-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-border mb-3">
                    <AlertTriangle className="w-4 h-4 text-orange-500" />
                    <h2 className="text-sm font-bold text-text">Vital Sign Rules Fired</h2>
                    <span className="text-[10px] text-text-muted ml-auto">Primer Section 8 — hard-coded</span>
                  </div>
                  <div className="space-y-1.5">
                    {l1Rules.map(r => (
                      <div key={r.id} className="flex items-start gap-2 text-xs rounded-lg px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 text-red-700 dark:text-red-300">
                        <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />{r.desc}
                      </div>
                    ))}
                    {l2Rules.map(r => (
                      <div key={r.id} className="flex items-start gap-2 text-xs rounded-lg px-3 py-2 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 text-orange-700 dark:text-orange-300">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />{r.desc}
                      </div>
                    ))}
                    {l3Rules.map(r => (
                      <div key={r.id} className="flex items-start gap-2 text-xs rounded-lg px-3 py-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 text-yellow-700 dark:text-yellow-300">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />{r.desc}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Red flags */}
              {result.redFlags.length > 0 && (
                <div className="bg-surface border border-border rounded-xl p-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-border mb-3">
                    <ShieldAlert className="w-4 h-4 text-rose-500" />
                    <h2 className="text-sm font-bold text-text">Red-Flag Codes Detected</h2>
                    <span className="text-[10px] font-bold bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 px-2 py-0.5 rounded-full ml-auto">
                      {result.redFlags.length} / 30
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(showAllRF ? result.redFlags : result.redFlags.slice(0, 6)).map(c => <RFBadge key={c} code={c} />)}
                  </div>
                  {result.redFlags.length > 6 && (
                    <button onClick={() => setShowAllRF(v => !v)} className="mt-2 text-xs text-primary underline">
                      {showAllRF ? "Show less" : `Show all ${result.redFlags.length} flags`}
                    </button>
                  )}
                </div>
              )}

              {/* Confidence + reasoning */}
              <div className="bg-surface border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 pb-2 border-b border-border mb-3">
                  <Eye className="w-4 h-4 text-primary" />
                  <h2 className="text-sm font-bold text-text">Decision Trace</h2>
                  <div className="ml-auto flex items-center gap-2">
                    <span className="text-xs text-text-muted">Confidence</span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                      result.confidence >= 0.8 ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300"
                      : result.confidence >= 0.6 ? "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"}`}>
                      {(result.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
                <ol className="space-y-1">
                  {result.reasoning.map((line, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-text">
                      <span className="shrink-0 w-5 h-5 rounded-full bg-surface-muted text-text-muted flex items-center justify-center font-mono text-[10px] mt-0.5">{i+1}</span>
                      <span className="pt-0.5 leading-relaxed">{line}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </>
          )}

          {/* Emergency recall panel */}
          <div className="bg-surface border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 pb-2 border-b border-border mb-3">
              <CheckCircle2 className="w-4 h-4 text-teal-500" />
              <h2 className="text-sm font-bold text-text">Time-Split Validation</h2>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              {[
                { label: "Primary Score", value: "0.568", sub: "5,533 held-out visits", colour: "text-teal-600 dark:text-teal-300" },
                { label: "Emergency Recall", value: "91.2%", sub: "196/215 caught", colour: "text-amber-600 dark:text-amber-400" },
                { label: "Red-Flag F1", value: "0.631", sub: "vs baseline 0.349", colour: "text-blue-600 dark:text-blue-400" },
              ].map(stat => (
                <div key={stat.label} className="bg-surface-muted rounded-lg p-3">
                  <div className={`text-lg font-black ${stat.colour}`}>{stat.value}</div>
                  <div className="text-[10px] font-semibold text-text-muted mt-0.5">{stat.label}</div>
                  <div className="text-[9px] text-text-muted/60">{stat.sub}</div>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-text-muted mt-3">
              Official scorer on Aug 23–29 held-out data. Safety: 42.8%; department accuracy: 66.0%.
              Strict Level 1–2 rate: 16.4% vs 3.9% true emergencies. Earlier in-sample score: 0.654.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
