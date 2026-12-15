import { en } from './en.js';
import { te } from './te.js';
import { hi } from './hi.js';
import { ta } from './ta.js';

export const LANGUAGES = [
  { id: 'en', name: '• English', native: 'English', voiceLang: 'en-US' },
  { id: 'te', name: '• Telugu', native: 'తెలుగు', voiceLang: 'te-IN' },
  { id: 'hi', name: '• Hindi', native: 'हिंदी', voiceLang: 'hi-IN' },
  { id: 'ta', name: '• Tamil', native: 'தமிழ்', voiceLang: 'ta-IN' }
];

export const TRANSLATIONS = {
  en,
  te,
  hi,
  ta
};

export { en, te, hi, ta };
