# Validation cost breakdown

- Date: 2026-12-15
- Git commit: `3428e81ff9241222829d3e1792fc8753a3764321`
- Predictions: `C:\Users\chait\OneDrive\Desktop\opd\reports\validation_predictions.csv`
- Truth: `C:\Users\chait\OneDrive\Desktop\opd\reports\validation_truth.csv`
- Visits: 5533
- Source: previously generated M1 predictions; this script does not fit, tune, or rescore a model.

## Cost totals

| Category | Cost |
|---|---:|
| Missed emergencies (20 each) | 660.00 |
| Under-triage (2 per level) | 534.00 |
| Over-triage (1 per level, capped at 4) | 2,176.00 |
| ABSTAIN: assessable non-emergency (1.5 each) | 1,378.50 |
| ABSTAIN: truly unassessable (zero) | 0.00 |
| ABSTAIN: true emergency (zero) | 0.00 |
| **Total** | **4,748.50** |
| Share of total cost from ABSTAIN | 29.0% |

Note: this M1 prediction set yields an ABSTAIN cost share of 29.0%; the previously cited ~34.5% is not reproduced by these M1 totals.

## Top five level confusions

| True level | Predicted level | Visits | Cost |
|---|---|---:|---:|
| 5 | 4 | 861 | 861.00 |
| 4 | ABSTAIN | 409 | 603.00 |
| 5 | ABSTAIN | 346 | 502.50 |
| 4 | 2 | 244 | 488.00 |
| 3 | 4 | 221 | 442.00 |

## Confusion matrix (rows=true, columns=predicted)

| True \ Pred | 1 | 2 | 3 | 4 | 5 | ABSTAIN |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 1 | 5 | 1 | 0 | 0 | 13 |
| 2 | 0 | 61 | 9 | 22 | 1 | 102 |
| 3 | 1 | 212 | 425 | 221 | 2 | 185 |
| 4 | 4 | 244 | 175 | 1609 | 42 | 409 |
| 5 | 1 | 88 | 79 | 861 | 414 | 346 |
| ABSTAIN | 0 | 0 | 0 | 0 | 0 | 0 |

## Highest-cost visits — synthetic data, reading only

| Visit ID | Age | Complaint | Vitals | True | Predicted | Cost |
|---|---|---|---|---:|---|---:|
| OPD-5MWREJFG | 52y | 6 hafte se khud ki kalai kaat li | SBP=122, DBP=72, HR=76, TempC=37.0, SpO2=97 | 2 | 4 | 20.00 |
| OPD-8PC0HW5K | 45y | my son has fever. feeling weak and passing very little urine - cannot tolerate at all | SBP=missing, DBP=missing, HR=1000, TempC=38.6, SpO2=100 | 2 | 4 | 20.00 |
| OPD-996UKY8I | 55y | GAS BAN RAHI HAI, PASINA AA RAHA HAI, VOMITING HO RAHI HAI !! | SBP=138, DBP=84, HR=76, TempC=36.7, SpO2=97 | 2 | 3 | 20.00 |
| OPD-CNGPE9XI | 25y | chara hafte se inhone khud ki kalai kaat li, neend nahi aati, mann bahut udaas rehta hain | SBP=110, DBP=70, HR=83, TempC=36.8, SpO2=98 | 2 | 4 | 20.00 |
| OPD-D0FY0WO7 | 35y | shokal theke pet e baccha, rokto jachhe aar 7 mash cholchhe | SBP=missing, DBP=missing, HR=87, TempC=36.8, SpO2=98 | 2 | 4 | 20.00 |
| OPD-DKLNSN6Y | 34y | doctor sahab hernia andar nahi ja raha, bahut dard, kal se latrine aur gas band hai | SBP=120, DBP=70, HR=88, TempC=37.8, SpO2=99 | 2 | 3 | 20.00 |
| OPD-DWQWRTEU | 35y | jerking of hands and legs | SBP=116, DBP=78, HR=85, TempC=36.6, SpO2=102 | 2 | 4 | 20.00 |
| OPD-F772CBTQ | 45y | gaanth andar nahi ja rahi, ulti bhi, kal se latrine auur gas band hai | SBP=120, DBP=70, HR=104, TempC=38.0, SpO2=99 | 2 | 3 | 20.00 |
| OPD-GLH9CIGE | 19y | 5 din pehle delivery hui bleeding band nahi ho rahi aur thakan hai | SBP=110, DBP=70, HR=96, TempC=36.5, SpO2=99 | 2 | 4 | 20.00 |
| OPD-GOAR0V3X | 15y | jhagde ke baad gusse mein, kehti thi jeena nahi, bachchi ne chuha maar dawai kha lii | SBP=114, DBP=70, HR=missing, TempC=36.4, SpO2=99 | 2 | 4 | 20.00 |
| OPD-GROY98UA | 24y | mereko 5 din se fever hai, jo bhi khaye sab ulti ho jaata hai, haath pair mein dard hai | SBP=120, DBP=70, HR=97, TempC=38.4, SpO2=100 | 2 | 3 | 20.00 |
| OPD-GZ8T2MV0 | 31y | 3 ghante pehle gaadi ne takkar maar di, bahut khoon beh raha hai, haddi toot gayi lagti hai | SBP=missing, DBP=missing, HR=106, TempC=missing, SpO2=100 | 1 | 3 | 20.00 |
| OPD-HK7FZKA9 | 70y | pt lips and face swollen. red itchy rashes, come and go, head spinning | SBP=140, DBP=90, HR=105, TempC=36.9, SpO2=98 | 2 | 5 | 20.00 |
| OPD-I27AST6Y | 66y | मुझे कमज़ोरी है और ठंडा पसीना आ रहा है और चक्कर आ रहे हैं | SBP=150, DBP=100, HR=64, TempC=36.7, SpO2=99 | 2 | 4 | 20.00 |
| OPD-JPNZZ2YX | 42y | sir bahu ped se gir gayi | SBP=missing, DBP=missing, HR=96, TempC=36.7, SpO2=97 | 2 | 4 | 20.00 |
| OPD-JVZ4WMLZ | 80y | अचानक मुझे हाथ में जान नहीं है | SBP=170, DBP=108, HR=70, TempC=missing, SpO2=97 | 2 | 4 | 20.00 |
| OPD-KMEUMB2T | 49y | 5 ghante pehle aankh mein chuna chala gaya, aankh laal hai, paani aa raha | SBP=150, DBP=94, HR=89, TempC=36.9, SpO2=100 | 2 | 4 | 20.00 |
| OPD-KN3DN7BL | 57y | ghar mein jhagda hua tha uske baad, 2 ghante pehle phosphate wail dawai pee li, thanda pasina aa raha hai | SBP=110, DBP=70, HR=72, TempC=37.1, SpO2=93 | 2 | 3 | 20.00 |
| OPD-KXXCLZ20 | 63y | 8 हफ़्ते से मरने के ख़याल आते हैं, नींद नहीं आती, इसलिए दिखाने आए हैं | SBP=130, DBP=84, HR=70, TempC=36.9, SpO2=98 | 2 | 4 | 20.00 |
| OPD-MFWKH1TG | 16y | says wnts to die + nt able to sleep feeling sad aol the time | SBP=100, DBP=60, HR=missing, TempC=36.8, SpO2=100 | 2 | 4 | 20.00 |
| OPD-OI5Y97LN | 30y | bhaiya 4 hafte se maine khud ki kalai kaat li. ek baar dekhh lijiye | SBP=110, DBP=70, HR=missing, TempC=37.1, SpO2=99 | 2 | 4 | 20.00 |
| OPD-OTGDQS7V | 18y | mujhe 6 din se taap hai aur baar baar ulti, kuch nahi tik raha, poore shareer mein dard h, sar ghoom raha hai | SBP=106, DBP=60, HR=96, TempC=38.1, SpO2=98 | 2 | 3 | 20.00 |
| OPD-R064IGZ2 | 45y | cut own wrist with blade appuram thookkam varala, manasu sariyilla | SBP=120, DBP=74, HR=64, TempC=36.8, SpO2=98 | 2 | 4 | 20.00 |
| OPD-THIZ1TLM | 10y | humko 7 ghante se andkosh mein achanak bahut tez dard | SBP=missing, DBP=missing, HR=99, TempC=36.7, SpO2=98 | 2 | 4 | 20.00 |
| OPD-TQCZCHM0 | 34y | 3 घंटे पहले तेज़ गाड़ी ने टक्कर मारी कई जगह चोट और हड्डी टूट गई लगती है | SBP=120, DBP=80, HR=95, TempC=36.7, SpO2=100 | 2 | 4 | 20.00 |

## Where the cost comes from

The largest single cost is over-triage: giving a non-emergency higher priority adds one point per level, capped at four. ABSTAIN adds 1.5 points when an assessable non-emergency needs nurse review; in this M1 run it contributes 29.0% of total cost. A missed emergency costs 20 points, while ABSTAIN for an unassessable visit or a true emergency costs zero. These synthetic validation costs are not clinical outcomes.
