"""
text_features.py — Multilingual complaint + context feature extractor.

Covers ALL 30 red-flag codes from data/red_flag_codes.csv plus
department-routing signals.

Language coverage:
  English | Hinglish (Hindi+English) | Transliterated Hindi |
  Devanagari | Bengali/Telugu/Tamil/Marathi in Latin script |
  Clerk shorthand (c/o, h/o, x3d, SMS contractions)

The extractor returns a plain dict[str, float] where every value is
0.0 or 1.0.  It never returns a probability — that is left to the ML
model.
"""
from __future__ import annotations
import re
import json
from pathlib import Path
from typing import Optional

with Path(__file__).with_name("red_flag_lexicon.json").open(encoding="utf-8") as _lexicon_file:
    SHARED_RED_FLAG_LEXICON = json.load(_lexicon_file)

UNINFORMATIVE_COMPLAINTS = set(SHARED_RED_FLAG_LEXICON["unassessableComplaints"])

# ─── Normalise text ───────────────────────────────────────────────────────────

def _norm(text: Optional[str]) -> str:
    if not text or not isinstance(text, str):
        return ""
    t = text.lower()
    # Collapse exaggerated repeats such as "breathlessss" without changing normal doubled letters.
    t = re.sub(r'(.)\1{2,}', r'\1', t)
    # Remove emojis / non-ascii punctuation (keep Devanagari)
    t = re.sub(r'[^\w\s\u0900-\u097F]', ' ', t)
    t = re.sub(r'\s+', ' ', t).strip()
    return t


def _any(text: str, kws: list[str]) -> bool:
    return any(_norm(k) in text for k in kws)


def _any_unnegated(text: str, kws: list[str]) -> bool:
    """Match current danger signs while ignoring simple nearby denials."""
    for keyword in kws:
        needle = _norm(keyword)
        start = 0
        while needle and (index := text.find(needle, start)) >= 0:
            prefix = text[:index]
            denied = re.search(
                r"(?:^|\b)(?:not|no|never|denies|deny|without)(?:\s+\w+){0,2}\s*$",
                prefix,
            )
            historical = re.search(
                r"(?:^|\b)(?:history of|past history of|previous history of|"
                r"previously|remote history of)(?:\s+\w+){0,4}\s*$",
                prefix,
            )
            if not denied and not historical:
                return True
            start = index + len(needle)
    return False


# ─── Keyword libraries ────────────────────────────────────────────────────────
# Every list covers the same concept in multiple languages.

FEATURES: list[tuple[str, list[str]]] = [

    # ── RF_CHEST_PAIN_CARDIAC ──────────────────────────────────────────────
    ("rf_chest_pain_cardiac", [
        "chest pain", "chest mein dard", "seene mein dard", "seene dard",
        "chhati mein dard", "chhati dard", "chest heaviness", "chest pressure",
        "chest tightness", "chest discomfort", "chest me dard",
        "सीने में दर्द", "छाती में दर्द",
        "buke byatha", "nenju vali", "chaati noppi",
        "left arm pain", "jaw pain", "radiating chest",
        # atypical diabetic/elderly equivalents
        "ghabrahat", "ghabra", "uneasy", "uneasiness", "sweating chest",
        "pet mein gas sweating", "gas sweating",
    ]),

    # ── RF_STROKE_SIGNS ───────────────────────────────────────────────────
    ("rf_stroke_signs", [
        "face droop", "face deviated", "mouth deviated", "mouth tilted",
        "muh tedha", "munh tedha", "muh ek taraf", "chehra tedha",
        "slurred speech", "speech problem", "can not speak", "cannot speak",
        "zubaan", "bolne mein dikkat",
        "one side weakness", "ek taraf kamzori", "ek taraf", "ek haath",
        "arm weakness", "leg weakness", "haath nahi utha",
        "paralysis", "lakwa", "फेस ड्रूप", "लकवा",
        "stroke", "fast criteria",
    ]),

    # ── RF_RESP_DISTRESS ──────────────────────────────────────────────────
    ("rf_resp_distress", [
        "cannot breathe", "can not breathe", "breathing difficulty",
        "gasping", "choking", "struggling to breathe",
        "saans nahi le", "saans bilkul", "saans ukhad", "saans nahi aa",
        "pasli chal", "pasli chalti", "chest indrawing",
        "साँस नहीं", "सांस नहीं",
        "breathless", "can not speak full sentences",
        "foreign body throat", "foreign body airway",
        "ukku", "moochu",
    ]),

    # ── RF_ALTERED_SENSORIUM ──────────────────────────────────────────────
    ("rf_altered_sensorium", [
        "unconscious", "unresponsive", "not responding", "not responding to",
        "behosh", "behoshi", "hosh nahi", "hosh kho",
        "confused", "confusion", "pehchaan nahi", "nahi pehchan",
        "drowsy", "drowsiness", "sleepy after fit",
        "new confusion", "disoriented",
        "बेहोश", "होश नहीं",
    ]),

    # ── Step A: immediate-resuscitation text signs ───────────────────────
    # Keep these separate from the broader Level-2 altered-sensorium and
    # seizure flags. A resolved fit or new confusion is not automatically
    # the same as an unresponsive patient or someone convulsing now.
    ("l1_unresponsive", [
        "unresponsive", "unconscious", "not responding", "behosh", "behoshi",
        "hosh nahi", "hosh kho", "responds only to pain", "responds only to painful stimulus",
        "only responds to pain", "only responds to painful stimulus",
        "बेहोश", "होश नहीं",
    ]),
    ("l1_active_convulsions", [
        "convulsing now", "currently convulsing", "still convulsing",
        "active convulsion", "active seizure", "convulsions ongoing",
        "seizure in progress", "seizing now", "fit ongoing", "fit is ongoing",
        "having a seizure now", "having seizure now", "seizure happening now",
        "convulsion happening now", "fits happening now", "fit happening now",
        "actively having a fit", "currently having a fit",
        "still having a fit", "abhi daura chal raha", "abhi daura pad raha",
        "abhi fits aa rahe", "अभी दौरा चल रहा", "अभी दौरा पड़ रहा", "फिट अभी चल रहा",
    ]),
    ("l1_uncontrolled_major_bleeding", [
        "massive bleeding", "uncontrolled major bleeding", "uncontrolled wound bleeding",
        "uncontrolled bleeding wound", "wound bleeding will not stop",
        "bleeding wound will not stop", "bleeding will not stop",
        "khoon band nahi ho raha", "bahut khoon beh raha",
    ]),

    # ── RF_SEIZURE ────────────────────────────────────────────────────────
    ("rf_seizure", [
        "fit", "fits", "convulsion", "convulsions", "seizure", "seizures",
        "convulsing",
        "jhatke", "jhatkay", "mirgi", "daura", "dauraa", "fall with shaking",
        "झटके", "मिर्गी",
        "epilepsy", "epileptic",
    ]),

    # ── RF_SEVERE_BLEEDING ────────────────────────────────────────────────
    ("rf_severe_bleeding", [
        "vomiting blood", "blood in vomit", "khoon ki ulti", "khoon ulta",
        "haematemesis", "hematemesis",
        "black stool", "black tarry", "kaali tatti", "dark stool", "malaena",
        "coughing blood", "blood in sputum", "haemoptysis",
        "bleeding not stop", "khoon band nahi", "uncontrolled bleeding",
        "wound bleed",
    ]),

    # ── RF_PREGNANCY_BLEEDING ─────────────────────────────────────────────
    ("rf_pregnancy_bleeding", [
        "bleeding in pregnancy", "pregnancy mein bleeding", "garbh mein khoon",
        "vaginal bleeding pregnancy", "pregnancy bleeding",
        "after delivery bleeding", "postpartum bleeding", "heavy bleeding after delivery",
        "spotting pregnancy", "vaginal bleeding", "bleeding while pregnant",
        "pregnant and bleeding", "bleeding when pregnant", "spotting while pregnant",
        "spotting during pregnancy", "bleeding after birth", "heavy bleeding after birth",
        "bleeding after childbirth", "heavy bleeding after childbirth",
        "bleeding after giving birth", "delivery ke baad khoon",
        "pregnancy mein khoon aa raha", "garbhavastha mein khoon",
        "गर्भावस्था में रक्तस्राव", "गर्भवती होने पर खून", "बच्चा होने के बाद खून बहना",
    ]),

    # ── RF_ECLAMPSIA_SIGNS ────────────────────────────────────────────────
    ("rf_eclampsia_signs", [
        "eclampsia", "pre-eclampsia", "preeclampsia",
        "severe headache pregnancy", "headache pregnancy",
        "blurred vision pregnancy", "vision problem pregnancy",
        "upper abdominal pain pregnancy", "face swelling pregnancy",
        "hand swelling pregnancy", "fits pregnancy", "swelling pregnancy",
    ]),

    # ── RF_REDUCED_FETAL_MOVEMENT ─────────────────────────────────────────
    ("rf_reduced_fetal_movement", [
        "reduced fetal movement", "baby not moving", "baby ki harkat nahi",
        "reduced baby movement", "absent fetal movement",
        "bachche ki harkat", "bache ka hilna band",
    ]),

    # ── RF_POISONING ──────────────────────────────────────────────────────
    ("rf_poisoning", [
        "poison", "poisoning", "pesticide", "insecticide", "kerosene",
        "mitti ka tel", "rat poison", "overdose",
        "zeher", "keede maarne wali", "keetnashak",
        "ज़हर", "कीटनाशक",
        "tablet overdose", "goliyan kha", "tablet kha", "medicine kha",
        "frothing", "organophosphate",
        "swallowed", "ingested",
    ]),

    # ── RF_SNAKEBITE ──────────────────────────────────────────────────────
    ("rf_snakebite", [
        "snake bite", "snakebite", "snake", "saanp", "saap", "paamu", "paambu",
        "shaap", "nagin",
        "साँप", "सांप",
    ]),

    # ── RF_SCORPION_STING ─────────────────────────────────────────────────
    ("rf_scorpion_sting", [
        "scorpion", "scorpion sting", "bichhu", "bichhoo", "vinchu",
        "बिच्छू",
    ]),

    # ── RF_SEVERE_DEHYDRATION ─────────────────────────────────────────────
    ("rf_severe_dehydration", [
        "severe dehydration", "unable to drink", "not drinking",
        "lethargic dehydration", "sunken eyes", "skin pinch slow",
        "fainting dehydration", "urine very little dehydration",
        "diarrhoea vomiting lethargy", "pani nahi pi sakta",
        "bahut kamzor diarrhoea",
    ]),

    # ── RF_HIGH_FEVER_INFANT ──────────────────────────────────────────────
    # Detected by vitals (temp ≥ 38 AND age < 3 months) — also checked here
    # for cases where age context forces it
    ("rf_high_fever_infant", [
        "fever infant", "baby fever", "newborn fever",
        "chota bacha bukhar", "2 month fever",
        "infant temperature", "chhota bachcha ko bukhar",
    ]),

    # ── RF_CHILD_DANGER_SIGNS (WHO IMCI) ─────────────────────────────────
    ("rf_child_danger_signs", [
        "unable to drink", "not drinking", "vomiting everything",
        "lethargic child", "unconscious child",
        "convulsions child", "fits child",
        "pet mein kuch nahi ja raha", "kuch nahi pi sakta",
        "doodh nahi pi raha",
    ]),

    # ── RF_SEPSIS_SIGNS ───────────────────────────────────────────────────
    ("rf_sepsis_signs", [
        "fever cold limbs", "fever cold hands", "fever cold feet",
        "fever clammy", "fever confusion",
        "bukhar thanda haath", "bukhar thanda pair",
        "chemotherapy fever", "chemo fever", "cancer fever",
        "urine very less fever", "peshab nahi bukhar",
    ]),

    # ── RF_MENINGITIS_SIGNS ───────────────────────────────────────────────
    ("rf_meningitis_signs", [
        "neck stiffness", "neck stiff", "stiff neck",
        "gardan akad", "gardan akad gaya",
        "fever confusion child", "fever unresponsive child",
        "meningitis", "encephalitis",
        "गर्दन अकड़",
    ]),

    # ── RF_DENGUE_WARNING ─────────────────────────────────────────────────
    ("rf_dengue_warning", [
        "dengue", "dengue warning", "dengue fever",
        "abdominal pain fever", "persistent vomiting fever",
        "bleeding gums fever", "black stool fever",
        "lethargy fever", "restlessness fever",
        "giddiness fever", "platelet",
        "dard bukhar", "ulti bukhar", "pet dard bukhar",
    ]),

    # ── RF_SUICIDAL ───────────────────────────────────────────────────────
    ("rf_suicidal", [
        "suicide", "suicidal", "self harm", "self-harm",
        "marne ka", "marna chahta", "marna chahti",
        "end life", "ending life", "jaan dena",
        "does not want to live", "nahi jeena",
        "after quarrel", "jhagda ke baad tablet",
        "poison intent", "zeher piya quarrel",
    ]),

    # ── RF_ACUTE_PSYCHOSIS_AGITATION ──────────────────────────────────────
    ("rf_acute_psychosis_agitation", [
        "violent", "agitated", "aggressive", "dangerous behaviour",
        "attacking", "mara maar", "haath utha raha",
        "acute psychosis", "psychotic",
    ]),

    # ── RF_TRAUMA_MAJOR ───────────────────────────────────────────────────
    ("rf_trauma_major", [
        "road accident", "rta", "hit by truck", "hit by bus",
        "thrown from vehicle", "multiple injuries",
        "cannot get up", "fell from roof", "fell from height",
        "chhat se gira", "ped se gira", "tree fall",
        "head injury blackout", "head injury vomiting",
        "head injury confusion", "accident bleeding",
        "accident head",
    ]),

    # ── RF_ANAPHYLAXIS ────────────────────────────────────────────────────
    ("rf_anaphylaxis", [
        "anaphylaxis", "anaphylactic",
        "lip swelling", "tongue swelling", "face swelling allergy",
        "throat closing", "throat swelling", "gala band",
        "hont aur chehra", "breathing difficulty allergy",
        "allergic collapse",
    ]),

    # ── RF_DKA_SIGNS ──────────────────────────────────────────────────────
    ("rf_dka_signs", [
        "dka", "diabetic ketoacidosis",
        "diabetic vomiting abdominal pain", "diabetic deep breathing",
        "diabetic drowsy high sugar",
        "sugar high vomiting", "sugar high pain", "sugar high drowsy",
        "diabetes abdominal pain breathing",
    ]),

    # ── RF_HYPOGLYCAEMIA ──────────────────────────────────────────────────
    ("rf_hypoglycaemia", [
        "hypoglycaemia", "hypoglycemia", "low sugar", "sugar low",
        "diabetic sweating shaking", "diabetic confusion sweating",
        "insulin sweating", "tablet sugar sweating",
        "odd behaviour diabetic", "shakiness diabetic",
        "sugar kam", "sugar girna",
    ]),

    # ── RF_HEAT_STROKE ────────────────────────────────────────────────────
    ("rf_heat_stroke", [
        "heat stroke", "heat exposure confusion", "heat collapse",
        "garmi se behosh", "garmi mein behoshi",
        "very hot body confusion",
    ]),

    # ── RF_ACUTE_ABDOMEN ──────────────────────────────────────────────────
    ("rf_acute_abdomen", [
        "severe abdominal pain", "hard belly", "distended abdomen",
        "rigid abdomen", "no stool", "no gas",
        "stuck hernia", "painful hernia",
        "one sided pain missed period", "ectopic",
        "pet bilkul sakht", "pet phat raha",
    ]),

    # ── RF_THUNDERCLAP_HEADACHE ───────────────────────────────────────────
    ("rf_thunderclap_headache", [
        "thunderclap headache", "worst headache", "worst ever headache",
        "sudden severe headache", "sar phat", "sar phata",
        "sudden headache",
    ]),

    # ── RF_TESTICULAR_TORSION ─────────────────────────────────────────────
    ("rf_testicular_torsion", [
        "testicular torsion", "testicular pain sudden",
        "sudden testicular", "sudden scrotal",
        "anda dard achanak", "andkosh mein dard achanak",
    ]),

    # ── RF_EYE_EMERGENCY ──────────────────────────────────────────────────
    ("rf_eye_emergency", [
        "chemical eye", "lime eye", "acid eye", "tezaab aankh",
        "chuna aankh", "splash eye",
        "sudden loss of vision", "sudden vision loss",
        "vision gone suddenly", "aankh se dikhna band",
    ]),

    # ── RF_BURNS_MAJOR ────────────────────────────────────────────────────
    ("rf_burns_major", [
        "major burns", "large burns", "burns face", "burns chest",
        "burns breathing", "extensive burns", "fire injury large",
        "jal gaya bahut", "aag se bada",
    ]),

    # ── Department routing signals (not red flags) ─────────────────────────
    ("dept_obs_gynaec", [
        "pregnant", "pregnancy", "pregnan", "pet se", "garbh",
        "period", "mahina", "white discharge", "safed paani",
        "anc", "antenatal", "postnatal", "delivery", "labour",
        "vaginal", "gynaec", "menstrual",
    ]),
    ("dept_paediatric", [
        "child", "bacha", "bachi", "bachcha", "infant", "baby",
        "newborn", "neonatal", "shishu", "bachche ko",
    ]),
    ("dept_dental", [
        "tooth", "teeth", "toothache", "daant", "daadh",
        "gum", "masood", "pannu", "daat dard",
    ]),
    ("dept_ophtho", [
        "eye", "aankh", "vision", "chashma", "glasses", "spectacles",
        "motiyabind", "cataract", "dikh nahi",
    ]),
    ("dept_ent", [
        "ear", "kaan", "throat", "gala", "nose", "naak",
        "tonsil", "ear pain", "ear discharge", "foreign body ear",
    ]),
    ("dept_derma", [
        "itching", "khujli", "ringworm", "daad", "rash", "pimple",
        "skin problem", "scabies", "khurna", "eczema", "white patch",
    ]),
    ("dept_ortho", [
        "back pain", "kamar dard", "knee pain", "ghutn dard",
        "sprain", "moch", "fracture", "haddi toot",
        "neck pain", "gardan dard", "shoulder pain", "joint pain",
    ]),
    ("dept_surgery", [
        "wound", "cut", "kat gaya", "boil", "phoda", "abscess",
        "dog bite", "kutte ne kata", "piles", "bawaseer",
        "hernia", "kidney stone", "pathri", "urine retention",
        "appendix", "appendi", "right lower pain",
    ]),
    ("dept_pulmo_tb", [
        "cough 2 weeks", "khansi 2 hafte", "tb", "tuberculosis",
        "asthma", "copd", "inhaler", "wheez",
    ]),
    ("dept_cardiology", [
        "palpitations settled", "palpitation", "dhadkan",
        "leg swelling breathlessness", "heart failure",
    ]),
    ("dept_psychiatry", [
        "sleep problem", "neend nahi", "tension", "anxiety",
        "depression", "udaas", "alcohol", "daru",
    ]),

    # ── Context signals ───────────────────────────────────────────────────
    ("ctx_fever", [
        "fever", "bukhar", "temperature", "buhkar", "jwara",
        "bukhaar", "paichha", "jwaram",
    ]),
    ("ctx_diabetes", [
        "sugar", "diabetes", "diabetic", "dm", "t2dm", "insulin",
        "madhumeh", "sugar ka", "sugar hai",
    ]),
    ("ctx_hypertension", [
        "bp high", "hypertension", "htn", "blood pressure high",
        "bp", "bp hai",
    ]),
    ("ctx_known_cardiac", [
        "heart patient", "heart disease", "cardiac", "bypass",
        "stent", "coronary", "cad", "ihd",
    ]),
    ("ctx_severity_amplifier", [
        "severe", "very severe", "bahut", "bahut tez", "bahut zyada",
        "extreme", "intense", "unbearable", "worst", "sudden onset",
        "emergency", "life threatening", "bahut mushkil", "bahut takleef",
    ]),
    ("ctx_pregnancy", [
        "pregnant", "pregnancy", "garbhvati", "pet se",
        "expecting", "maternity",
    ]),
    ("ctx_child_under5", [
        "2 year", "3 year", "4 year", "1 year",
        "toddler", "2 sal", "3 sal", "bacha chhota",
    ]),
    ("ctx_diarrhoea", [
        "diarrhoea", "diarrhea", "loose motion", "loose stool",
        "pani ka tatti", "dast", "potty paani",
    ]),
    ("ctx_vomiting", [
        "vomiting", "vomit", "nausea", "ulti", "ulta",
        "mataali", "vomits everything",
    ]),
]


# ─── Main extractor ───────────────────────────────────────────────────────────

def extract(
    chief_complaint: Optional[str] = None,
    known_conditions: Optional[str] = None,
    current_medications: Optional[str] = None,
    age_years: float = 0.0,
    age_months: Optional[float] = None,
    sex: str = "",
    pregnant: str = "",
) -> dict[str, float]:
    """
    Return a 0/1 feature dict.

    All three text fields are concatenated for feature matching.
    Age and demographic context are added as numeric features.
    """
    def _s(v) -> str:
        if v is None: return ""
        try:
            import math
            if isinstance(v, float) and math.isnan(v): return ""
        except Exception:
            pass
        return str(v)

    # Merge all text
    combined = " ".join(filter(None, [
        _s(chief_complaint),
        _s(known_conditions),
        _s(current_medications),
    ]))
    t = _norm(combined)
    complaint_text = _norm(_s(chief_complaint))

    feats: dict[str, float] = {}
    for name, kws in FEATURES:
        # Red flags and immediate resuscitation signs describe current symptoms;
        # chronic history and medicine names remain available as model/context features.
        current_symptom = name.startswith(("l1_", "rf_"))
        source_text = complaint_text if current_symptom else t
        matcher = _any_unnegated if current_symptom else _any
        feats[name] = 1.0 if matcher(source_text, kws) else 0.0

    # Do not treat text that says "pregnant" as pregnancy context on a male intake.
    if str(sex).strip().upper() in {"M", "MALE"}:
        feats["ctx_pregnancy"] = 0.0

    # Shared aliases live in one JSON file also imported by the TypeScript engine.
    shared = SHARED_RED_FLAG_LEXICON
    feats["rf_chest_pain_cardiac"] = float(
        feats.get("rf_chest_pain_cardiac", 0.0)
        or _any_unnegated(complaint_text, shared["chestPain"]["patterns"])
    )
    feats["rf_resp_distress"] = float(
        feats.get("rf_resp_distress", 0.0)
        or _any_unnegated(complaint_text, shared["respiratoryDistress"]["patterns"])
    )

    explicit_eclampsia = _any_unnegated(complaint_text, shared["eclampsia"]["explicitPatterns"])
    pregnant_patient = str(pregnant).strip().upper() == "Y"
    sex_male = str(sex).strip().upper() in {"M", "MALE"}
    pregnancy_context = not sex_male and (pregnant_patient or bool(feats.get("ctx_pregnancy", 0.0)))
    pregnancy_danger_symptom = _any_unnegated(complaint_text, shared["eclampsia"]["dangerSymptoms"])
    # Registration has a pregnant yes/no field but no gestational-week/postpartum field;
    # treat a recorded pregnancy plus a primer danger symptom as the conservative proxy.
    feats["rf_eclampsia_signs"] = float(
        explicit_eclampsia or (pregnancy_context and pregnancy_danger_symptom)
    )

    dengue = shared["dengue"]
    dengue_pattern = (
        _any(t, dengue["feverPatterns"])
        and _any(t, dengue["durationPatterns"])
        and _any(t, dengue["warningPatterns"])
        and not _any(t, dengue["alternateSourcePatterns"])
    )
    # The primer requires fever duration, a warning sign, and no listed alternate source.
    feats["rf_dengue_warning"] = float(dengue_pattern)

    # Numeric context
    age = float(age_months) / 12.0 if age_months and float(age_months) > 0 else float(age_years)
    feats["age_years"]     = age
    feats["age_infant"]    = 1.0 if age < 0.25  else 0.0   # < 3 months
    feats["age_child"]     = 1.0 if age < 12    else 0.0
    feats["age_elderly"]   = 1.0 if age >= 65   else 0.0
    feats["sex_female"]    = 1.0 if sex.strip().upper() == "F" else 0.0
    feats["is_pregnant"]   = 1.0 if str(pregnant).strip().upper() == "Y" else 0.0
    feats["is_empty"]      = 1.0 if t.strip() == "" else 0.0
    feats["complaint_len"] = float(len(t))

    # Keep this policy-only feature out of feature_names(), so saved ML model
    # dimensions remain unchanged. Assessability is based on the complaint, not
    # on history/medication text, as specified by primer Section 7.
    feats["is_unassessable_complaint"] = float(
        complaint_text in UNINFORMATIVE_COMPLAINTS or complaint_text == ""
    )

    return feats


def feature_names() -> list[str]:
    base = [name for name, _ in FEATURES]
    return base + ["age_years", "age_infant", "age_child", "age_elderly",
                   "sex_female", "is_pregnant", "is_empty", "complaint_len"]
