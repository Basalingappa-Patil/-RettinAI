const express = require('express');
const axios = require('axios');
const { protect } = require('../middleware/auth');

const router = express.Router();

// ── Medical knowledge base ─────────────────────────────────────────────────────
const CONDITION_INFO = {
  CNV: {
    full_name:   'Choroidal Neovascularization',
    description: 'CNV is the abnormal growth of new blood vessels beneath the retina. These vessels are fragile and can leak fluid or blood, causing rapid and severe vision loss if untreated.',
    symptoms:    ['Sudden blurry or distorted central vision', 'Dark or blank spots in central vision', 'Straight lines appearing wavy or bent', 'Decreased color perception', 'Rapid vision changes'],
    precautions: ['Seek immediate ophthalmologist evaluation — this is urgent', 'Anti-VEGF injections (Ranibizumab, Bevacizumab) may be required', 'Avoid smoking — it accelerates progression significantly', 'Monitor with Amsler grid daily — report any changes', 'Protect eyes from UV with quality sunglasses', 'Follow-up appointments every 4–6 weeks initially', 'Control blood pressure and cholesterol levels'],
    treatment:   'Anti-VEGF injections are the primary treatment, injected directly into the eye to stop abnormal vessel growth. Photodynamic therapy may also be used. Early treatment is critical.',
    urgency:     'HIGH',
    color:       '#f87171',
  },
  DME: {
    full_name:   'Diabetic Macular Edema',
    description: 'DME is fluid accumulation in the macula (central retina) caused by diabetic retinopathy. High blood sugar damages retinal blood vessels, making them leak fluid.',
    symptoms:    ['Blurry or wavy central vision', 'Colors appearing faded or washed out', 'Difficulty reading fine print', 'Fluctuating vision (changes with blood sugar)', 'Darkened central field'],
    precautions: ['Maintain strict blood glucose control (HbA1c < 7%)', 'Control blood pressure (target < 130/80 mmHg)', 'Control cholesterol — use statins if advised', 'Regular dilated eye exams every 6 months', 'Anti-VEGF therapy or laser treatment may be needed', 'Avoid smoking and excessive alcohol', 'Maintain a healthy weight and exercise regularly'],
    treatment:   'Anti-VEGF injections, corticosteroid injections, or focal laser photocoagulation. Managing underlying diabetes is essential for treatment effectiveness.',
    urgency:     'HIGH',
    color:       '#fbbf24',
  },
  DRUSEN: {
    full_name:   'Drusen Deposits (Early AMD)',
    description: 'Drusen are small yellowish deposits of cellular waste that accumulate under the retina. They indicate early Age-Related Macular Degeneration (AMD). Most people with small drusen maintain good vision.',
    symptoms:    ['Mild blurring at reading distance', 'Need for brighter light when reading', 'Slightly reduced contrast sensitivity', 'Often completely asymptomatic in early stages', 'Occasional difficulty in dim lighting'],
    precautions: ['Annual dilated eye exams — monitor for progression', 'AREDS2 supplements (Vitamins C, E, Zinc, Lutein, Zeaxanthin) — consult doctor first', 'Eat a diet rich in leafy greens, carrots, and omega-3 fish', 'Protect eyes from UV with sunglasses and hats', 'Avoid smoking — it doubles the risk of AMD progression', 'Monitor with Amsler grid weekly at home', 'Maintain healthy blood pressure'],
    treatment:   'No direct treatment for drusen, but AREDS2 supplements can slow progression in intermediate AMD. Lifestyle changes are crucial. If AMD progresses to wet AMD, anti-VEGF treatment applies.',
    urgency:     'MODERATE',
    color:       '#a78bfa',
  },
  NORMAL: {
    full_name:   'Normal Retina',
    description: 'Your retinal scan shows no pathological changes. The retina appears healthy with no detectable signs of CNV, DME, or drusen deposits. Maintaining this is excellent for long-term vision health.',
    symptoms:    [],
    precautions: ['Continue annual dilated eye exams — early detection is key', 'Maintain a balanced diet rich in vitamins A, C, E, and zinc', 'Wear UV-protective sunglasses and a hat outdoors', 'Follow the 20-20-20 rule: every 20 min, look 20 feet away for 20 sec', 'Stay well hydrated — supports overall eye health', 'Avoid prolonged screen time without breaks', 'Get enough sleep — eyes repair during sleep', 'Control blood pressure and blood sugar proactively'],
    treatment:   'No treatment needed. Focus on preventive care and routine monitoring.',
    urgency:     'LOW',
    color:       '#4ade80',
  },
};

const GENERAL_RESPONSES = {
  greeting:    ['Hello! I\'m the RetinaScan AI Assistant 👁️\n\nI can help you with:\n• Understanding retinal conditions (CNV, DME, Drusen, Normal)\n• Precautions and lifestyle recommendations\n• Interpreting your scan results\n• General eye health and care tips\n\nHow can I help you today?'],
  thanks:      ['You\'re very welcome! 😊 Feel free to ask any other questions about your eye health. Remember, regular check-ups are the best investment in your vision!', 'Happy to help! Always follow up with your ophthalmologist for personalized advice. Take care of your eyes! 👁️'],
  bye:         ['Goodbye! 👋 Remember to schedule your regular eye exams and take care of your vision. See you next time!'],
  help:        ['I can help you with:\n\n• **Retinal conditions** — CNV, DME, Drusen, Normal retina\n• **Symptoms** — What to watch out for\n• **Precautions** — Lifestyle and diet changes\n• **Treatments** — General treatment information\n• **Eye health tips** — Diet, screen use, UV protection\n• **Scan results** — Understanding your AI diagnosis\n\nJust ask me anything! For example: "What is CNV?" or "What foods are good for my eyes?"'],
  doctor:      ['While I provide educational information, please consult a qualified **ophthalmologist or retinal specialist** for proper diagnosis and treatment. Your vision is irreplaceable!\n\n📍 Find a retinal specialist near you through ophthalmology associations in your country.'],
  scan:        ['To analyze a new scan:\n1. Go to **New Scan** in the sidebar\n2. Upload your OCT retinal scan image (JPG or PNG)\n3. Click **Run AI Analysis**\n4. View your results with confidence scores\n\nOur VGG16 model detects CNV, DME, Drusen, and Normal retinas. Results appear in under 2 seconds!'],
  blink:       ['**Blink Health Tips 👁️**\n\nPeople naturally blink 15–20 times per minute, but this drops to 5–7 times when using screens!\n\n• Follow the **20-20-20 rule**: Every 20 minutes, look at something 20 feet away for 20 seconds\n• Consciously blink fully and slowly\n• Use artificial tear drops if your eyes feel dry\n• Adjust your screen position — top of screen should be at eye level\n• Enable blue light filters on your devices\n• The Eye Blink Monitor feature in this app can help remind you!'],
  screen:      ['**Digital Eye Strain Prevention 💻**\n\nProlonged screen use causes Computer Vision Syndrome. Here\'s how to protect your eyes:\n\n• **20-20-20 Rule** — Every 20 min, look 20 feet away for 20 sec\n• Adjust screen brightness to match your environment\n• Enable **night mode** and blue light filter\n• Keep screen at arm\'s length (50–70 cm)\n• Position screen slightly below eye level\n• Use an anti-glare screen protector\n• Blink frequently — aim for 15–20 blinks per minute\n• Take proper breaks every 1–2 hours'],
  diet:        ['**Eye-Healthy Foods 🥗**\n\nThese nutrients protect your retina and reduce disease risk:\n\n• **Lutein & Zeaxanthin** — Spinach, kale, eggs, corn (protects macula)\n• **Omega-3 Fatty Acids** — Salmon, sardines, walnuts (reduces AMD risk)\n• **Vitamin A** — Carrots, sweet potatoes, pumpkin (prevents night blindness)\n• **Vitamin C** — Citrus fruits, bell peppers, broccoli (antioxidant)\n• **Vitamin E** — Almonds, sunflower seeds, avocado (antioxidant)\n• **Zinc** — Oysters, beef, chickpeas, pumpkin seeds\n• **Anthocyanins** — Blueberries, blackberries (improves blood flow to eyes)\n\nStay hydrated and limit processed foods and sugar!'],
  exercise:    ['**Exercise & Eye Health 🏃**\n\nRegular physical activity significantly benefits your eyes:\n\n• Improves blood circulation to the optic nerve and retina\n• Reduces risk of glaucoma by lowering intraocular pressure\n• Lowers risk of diabetic retinopathy by controlling blood sugar\n• Reduces blood pressure — a key risk factor for eye disease\n\nAim for **30 minutes of moderate exercise** (walking, swimming, cycling) most days of the week.'],
  sleep:       ['**Sleep & Eye Health 😴**\n\nYour eyes need sleep to repair and refresh:\n\n• Eyes get essential nutrients and oxygen during sleep\n• 7–9 hours of sleep is recommended for adults\n• Sleep deprivation causes eye strain, twitching, and dryness\n• Avoid screens 1 hour before bed — blue light disrupts melatonin\n• If you experience eye pain or vision changes during sleep, see a doctor'],
  uv:          ['**UV Protection for Eyes ☀️**\n\nUV rays can damage your retina and increase disease risk:\n\n• Wear **100% UV-blocking sunglasses** (UVA and UVB protection)\n• Choose wraparound frames for maximum protection\n• Wear a wide-brimmed hat for added coverage\n• UV damage is cumulative — protect your eyes year-round\n• Cloudy days still transmit UV rays\n• Never look directly at the sun, especially during eclipses'],
  amsler:      ['**Using an Amsler Grid 🔲**\n\nThe Amsler grid is a simple home test to detect macular changes:\n\n1. Hold the grid at normal reading distance (30 cm)\n2. Cover one eye and focus on the center dot\n3. Note if any lines appear wavy, bent, missing, or blurry\n4. Repeat with the other eye\n5. If you notice any distortion — **contact your ophthalmologist immediately**\n\nTest each eye separately, once a week. It\'s especially important if you have AMD or have had retinal conditions.'],
  eyedrop:     ['**Eye Drops Guide 💧**\n\n**Lubricating (Artificial Tear) Drops:**\n• For dry eye relief — use as needed throughout the day\n• Preservative-free drops are best for frequent use (more than 4x/day)\n\n**Medicated Drops:**\n• Glaucoma drops — must be used exactly as prescribed\n• Antibiotic drops — complete the full course\n• Anti-allergy drops — for itchy, watery eyes due to allergies\n\nAlways wash hands before using drops. Tilt head back, pull lower eyelid down, and apply without touching the dropper tip to your eye.'],
  glasses:     ['**Glasses & Contact Lens Tips 👓**\n\n• Get your prescription updated every 1–2 years\n• Never share contact lenses — risk of serious eye infections\n• Remove contacts before sleeping (unless extended-wear type)\n• Clean contacts with proper solution — never water or saliva\n• Replace contact cases every 3 months\n• Anti-reflective coating on glasses reduces glare and strain\n• Blue-light blocking lenses may help with screen fatigue'],
  diabetes:    ['**Diabetes & Your Eyes 🩺**\n\nDiabetes is the leading cause of vision loss in working-age adults:\n\n• **Diabetic Retinopathy** — damages retinal blood vessels\n• **Diabetic Macular Edema (DME)** — fluid in the macula\n• **Risk increases** with poor blood sugar control and disease duration\n\n**Prevention:**\n• Keep HbA1c below 7% (ask your doctor)\n• Control blood pressure (< 130/80 mmHg)\n• Have dilated eye exams every year\n• Quit smoking — doubles progression risk\n• Exercise and maintain a healthy weight'],
  hypertension: ['**High Blood Pressure & Eye Health 💊**\n\nHypertension (high blood pressure) can cause:\n\n• **Hypertensive Retinopathy** — damaged blood vessels in the retina\n• Increased risk of retinal artery or vein occlusion (blockage)\n• Worsening of diabetic retinopathy and AMD\n\n**Recommendations:**\n• Target blood pressure: < 130/80 mmHg\n• Take prescribed medications consistently\n• Reduce sodium intake\n• Exercise regularly\n• Monitor blood pressure at home\n• Annual eye exams to check retinal vessels'],
  children:    ['**Children\'s Eye Health 👶**\n\n• First eye exam at 6 months, then age 3, then before starting school\n• Watch for: squinting, sitting too close to TV, rubbing eyes frequently\n• **Myopia (nearsightedness)** is increasing in children — limit screen time, encourage outdoor play\n• Amblyopia (lazy eye) — best treated before age 7\n• Strabismus (crossed eyes) — requires early treatment\n• Children rarely complain about vision problems — regular exams are crucial'],
  default:     [
    'I\'m here to help with eye health questions! 😊\n\nYou can ask me about:\n• **Conditions**: CNV, DME, Drusen deposits, Normal retina\n• **Symptoms** and what to watch for\n• **Precautions** and lifestyle tips\n• **Diet** for eye health\n• **Screen use** and digital eye strain\n• **UV protection** and glasses\n• **Diabetes or blood pressure** effects on eyes\n\nWhat would you like to know?',
    'That\'s an interesting question! For the most accurate answer about your specific situation, please consult your ophthalmologist.\n\nMeanwhile, I can tell you about:\n• Common retinal conditions detected by our AI\n• Eye health tips and precautions\n• How to understand your scan results\n\nWhat would you like to explore?',
  ],
};

function classifyQuery(message) {
  const m = message.toLowerCase();

  // Condition-specific
  if (m.includes('cnv') || m.includes('choroidal') || m.includes('neovascular')) return { type: 'condition', key: 'CNV' };
  if (m.includes('dme') || m.includes('diabetic macular') || m.includes('diabetic retino')) return { type: 'condition', key: 'DME' };
  if (m.includes('drusen') || (m.includes('amd') && !m.includes('sad')) || m.includes('macular degeneration') || m.includes('deposit')) return { type: 'condition', key: 'DRUSEN' };
  if ((m.includes('normal') && (m.includes('retina') || m.includes('result') || m.includes('scan')))) return { type: 'condition', key: 'NORMAL' };

  // Symptom/precaution/treatment queries
  if (m.includes('precaution') || m.includes('prevention') || m.includes('avoid') || m.includes('protect') || m.includes('lifestyle')) return { type: 'precautions' };
  if (m.includes('symptom') || m.includes('sign') || m.includes('feel') || m.includes('experience') || m.includes('notice')) return { type: 'symptoms' };
  if (m.includes('treatment') || m.includes('cure') || m.includes('therapy') || m.includes('medication') || m.includes('medicine') || m.includes('injection') || m.includes('surgery')) return { type: 'treatment' };

  // General categories
  if (m.match(/\b(hi|hello|hey|good morning|good afternoon|good evening|howdy)\b/)) return { type: 'general', key: 'greeting' };
  if (m.match(/\b(thanks|thank you|cheers|appreciate|grateful)\b/))                  return { type: 'general', key: 'thanks' };
  if (m.match(/\b(bye|goodbye|see you|exit|later|take care)\b/))                     return { type: 'general', key: 'bye' };
  if (m.match(/\b(help|what can you|capabilities|what do you|how do you)\b/))        return { type: 'general', key: 'help' };
  if (m.includes('doctor') || m.includes('specialist') || m.includes('ophthalmol') || m.includes('consult')) return { type: 'general', key: 'doctor' };
  if (m.includes('scan') || m.includes('upload') || m.includes('predict') || m.includes('analyze') || m.includes('analyse')) return { type: 'general', key: 'scan' };
  if (m.includes('blink') || m.includes('blink rate') || m.includes('blinking'))     return { type: 'general', key: 'blink' };
  if (m.includes('screen') || m.includes('computer') || m.includes('digital eye') || m.includes('monitor') || m.includes('phone') || m.includes('laptop')) return { type: 'general', key: 'screen' };
  if (m.includes('diet') || m.includes('food') || m.includes('nutrition') || m.includes('eat') || m.includes('vegetable') || m.includes('fruit') || m.includes('vitamin')) return { type: 'general', key: 'diet' };
  if (m.includes('exercise') || m.includes('workout') || m.includes('physical') || m.includes('fitness') || m.includes('walk') || m.includes('run') || m.includes('swim')) return { type: 'general', key: 'exercise' };
  if (m.includes('sleep') || m.includes('rest') || m.includes('tired') || m.includes('fatigue')) return { type: 'general', key: 'sleep' };
  if (m.includes('uv') || m.includes('sun') || m.includes('sunlight') || m.includes('sunglass') || m.includes('ultraviolet')) return { type: 'general', key: 'uv' };
  if (m.includes('amsler') || m.includes('grid') || m.includes('home test') || m.includes('self test')) return { type: 'general', key: 'amsler' };
  if (m.includes('eye drop') || m.includes('eyedrop') || m.includes('drop') || m.includes('lubricat') || m.includes('artificial tear') || m.includes('dry eye')) return { type: 'general', key: 'eyedrop' };
  if (m.includes('glasses') || m.includes('contact lens') || m.includes('spectacles') || m.includes('prescription') || m.includes('lens')) return { type: 'general', key: 'glasses' };
  if (m.includes('diabet') || m.includes('blood sugar') || m.includes('insulin') || m.includes('glucose')) return { type: 'general', key: 'diabetes' };
  if (m.includes('blood pressure') || m.includes('hypertens') || m.includes('bp') || m.includes('cardiovascular')) return { type: 'general', key: 'hypertension' };
  if (m.includes('child') || m.includes('kid') || m.includes('baby') || m.includes('infant') || m.includes('toddler') || m.includes('teen') || m.includes('myopia') || m.includes('nearsight')) return { type: 'general', key: 'children' };

  return { type: 'default' };
}

function buildResponse(query, lastCondition) {
  const { type, key } = query;

  if (type === 'condition') {
    const info = CONDITION_INFO[key];
    let text = `**${info.full_name}** (${key})\n\n${info.description}\n\n`;
    if (info.symptoms.length) {
      text += `**Common Symptoms:**\n${info.symptoms.map(s => `• ${s}`).join('\n')}\n\n`;
    }
    text += `**Precautions & Recommendations:**\n${info.precautions.map(p => `• ${p}`).join('\n')}\n\n`;
    text += `⚠️ **Urgency Level:** ${info.urgency}\n\n`;
    text += `_Always consult an ophthalmologist for a personalized treatment plan._`;
    return { text, condition: key };
  }

  // If user asks about symptoms/precautions/treatment after seeing a condition
  if ((type === 'symptoms' || type === 'precautions' || type === 'treatment') && lastCondition) {
    const info = CONDITION_INFO[lastCondition];
    if (type === 'symptoms' && info.symptoms.length) {
      return { text: `**Symptoms of ${info.full_name}:**\n\n${info.symptoms.map(s => `• ${s}`).join('\n')}\n\n_If you experience sudden vision changes, see an ophthalmologist immediately._` };
    }
    if (type === 'precautions') {
      return { text: `**Precautions for ${info.full_name}:**\n\n${info.precautions.map(p => `• ${p}`).join('\n')}\n\n_Lifestyle changes combined with medical treatment give the best outcomes._` };
    }
    if (type === 'treatment') {
      return { text: `**Treatment for ${info.full_name}:**\n\n${info.treatment}\n\n_Treatment plans are highly individualized. Consult a retinal specialist for your specific case._` };
    }
  }

  // If asking about symptoms/precautions/treatment without condition context — give general guidance
  if (type === 'symptoms') {
    return { text: 'Common eye symptoms that need attention:\n\n• **Sudden vision loss** — Emergency: see a doctor immediately\n• **Flashes of light** — Could indicate retinal detachment\n• **Floaters (new or increasing)** — Retinal concern\n• **Wavy or distorted lines** — Possible macular issue\n• **Blurry central vision** — Macular degeneration, DME, or other conditions\n• **Eye pain or redness** — Infection or inflammation\n\nWhich specific condition would you like to know about? (CNV, DME, Drusen, or Normal)' };
  }
  if (type === 'precautions') {
    return { text: 'General Eye Health Precautions:\n\n• Annual dilated eye exams — non-negotiable\n• Protect eyes from UV with quality sunglasses\n• Follow the 20-20-20 rule for screen use\n• Eat eye-healthy foods (leafy greens, omega-3, vitamins)\n• Control blood pressure, blood sugar, and cholesterol\n• Avoid smoking — it multiplies risk for nearly all eye diseases\n• Monitor with Amsler grid if you have retinal conditions\n\nAsk me about precautions for a specific condition: CNV, DME, or Drusen!' };
  }
  if (type === 'treatment') {
    return { text: 'Treatment approaches depend on the specific condition:\n\n• **CNV** — Anti-VEGF injections, photodynamic therapy\n• **DME** — Anti-VEGF injections, focal laser, corticosteroids\n• **Drusen (AMD)** — AREDS2 supplements, lifestyle changes, monitoring\n• **Normal** — Preventive care and routine check-ups\n\nAsk me about a specific condition for detailed treatment information!' };
  }

  if (type === 'general') {
    const responses = GENERAL_RESPONSES[key || 'default'];
    return { text: responses[Math.floor(Math.random() * responses.length)] };
  }

  const responses = GENERAL_RESPONSES.default;
  return { text: responses[Math.floor(Math.random() * responses.length)] };
}

// ── Real-time LLM (Google Gemini) with graceful rule-based fallback ─────────────
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash';

const SYSTEM_PROMPT = `You are "RetinaScan AI Assistant", a warm, knowledgeable medical assistant inside an OCT retinal-diagnosis web app.
You specialise in eye health and retinal disease (CNV, DME, Drusen, Normal retina, AMD, diabetic retinopathy, dry eye, glaucoma, digital eye strain) but you can also answer general questions helpfully.
Guidelines:
- Be clear and concise; prefer short paragraphs and "• " bullet points for lists.
- For medical topics give practical, accurate information and remind the user to consult a qualified ophthalmologist for diagnosis or treatment.
- Never invent a diagnosis from text alone. Do not give emergency instructions — urge professional/emergency care instead.
- Keep most replies under ~180 words unless the user explicitly asks for more detail.`;

async function callGemini(message, context) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null; // no key configured → caller uses the rule-based fallback

  const ctxNote = context?.last_condition
    ? `\n\n(Context: the user's most recent scan/topic was ${context.last_condition}.)`
    : '';

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${key}`;
  const { data } = await axios.post(
    url,
    {
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: message + ctxNote }] }],
      generationConfig: { temperature: 0.6, maxOutputTokens: 700 },
    },
    { timeout: 25000 }
  );

  const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('').trim();
  return text || null;
}

// ── POST /api/chatbot/message ──────────────────────────────────────────────────
router.post('/message', protect, async (req, res) => {
  const { message, context } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });

  // Rule-based classification still powers the anatomy-highlight + quick suggestions
  const query = classifyQuery(message);

  let llmText = null;
  try {
    llmText = await callGemini(message, context);
  } catch (err) {
    console.error('Gemini error:', err.response?.data?.error?.message || err.message);
  }

  const fallback = buildResponse(query, context?.last_condition);
  const detected = query.type === 'condition' ? query.key : (fallback.condition || null);

  res.json({
    response:       llmText || fallback.text,
    detected_class: detected,
    suggestions:    getSuggestions(query, detected, context?.last_condition),
    source:         llmText ? 'gemini' : 'fallback',
  });
});

function getSuggestions(query, detectedClass, lastCondition) {
  if (detectedClass) {
    return [
      `What are the symptoms of ${detectedClass}?`,
      `Precautions for ${detectedClass}`,
      `Treatment for ${detectedClass}`,
      'Eye health tips',
    ];
  }
  if (lastCondition) {
    return [
      `More about ${lastCondition}`,
      `Precautions for ${lastCondition}`,
      'Diet for eye health',
      'Eye health tips',
    ];
  }
  if (query.type === 'general' && query.key === 'greeting') {
    return ['What is CNV?', 'What is DME?', 'What are Drusen deposits?', 'Eye health tips'];
  }
  if (query.type === 'general' && query.key === 'diet') {
    return ['Exercise for eye health', 'UV protection tips', 'Screen eye strain', 'What is AMD?'];
  }
  if (query.type === 'general' && query.key === 'screen') {
    return ['Blink reminder tips', 'Diet for eyes', 'UV protection', 'Eye drops guide'];
  }
  return ['Tell me about CNV', 'Tell me about DME', 'Drusen precautions', 'Eye care diet tips'];
}

module.exports = router;
