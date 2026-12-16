"""Red-flag keyword list maintained by the H1 triage pipeline.

Started as a copy of the organizers' baseline RF_KEYWORDS. No entries were
added to this mapping in this copy; later multilingual symptom additions live
in utils/red_flag_lexicon.json and utils/text_features.py.
"""

RF_KEYWORDS = {
    "RF_CHEST_PAIN_CARDIAC": ["chest pain", "chest mein dard", "seene mein dard", "chhati mein dard", "chest heaviness",
                              "pressure in chest", "सीने में दर्द", "छाती", "buke byatha", "nenju vali", "chaati noppi", "chhatit dukh"],
    "RF_STROKE_SIGNS": ["face deviated", "mouth tilted", "muh tedha", "munh tedha", "slurred", "zubaan", "paralysis",
                        "one side", "ek side", "ek taraf ka haath", "मुँह टेढ़ा"],
    "RF_RESP_DISTRESS": ["cannot breathe", "gasping", "saans nahi le", "saans bilkul", "saans ukhad", "pasli chal",
                         "साँस नहीं ले"],
    "RF_ALTERED_SENSORIUM": ["unconscious", "not responding", "behosh", "hosh nahi", "confused", "pehchaan nahi", "बेहोश"],
    "RF_SEIZURE": ["fits", "jhatke", "convuls", "seizure", "mirgi", "daura", "झटके"],
    "RF_SEVERE_BLEEDING": ["vomiting blood", "blood in vomit", "khoon ki ulti", "black stool", "kaali tatti", "khoon band nahi",
                           "bleeding a lot", "lot of blood"],
    "RF_PREGNANCY_BLEEDING": ["bleeding in pregnancy", "pregnancy mein bleeding", "garbh mein khoon", "after delivery"],
    "RF_POISONING": ["poison", "pesticide", "insecticide", "zeher", "keede maarne", "keetnashak", "kerosene", "mitti ka tel",
                     "goliyan kha", "tablets", "ज़हर", "कीटनाशक"],
    "RF_SNAKEBITE": ["snake", "saanp", "saap", "paamu", "paambu", "shaap", "साँप"],
    "RF_SCORPION_STING": ["scorpion", "bichhu", "bichhoo", "vinchu", "बिच्छू"],
    "RF_SUICIDAL": ["suicide", "end life", "ending life", "marne ka", "marne ke", "मरने"],
    "RF_ANAPHYLAXIS": ["lips and face swollen", "hont aur", "throat closing", "gala band"],
    "RF_TRAUMA_MAJOR": ["accident", "fell from roof", "fell from tree", "chhat se gir", "ped se gir"],
    "RF_EYE_EMERGENCY": ["chuna", "chemical", "acid", "tezaab"],
    "RF_BURNS_MAJOR": ["burnt", "burns", "jal gay"],
    "RF_THUNDERCLAP_HEADACHE": ["worst headache", "sar phat"],
}
