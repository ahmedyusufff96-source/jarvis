// Legal / wellness copy shown at first run and in Settings.
export const DISCLAIMER_TITLE = 'Wellness guidance, not medical advice';

export const DISCLAIMER_POINTS = [
  'Ascension is a general wellness and education app. It is not a medical device and does not diagnose, treat or prevent any condition.',
  'Nothing in the app is medical advice. Talk to a doctor, dermatologist or registered dietitian before changing your diet, training or skincare if you have a health condition, take medication, or are unsure.',
  'Stop any activity that causes pain, dizziness or chest discomfort and seek medical help.',
  'Numbers like calorie and protein estimates are rough guides with safety floors — not prescriptions.',
  'If you are struggling with how you feel about your body, eating or mood, the Support screen (shield icon, top right on every screen) lists people who can help.',
];

export const PRINCIPLES = [
  { icon: 'eyeOff', title: 'No scores. Ever.', body: 'No attractiveness rating, no ranking, no comparing you to anyone. Just a private, descriptive starting point.' },
  { icon: 'lock', title: 'Your photos stay yours', body: 'Optional, private, never analysed. Keep them on this phone only, or in a locked cloud folder only you can open.' },
  { icon: 'heart', title: 'Health first', body: 'Evidence-based basics within mainstream safe ranges. No crash diets, no shortcuts that cost your health.' },
  { icon: 'snow', title: 'Streaks that forgive', body: 'Grace days, streak freezes, and a streak that eases off instead of resetting. Bad weeks are part of it.' },
] as const;
