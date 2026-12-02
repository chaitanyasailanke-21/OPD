/**
 * landing.ts — Translations for the public landing page and emergency flow.
 *
 * Keys are plain English identifiers. Values are translation strings.
 * Add new languages by adding a new entry to LOCALES and filling in all keys.
 *
 * Keep translations short — this is UI copy, not documentation.
 */

export type Locale = 'en' | 'te' | 'hi' | 'ta' | 'ur';

export interface LandingTranslations {
  // Language label shown in the toggle itself
  langLabel: string;

  // Header
  emergencyBtn: string;
  staffLogin: string;

  // Hero
  heroHeadline: string;
  heroSubtext: string;
  heroEmergencyCta: string;
  heroStaffCta: string;

  // Quick-facts strip
  factsHeading: string;

  // Emergency steps
  stepsHeading: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;

  // Services
  servicesHeading: string;

  // Contact
  contactHeading: string;
  contactAddress: string;
  contactPhone: string;
  contactMissingPhone: string;
  contactMissingAddress: string;
  contactMapPlaceholder: string;

  // Footer
  footerTerms: string;
  footerPrivacy: string;
  footerDisclaimer: string;
  footerStaffLogin: string;
  footerCopyright: string;

  // Emergency page (EmergencyLayout)
  emergencyTitle: string;
  emergencyCallNow: string;
  emergencyAvailable: string;
  emergencyStaffLink: string;
}

export const LOCALES: Record<Locale, LandingTranslations> = {
  en: {
    langLabel: 'English',
    emergencyBtn: 'Emergency',
    staffLogin: 'Staff login',

    heroHeadline: 'Care when you need it, 24×7',
    heroSubtext:
      'Government Hospital Institute of Medical Sciences & Hospital — a NABH-accredited teaching hospital in Dundigal, Hyderabad, providing round-the-clock emergency care and specialist services.',
    heroEmergencyCta: 'Emergency? Get help now',
    heroStaffCta: 'Staff login →',

    factsHeading: 'At a glance',

    stepsHeading: 'What to do in an emergency',
    step1Title: 'Choose severity',
    step1Desc: 'Identify if the situation is life-threatening, urgent, or routine so the right team is ready when you arrive.',
    step2Title: 'Share your location',
    step2Desc: 'Tell us you are on your way. Our Emergency team can be ready at the door when needed.',
    step3Title: 'Get registered',
    step3Desc: 'A triage nurse will assess you immediately on arrival and assign you to the right care pathway.',

    servicesHeading: 'Our services',

    contactHeading: 'Contact & Location',
    contactAddress: 'Address',
    contactPhone: 'Emergency & Reception',
    contactMissingPhone: 'Emergency phone not set — add VITE_EMERGENCY_PHONE to .env.local',
    contactMissingAddress: 'Address not set — add VITE_HOSPITAL_ADDRESS to .env.local',
    contactMapPlaceholder: 'Map embed — add your Google Maps embed URL to .env.local (VITE_MAP_EMBED_URL)',

    footerTerms: 'Terms of Use',
    footerPrivacy: 'Privacy Policy',
    footerDisclaimer: 'Medical Disclaimer',
    footerStaffLogin: 'Staff login',
    footerCopyright: '© {year} Government Hospital Institute of Medical Sciences & Hospital',

    emergencyTitle: 'Emergency Services',
    emergencyCallNow: 'Call now',
    emergencyAvailable: '24 × 7 · 365 days a year',
    emergencyStaffLink: 'Staff — go to Command Centre →',
  },

  te: {
    langLabel: 'తెలుగు',
    emergencyBtn: 'అత్యవసరం',
    staffLogin: 'సిబ్బంది లాగిన్',

    heroHeadline: 'మీకు అవసరమైనప్పుడు సంరక్షణ, 24×7',
    heroSubtext:
      'అరుంధతి ఇన్‌స్టిట్యూట్ ఆఫ్ మెడికల్ సైన్సెస్ & హాస్పిటల్ — NABH గుర్తింపు పొందిన బోధనా ఆసుపత్రి.',
    heroEmergencyCta: 'అత్యవసరం? ఇప్పుడే సహాయం పొందండి',
    heroStaffCta: 'సిబ్బంది లాగిన్ →',

    factsHeading: 'ఒక నిమిషంలో',

    stepsHeading: 'అత్యవసర పరిస్థితిలో ఏమి చేయాలి',
    step1Title: 'తీవ్రత ఎంచుకోండి',
    step1Desc: 'పరిస్థితి ప్రాణాంతకమా, అత్యవసరమా, లేదా సాధారణమా అని గుర్తించండి.',
    step2Title: 'మీ స్థానం చెప్పండి',
    step2Desc: 'మీరు వస్తున్నారని మాకు తెలియజేయండి.',
    step3Title: 'నమోదు అవ్వండి',
    step3Desc: 'ట్రయాజ్ నర్సు వెంటనే మీ పరిస్థితిని అంచనా వేస్తారు.',

    servicesHeading: 'మా సేవలు',

    contactHeading: 'సంప్రదింపు & స్థానం',
    contactAddress: 'చిరునామా',
    contactPhone: 'అత్యవసర & రిసెప్షన్',
    contactMissingPhone: 'అత్యవసర ఫోన్ సెట్ చేయబడలేదు — .env.local లో VITE_EMERGENCY_PHONE జోడించండి',
    contactMissingAddress: 'చిరునామా సెట్ చేయబడలేదు — .env.local లో VITE_HOSPITAL_ADDRESS జోడించండి',
    contactMapPlaceholder: 'మ్యాప్ ఎంబెడ్ — .env.local లో VITE_MAP_EMBED_URL జోడించండి',

    footerTerms: 'వినియోగ నిబంధనలు',
    footerPrivacy: 'గోప్యతా విధానం',
    footerDisclaimer: 'వైద్య నిరాకరణ',
    footerStaffLogin: 'సిబ్బంది లాగిన్',
    footerCopyright: '© {year} అరుంధతి ఇన్‌స్టిట్యూట్ ఆఫ్ మెడికల్ సైన్సెస్ & హాస్పిటల్',

    emergencyTitle: 'అత్యవసర సేవలు',
    emergencyCallNow: 'ఇప్పుడే కాల్ చేయండి',
    emergencyAvailable: '24 × 7 · సంవత్సరంలో 365 రోజులు',
    emergencyStaffLink: 'సిబ్బంది — కమాండ్ సెంటర్‌కి వెళ్ళండి →',
  },

  hi: {
    langLabel: 'हिंदी',
    emergencyBtn: 'आपातकाल',
    staffLogin: 'स्टाफ लॉगिन',

    heroHeadline: 'जब ज़रूरत हो, देखभाल 24×7',
    heroSubtext:
      'अरुंधती इंस्टीट्यूट ऑफ मेडिकल साइंसेज एंड हॉस्पिटल — NABH मान्यता प्राप्त शिक्षण अस्पताल।',
    heroEmergencyCta: 'आपातकाल? अभी मदद पाएं',
    heroStaffCta: 'स्टाफ लॉगिन →',

    factsHeading: 'एक नज़र में',

    stepsHeading: 'आपातकाल में क्या करें',
    step1Title: 'गंभीरता चुनें',
    step1Desc: 'पहचानें कि स्थिति जीवन-घातक, तत्काल या सामान्य है।',
    step2Title: 'स्थान साझा करें',
    step2Desc: 'हमें बताएं कि आप आ रहे हैं ताकि टीम तैयार रहे।',
    step3Title: 'पंजीकरण करें',
    step3Desc: 'आगमन पर ट्राइएज नर्स तुरंत आपका मूल्यांकन करेंगी।',

    servicesHeading: 'हमारी सेवाएं',

    contactHeading: 'संपर्क और स्थान',
    contactAddress: 'पता',
    contactPhone: 'आपातकाल और रिसेप्शन',
    contactMissingPhone: 'आपातकालीन फोन सेट नहीं — .env.local में VITE_EMERGENCY_PHONE जोड़ें',
    contactMissingAddress: 'पता सेट नहीं — .env.local में VITE_HOSPITAL_ADDRESS जोड़ें',
    contactMapPlaceholder: 'मैप एम्बेड — .env.local में VITE_MAP_EMBED_URL जोड़ें',

    footerTerms: 'उपयोग की शर्तें',
    footerPrivacy: 'गोपनीयता नीति',
    footerDisclaimer: 'चिकित्सा अस्वीकरण',
    footerStaffLogin: 'स्टाफ लॉगिन',
    footerCopyright: '© {year} अरुंधती इंस्टीट्यूट ऑफ मेडिकल साइंसेज एंड हॉस्पिटल',

    emergencyTitle: 'आपातकालीन सेवाएं',
    emergencyCallNow: 'अभी कॉल करें',
    emergencyAvailable: '24 × 7 · साल के 365 दिन',
    emergencyStaffLink: 'स्टाफ — कमांड सेंटर पर जाएं →',
  },

  ta: {
    langLabel: 'தமிழ்',
    emergencyBtn: 'அவசரம்',
    staffLogin: 'பணியாளர் உள்நுழைவு',

    heroHeadline: 'தேவைப்படும்போது சிகிச்சை, 24×7',
    heroSubtext:
      'அருந்ததி மருத்துவ அறிவியல் மற்றும் மருத்துவமனை — NABH அங்கீகாரம் பெற்ற கற்பிக்கும் மருத்துவமனை.',
    heroEmergencyCta: 'அவசரமா? இப்போதே உதவி பெறுங்கள்',
    heroStaffCta: 'பணியாளர் உள்நுழைவு →',

    factsHeading: 'ஒரு பார்வையில்',

    stepsHeading: 'அவசர நேரத்தில் என்ன செய்வது',
    step1Title: 'தீவிரத்தை தேர்ந்தெடுக்கவும்',
    step1Desc: 'நிலை உயிர் அச்சுறுத்தலானதா, அவசரமானதா அல்லது வழக்கமானதா என்று கண்டறியுங்கள்.',
    step2Title: 'இடத்தை பகிருங்கள்',
    step2Desc: 'நீங்கள் வருவதாக எங்களுக்கு தெரியப்படுத்துங்கள்.',
    step3Title: 'பதிவு செய்யுங்கள்',
    step3Desc: 'வருகையில் ட்ரையேஜ் நர்சு உடனடியாக மதிப்பீடு செய்வார்கள்.',

    servicesHeading: 'எங்கள் சேவைகள்',

    contactHeading: 'தொடர்பு மற்றும் இருப்பிடம்',
    contactAddress: 'முகவரி',
    contactPhone: 'அவசர மற்றும் வரவேற்பு',
    contactMissingPhone: 'அவசர தொலைபேசி அமைக்கப்படவில்லை — .env.local இல் VITE_EMERGENCY_PHONE சேர்க்கவும்',
    contactMissingAddress: 'முகவரி அமைக்கப்படவில்லை — .env.local இல் VITE_HOSPITAL_ADDRESS சேர்க்கவும்',
    contactMapPlaceholder: 'வரைபட உட்பொதிப்பு — .env.local இல் VITE_MAP_EMBED_URL சேர்க்கவும்',

    footerTerms: 'பயன்பாட்டு விதிமுறைகள்',
    footerPrivacy: 'தனியுரிமை கொள்கை',
    footerDisclaimer: 'மருத்துவ மறுப்பு',
    footerStaffLogin: 'பணியாளர் உள்நுழைவு',
    footerCopyright: '© {year} அருந்ததி மருத்துவ அறிவியல் மற்றும் மருத்துவமனை',

    emergencyTitle: 'அவசர சேவைகள்',
    emergencyCallNow: 'இப்போதே அழைக்கவும்',
    emergencyAvailable: '24 × 7 · ஆண்டில் 365 நாட்கள்',
    emergencyStaffLink: 'பணியாளர்கள் — கட்டளை மையத்திற்கு செல்லவும் →',
  },

  ur: {
    langLabel: 'اردو',
    emergencyBtn: 'ہنگامی',
    staffLogin: 'عملہ لاگ ان',

    heroHeadline: 'جب ضرورت ہو، دیکھ بھال 24×7',
    heroSubtext:
      'ارندھتی انسٹی ٹیوٹ آف میڈیکل سائنسز اینڈ ہاسپٹل — NABH منظور شدہ تدریسی ہسپتال۔',
    heroEmergencyCta: 'ہنگامی؟ ابھی مدد لیں',
    heroStaffCta: 'عملہ لاگ ان ←',

    factsHeading: 'ایک نظر میں',

    stepsHeading: 'ہنگامی صورت حال میں کیا کریں',
    step1Title: 'شدت کا انتخاب کریں',
    step1Desc: 'پہچانیں کہ صورت حال جان لیوا، فوری، یا معمول کی ہے۔',
    step2Title: 'مقام شیئر کریں',
    step2Desc: 'ہمیں بتائیں کہ آپ آ رہے ہیں تاکہ ٹیم تیار رہے۔',
    step3Title: 'رجسٹریشن کروائیں',
    step3Desc: 'آمد پر ٹرائیج نرس فوری طور پر آپ کا جائزہ لے گی۔',

    servicesHeading: 'ہماری خدمات',

    contactHeading: 'رابطہ اور مقام',
    contactAddress: 'پتہ',
    contactPhone: 'ہنگامی اور استقبالیہ',
    contactMissingPhone: 'ہنگامی فون سیٹ نہیں — .env.local میں VITE_EMERGENCY_PHONE شامل کریں',
    contactMissingAddress: 'پتہ سیٹ نہیں — .env.local میں VITE_HOSPITAL_ADDRESS شامل کریں',
    contactMapPlaceholder: 'نقشہ ایمبیڈ — .env.local میں VITE_MAP_EMBED_URL شامل کریں',

    footerTerms: 'استعمال کی شرائط',
    footerPrivacy: 'رازداری کی پالیسی',
    footerDisclaimer: 'طبی دستبرداری',
    footerStaffLogin: 'عملہ لاگ ان',
    footerCopyright: '© {year} ارندھتی انسٹی ٹیوٹ آف میڈیکل سائنسز اینڈ ہاسپٹل',

    emergencyTitle: 'ہنگامی خدمات',
    emergencyCallNow: 'ابھی کال کریں',
    emergencyAvailable: '24 × 7 · سال کے 365 دن',
    emergencyStaffLink: 'عملہ — کمانڈ سینٹر جائیں ←',
  },
};

/** All locale options in display order */
export const LOCALE_OPTIONS: { value: Locale; label: string; dir: 'ltr' | 'rtl' }[] = [
  { value: 'en', label: 'English', dir: 'ltr' },
  { value: 'te', label: 'తెలుగు',  dir: 'ltr' },
  { value: 'hi', label: 'हिंदी',   dir: 'ltr' },
  { value: 'ta', label: 'தமிழ்',   dir: 'ltr' },
  { value: 'ur', label: 'اردو',    dir: 'rtl' },
];
