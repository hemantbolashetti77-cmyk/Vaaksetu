/** Urgency categories assigned to every patient symptom check. */
export type UrgencyLevel = 'low' | 'moderate' | 'high' | 'emergency';

/** Result returned after analyzing a patient's spoken or typed symptoms. */
export interface TriageAnalysis {
  response: string;
  symptoms: string;
  urgency: UrgencyLevel;
  conditionLabel: string;
}

interface TriageRule {
  keywords: string[];
  conditionLabel: string;
  urgency: UrgencyLevel;
  symptoms: string;
  enResponse: string;
  hiResponse: string;
}

// Ordered list of clinical triage rules (most urgent red-flag checks come first).
// Each rule matches English, Hinglish (Romanized Hindi), and Devanagari Hindi phrases.
const TRIAGE_RULES: TriageRule[] = [
  {
    keywords: [
      'chest pain', 'chest tightness', 'cannot breathe', 'difficulty breathing', 'shortness of breath',
      'unconscious', 'faint', 'seizure', 'heavy bleeding', 'stroke', 'paralysis', 'slurred speech',
      'saans', 'seene mein dard', 'behosh', 'सीने में दर्द', 'सांस', 'बेहोश',
    ],
    conditionLabel: 'Urgent Red-Flag Symptoms',
    urgency: 'emergency',
    symptoms: 'Chest pain / Breathing distress / Red flag',
    enResponse:
      '**URGENT MEDICAL ALERT**: The symptoms described may indicate a serious medical emergency.\n\nImmediate actions:\n- Call **108 / 112** or transport the patient to the nearest Emergency Department immediately\n- Keep the patient seated upright or resting calmly; do not give food or water if drowsy\n- Monitor pulse, breathing, and consciousness continuously\n\n> **Emergency Referral Required**: Do not wait for symptoms to subside.',
    hiResponse:
      '**आपातकालीन चिकित्सा चेतावनी**: बताए गए लक्षण गंभीर स्थिति का संकेत हो सकते हैं।\n\nतुरंत करने योग्य कदम:\n- तुरंत **108 / 112** पर कॉल करें या मरीज को नजदीकी इमरजेंसी/अस्पताल ले जाएं\n- मरीज को आरामदायक स्थिति में बैठाएं या लिटाएं; बेहोशी में कुछ खाने-पीने को न दें\n- नाड़ी, सांस और होश पर लगातार नजर रखें\n\n> **तत्काल रेफरल आवश्यक**: लक्षणों के कम होने का इंतजार न करें।',
  },
  {
    keywords: [
      'pregnant', 'pregnancy', 'bleeding in pregnancy', 'labor', 'labour', 'swollen feet pregnant',
      'garbh', 'garbhvati', 'delivery', 'गर्भवती', 'प्रसव',
    ],
    conditionLabel: 'Maternal / ANC Care Check',
    urgency: 'high',
    symptoms: 'Pregnancy / Maternal health check',
    enResponse:
      'This consultation relates to **maternal / antenatal care**, which requires attentive monitoring.\n\nClinical checklist & guidance:\n- Check blood pressure, hemoglobin (anemia signs), and fetal movement\n- Ensure regular **IFA (Iron Folic Acid)** and calcium supplementation\n- Watch for danger signs: vaginal bleeding, severe headache, blurred vision, or swelling of face/hands\n\n> **Referral Advice**: Arrange a prompt evaluation with an **OB/GYN or Medical Officer** today if any warning signs are present.',
    hiResponse:
      'यह जानकारी **मातृ एवं गर्भावस्था देखभाल (ANC)** से जुड़ी है, जिसमें विशेष निगरानी जरूरी है।\n\nचिकित्सा जांच बिंदु:\n- रक्तचाप (BP), हीमोग्लोबिन (एनीमिया के लक्षण) और शिशु की हलचल की जांच करें\n- नियमित **आयरन-फोलिक एसिड (IFA)** और कैल्शियम की गोलियां सुनिश्चित करें\n- खतरे के संकेत देखें: रक्तस्राव, तेज सिरदर्द, धुंधला दिखना, या चेहरे/हाथों में सूजन\n\n> **रेफरल सलाह**: कोई भी खतरे का संकेत होने पर तुरंत **चिकित्सक / अस्पताल** से संपर्क करें।',
  },
  {
    keywords: [
      'fever', 'high temperature', 'chills', 'malaria', 'dengue', 'typhoid', 'shivering',
      'bukhar', 'bukhaar', 'tez bukhar', 'thand lagna', 'बुखार', 'तेज बुखार', 'ठंड',
    ],
    conditionLabel: 'Febrile Illness / Fever Evaluation',
    urgency: 'moderate',
    symptoms: 'Fever, chills / body ache',
    enResponse:
      'The symptoms suggest a **febrile illness (fever)**, which can result from viral infection, malaria, dengue, or bacterial infection.\n\nRecommended care:\n- Record body temperature and duration (if > 2 days, perform **malaria/dengue screening** at a clinic)\n- Encourage plenty of clean fluids, ORS, and light nutritious food\n- Tepid water sponging if temperature is high; consult a doctor for antipyretic dosing\n\n> **Consult a Doctor** immediately if fever lasts over 48 hours, or if accompanied by rash, persistent vomiting, or extreme drowsiness.',
    hiResponse:
      'ये लक्षण **बुखार (Febrile Illness)** की ओर इशारा करते हैं, जो वायरल, मलेरिया या डेंगू के कारण हो सकता है।\n\nसुझाई गई देखभाल:\n- तापमान और अवधि नोट करें; यदि बुखार 2 दिन से अधिक है तो **मलेरिया / डेंगू रक्त जांच** कराएं\n- पर्याप्त पानी, ORS और हल्का पौष्टिक भोजन दें\n- तेज बुखार में गुनगुने पानी की पट्टी करें और डॉक्टर के निर्देशानुसार दवा दें\n\n> **डॉक्टर से मिलें** यदि बुखार 48 घंटे से अधिक रहे, शरीर पर दाने आएं या लगातार उल्टी हो।',
  },
  {
    keywords: [
      'headache', 'migraine', 'head pain', 'dizzy', 'dizziness', 'vertigo',
      'sir dard', 'sar dard', 'chakkar', 'सिर दर्द', 'सिरदर्द', 'चक्कर',
    ],
    conditionLabel: 'Headache / Dizziness Assessment',
    urgency: 'low',
    symptoms: 'Headache, dizziness',
    enResponse:
      'Based on your description, this aligns with **tension-type headache or mild dehydration/fatigue**.\n\nRecommended care:\n- Ensure adequate hydration (water or ORS) and rest in a quiet, dimly lit space\n- Check blood pressure if dizziness or recurring headaches are present\n- Reduce prolonged screen glare or bright sun exposure\n\n> **Important**: Seek urgent medical care if headache is sudden and severe, or accompanied by fever, stiff neck, vomiting, or blurred vision.',
    hiResponse:
      'बताए गए लक्षण **तनाव जनित सिरदर्द, पानी की कमी या थकान** से जुड़े हो सकते हैं।\n\nसुझाई गई देखभाल:\n- पर्याप्त पानी या ORS पिएं और शांत, कम रोशनी वाले स्थान पर आराम करें\n- चक्कर आने या बार-बार सिरदर्द होने पर रक्तचाप (BP) की जांच कराएं\n- तेज धूप या स्क्रीन से कुछ समय बचें\n\n> **महत्वपूर्ण**: यदि सिरदर्द अचानक बहुत तेज हो या साथ में बुखार, गर्दन में अकड़न, उल्टी या धुंधलापन हो तो तुरंत डॉक्टर को दिखाएं।',
  },
  {
    keywords: [
      'cough', 'cold', 'sore throat', 'runny nose', 'sputum', 'phlegm', 'tb', 'tuberculosis',
      'khansi', 'jukam', 'zukam', 'gala kharab', 'खांसी', 'जुकाम', 'गले में खराश',
    ],
    conditionLabel: 'Respiratory / Cough Evaluation',
    urgency: 'moderate',
    symptoms: 'Cough, cold / throat irritation',
    enResponse:
      'Your symptoms indicate an **upper respiratory infection or persistent cough**.\n\nRecommended care:\n- Warm water gargles, steam inhalation, and adequate hydration help soothe throat irritation\n- If cough has lasted **more than 2 weeks** with night sweats or weight loss, arrange **sputum testing** at a clinic\n- Wear a mask around infants and elderly family members\n\n> **Seek medical care** if breathing becomes fast/difficult or fever stays high.',
    hiResponse:
      'लक्षण **श्वसन तंत्र के संक्रमण या खांसी-जुकाम** की ओर संकेत करते हैं।\n\nसुझाई गई देखभाल:\n- गुनगुने पानी से गरारे करें, भाप लें और पर्याप्त तरल पदार्थ पिएं\n- यदि खांसी **2 सप्ताह से अधिक** से है (या वजन घट रहा है / रात में पसीना आता है), तो नजदीकी क्लिनिक में **बलगम जांच** कराएं\n- छोटे बच्चों और बुजुर्गों के पास मास्क का उपयोग करें\n\n> **डॉक्टर को दिखाएं** यदि सांस लेने में कठिनाई हो या तेज बुखार बना रहे।',
  },
  {
    keywords: [
      'stomach', 'abdomen', 'diarrhea', 'diarrhoea', 'vomiting', 'nausea', 'acidity', 'burning', 'reflux', 'loose motion',
      'pet dard', 'ulti', 'dast', 'gas', 'jalan', 'पेट दर्द', 'दस्त', 'उल्टी', 'जलन',
    ],
    conditionLabel: 'Gastrointestinal / Dehydration Check',
    urgency: 'moderate',
    symptoms: 'Stomach discomfort / Acidity / GI symptoms',
    enResponse:
      'These symptoms point to **gastric irritation (acid reflux) or gastrointestinal upset**.\n\nRecommended care:\n- If loose motions or vomiting are present, start **ORS (Oral Rehydration Solution)** immediately after every episode\n- Eat small, bland meals (khichdi, banana, curd) and avoid spicy/fried foods\n- Maintain hand hygiene and clean drinking water\n\n> **Consult a physician** if there is blood in stool, inability to keep fluids down, sunken eyes, or severe abdominal pain.',
    hiResponse:
      'ये लक्षण **पेट की समस्या, एसिडिटी या दस्त/उल्टी** से जुड़े हो सकते हैं।\n\nसुझाई गई देखभाल:\n- दस्त या उल्टी होने पर तुरंत **ORS घोल** पिलाना शुरू करें\n- हल्का, सादा भोजन (खिचड़ी, केला, दही) लें और तला-भुना व मसालेदार भोजन टालें\n- साफ पीने के पानी और हाथ धोने का ध्यान रखें\n\n> **डॉक्टर से संपर्क करें** यदि मल में खून आए, पानी बिल्कुल न पच रहा हो या पेट में तेज दर्द हो।',
  },
  {
    keywords: [
      'knee', 'joint', 'ankle', 'swelling', 'back pain', 'sprain', 'fracture', 'injury', 'wound',
      'ghutne', 'jodon', 'sujan', 'chot', 'kamar dard', 'घुटने', 'सूजन', 'चोट', 'दर्द',
    ],
    conditionLabel: 'Musculoskeletal / Injury Care',
    urgency: 'low',
    symptoms: 'Joint pain, swelling / sprain',
    enResponse:
      'Your symptoms suggest a **joint strain, mild sprain, or musculoskeletal inflammation**.\n\nRecommended immediate care:\n- **R.I.C.E.** protocol: Rest the joint, apply Ice wrapped in cloth for 15–20 mins, gentle Compression, and Elevation\n- Avoid heavy lifting or putting full weight on a swollen limb\n- Clean any open skin wounds with clean water/antiseptic\n\n> **Consult a doctor** if the person cannot bear weight, deformity is visible, or swelling worsens after 24 hours.',
    hiResponse:
      'ये लक्षण **जोड़ों में खिंचाव, मोच या सूजन** का संकेत देते हैं।\n\nप्राथमिक देखभाल:\n- प्रभावित हिस्से को आराम दें, सूजन पर कपड़े में लपेटकर बर्फ से 15–20 मिनट सिकाई करें और पैर/हाथ को थोड़ा ऊंचा रखें\n- भारी वजन उठाने या सूजन वाले पैर पर जोर डालने से बचें\n- यदि खुला घाव है तो साफ पानी व एंटीसेप्टिक से धोएं\n\n> **डॉक्टर को दिखाएं** यदि वजन न रखा जा सके, हड्डी टेढ़ी दिखे या 24 घंटे में सूजन बढ़े।',
  },
];

/**
 * Checks the patient's text against our clinical rules and returns:
 * - an urgency level (low / moderate / high / emergency)
 * - short symptom tags for the record card
 * - structured guidance in Hindi or English
 */
export function analyzeSymptoms(inputText: string, language = 'en-IN'): TriageAnalysis {
  const normalized = inputText.toLowerCase().trim();
  const isHindi = language.startsWith('hi');

  // Return the first matching high-priority rule
  for (const rule of TRIAGE_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return {
        conditionLabel: rule.conditionLabel,
        urgency: rule.urgency,
        symptoms: rule.symptoms,
        response: isHindi ? rule.hiResponse : rule.enResponse,
      };
    }
  }

  // Fallback response when no specific keyword matches
  const snippet = inputText.trim().slice(0, 70);
  return {
    conditionLabel: 'General Health Consultation',
    urgency: 'low',
    symptoms: snippet || 'General symptoms',
    response: isHindi
      ? `आपके द्वारा बताए गए लक्षण ("${snippet}") को दर्ज कर लिया गया है।\n\nसामान्य स्वास्थ्य सलाह:\n- लक्षण कितने दिनों से हैं और क्या बुखार, दर्द या कमजोरी भी है, इसे नोट करें\n- पर्याप्त पानी पिएं, आराम करें और यदि मरीज पहले से कोई दवा ले रहा है तो उसकी जानकारी रखें\n- नजदीकी **हेल्थ सेंटर / क्लिनिक** में नियमित जांच कराएं\n\n> **नोट**: यह जानकारी केवल प्रारंभिक मार्गदर्शन के लिए है; सटीक निदान के लिए डॉक्टर की सलाह लें।`
      : `Thank you for sharing these symptoms ("${snippet}").\n\nRecommended follow-up:\n- Note symptom onset, severity, and any associated fever, appetite loss, or fatigue\n- Check basic vitals if available (temperature, pulse, blood pressure) and ensure good hydration and rest\n- Schedule a routine check-up at the nearest **Health Center / Clinic** if symptoms persist beyond 48 hours\n\n> **Note**: This guidance supports primary screening and does not replace a physician's diagnosis.`,
  };
}
