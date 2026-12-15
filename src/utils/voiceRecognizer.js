/**
 * Robust Voice Distress Recognition Engine using Browser Web Speech API
 * Direct access to SpeechRecognition without audio driver locking or getUserMedia conflicts.
 * Supports live transcript feedback, spelled-out keyword matching, and multi-alternative keyword matching.
 */

export const DEFAULT_DISTRESS_KEYWORDS = [
  'help',
  'help me',
  'rescue',
  'save me',
  'emergency',
  'sos',
  'need help'
];

export class VoiceDistressRecognizer {
  constructor(options = {}) {
    this.keywords = options.keywords || DEFAULT_DISTRESS_KEYWORDS;
    this.onKeywordDetected = options.onKeywordDetected || (() => {});
    this.onStatusChange = options.onStatusChange || (() => {});
    this.onLiveSpeech = options.onLiveSpeech || (() => {});
    this.onVolumeLevel = options.onVolumeLevel || (() => {});
    this.onError = options.onError || (() => {});

    this.recognition = null;
    this.isListening = false;
    this.isSpeechActive = false;
    this.lastTriggerTime = 0;
    this.lastSessionEndTime = 0;
    this.cooldownPeriodMs = 3000; // 3 seconds debounce for responsive testing
    this.restartTimer = null;

    this.isSupported = typeof window !== 'undefined' && Boolean(
      window.SpeechRecognition || window.webkitSpeechRecognition
    );
  }

  setKeywords(newKeywords) {
    if (Array.isArray(newKeywords)) {
      this.keywords = newKeywords.map(k => k.trim().toLowerCase()).filter(Boolean);
    }
  }

  normalizePhrase(text) {
    if (!text || typeof text !== 'string') return '';
    return text
      .toLowerCase()
      .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Matches speech against configured distress keywords.
   * Handles:
   * 1. Direct phrases: "help", "emergency", "save me", "sos"
   * 2. Natural speech with filler words: "please help me now"
   * 3. Spelled-out letters: "h e l p", "s o s", "e m e r g e n c y"
   * 4. Punctuation variations: "S.O.S.", "help!"
   * 5. Multilingual keywords & phonetic variants: Telugu, Hindi, Tamil
   */
  matchesDistressKeyword(phrase) {
    if (!phrase || typeof phrase !== 'string') return { matched: false, keyword: null };

    const clean = this.normalizePhrase(phrase);
    if (!clean) return { matched: false, keyword: null };

    // Compact phrase without any spaces (e.g., "h e l p" -> "help", "s o s" -> "sos")
    const compactPhrase = clean.replace(/\s+/g, '');
    const words = clean.split(' ').filter(Boolean);

    // Phonetic & spelling aliases for resilient matching of distress phrases (English, Telugu, Hindi, Tamil)
    const phoneticAliases = {
      'help': [
        'help', 'h e l p', 'please help', 'help please', 'helping',
        'హెల్ప్', 'సహాయం', 'కాపాడండి', 'sahayam', 'kapadandi',
        'मदद', 'बचाओ', 'हेल्प', 'madad', 'bachao',
        'உதவி', 'காப்பாற்றுங்கள்', 'ஹெல்ப்', 'udhavi'
      ],
      'help me': [
        'help me', 'help-me', 'help me please', 'please help me', 'h e l p m e', 'helpme', 'help', 'h e l p',
        'హెల్ప్', 'సహాయం', 'కాపాడండి', 'sahayam', 'kapadandi',
        'मदद', 'बचाओ', 'हेल्प', 'madad', 'bachao',
        'உதவி', 'காப்பாற்றுங்கள்', 'ஹెல்ப்', 'udhavi'
      ],
      'rescue': ['rescue', 'rescue me', 'r e s c u e', 'please rescue'],
      'save me': ['save me', 'saveme', 's a v e m e', 'please save me', 'save', 'save us'],
      'emergency': [
        'emergency', 'e m e r g e n c y', 'emergencies', 'danger',
        'ఎమర్జెన్సీ', 'इमरजेंसी', 'எமர்ஜென்சி'
      ],
      'sos': ['sos', 's o s', 's.o.s', 's-o-s', 'es o es'],
      'need help': ['need help', 'i need help', 'need help please', 'ineedhelp']
    };

    const sortedKeywords = [...this.keywords].sort((a, b) => b.length - a.length);

    // Pass 1: Direct full, substring, and token matches (prioritizing specific phrases)
    for (const kw of sortedKeywords) {
      const cleanKw = this.normalizePhrase(kw);
      if (!cleanKw) continue;

      if (clean === cleanKw) {
        return { matched: true, keyword: kw };
      }

      if (clean.includes(cleanKw)) {
        return { matched: true, keyword: kw };
      }

      if (words.includes(cleanKw)) {
        return { matched: true, keyword: kw };
      }
    }

    // Pass 2: Phonetic, spelled-out, and alias variations
    for (const kw of sortedKeywords) {
      const cleanKw = this.normalizePhrase(kw);
      if (!cleanKw) continue;
      const compactKw = cleanKw.replace(/\s+/g, '');

      // Spelled-out letter match (removes spaces, e.g. "h e l p" -> "help", "s o s" -> "sos")
      if (compactKw.length >= 3 && compactPhrase.includes(compactKw)) {
        return { matched: true, keyword: kw };
      }

      // Check alias variations
      const aliases = phoneticAliases[cleanKw] || [];
      for (const alias of aliases) {
        const compactAlias = alias.replace(/\s+/g, '');
        if (
          clean.includes(alias) ||
          compactPhrase.includes(compactAlias) ||
          words.includes(alias)
        ) {
          return { matched: true, keyword: kw };
        }
      }

      // Word stem/prefix match for single-word keywords (e.g. "helping" -> "help")
      if (cleanKw.length >= 4 && !cleanKw.includes(' ')) {
        if (words.some(w => w.startsWith(cleanKw))) {
          return { matched: true, keyword: kw };
        }
      }
    }

    return { matched: false, keyword: null };
  }

  cleanUpRecognition() {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }

    if (this.recognition) {
      try {
        const oldRec = this.recognition;
        this.recognition = null;
        oldRec.onstart = null;
        oldRec.onaudiostart = null;
        oldRec.onsoundstart = null;
        oldRec.onspeechstart = null;
        oldRec.onspeechend = null;
        oldRec.onresult = null;
        oldRec.onerror = null;
        oldRec.onend = null;
        oldRec.abort();
      } catch (e) {}
    }
    this.isSpeechActive = false;
  }

  // Start speech recognition session
  triggerSpeechSession() {
    if (!this.isListening) return;
    const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) return;

    this.cleanUpRecognition();

    try {
      this.isSpeechActive = true;
      const recognition = new SpeechRec();
      this.recognition = recognition;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;

      // Use user's selected language or default to en-IN for optimal Indian accent recognition
      const savedVoiceLang = typeof localStorage !== 'undefined' ? localStorage.getItem('safepulse_voice_lang') : null;
      recognition.lang = savedVoiceLang || 'en-IN';

      recognition.onstart = () => {
        if (this.recognition === recognition && this.isListening) {
          this.onStatusChange('listening');
          this.onError(null);
        }
      };

      recognition.onaudiostart = () => {
        if (this.recognition === recognition) {
          this.onVolumeLevel(0.4);
        }
      };

      recognition.onsoundstart = () => {
        if (this.recognition === recognition) {
          this.onVolumeLevel(0.7);
        }
      };

      recognition.onspeechstart = () => {
        if (this.recognition === recognition) {
          this.onVolumeLevel(0.9);
        }
      };

      recognition.onspeechend = () => {
        if (this.recognition === recognition) {
          this.onVolumeLevel(0.15);
        }
      };

      recognition.onresult = (event) => {
        if (this.recognition !== recognition) return;

        let latestTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const transcript = res[0].transcript;
          if (transcript) {
            latestTranscript = transcript;
          }

          let match = this.matchesDistressKeyword(transcript);

          if (!match.matched && res.length > 1) {
            for (let alt = 1; alt < res.length; alt++) {
              const altMatch = this.matchesDistressKeyword(res[alt].transcript);
              if (altMatch.matched) {
                match = altMatch;
                break;
              }
            }
          }

          if (match.matched) {
            const now = Date.now();
            if (now - this.lastTriggerTime > this.cooldownPeriodMs) {
              this.lastTriggerTime = now;
              this.onKeywordDetected({
                keyword: match.keyword,
                confidence: parseFloat((res[0].confidence || 0.96).toFixed(2)),
                timestamp: now,
                transcript: transcript.trim()
              });
            }
            break;
          }
        }

        if (latestTranscript) {
          this.onLiveSpeech(latestTranscript.trim());
        }
      };

      recognition.onerror = (event) => {
        if (this.recognition !== recognition) return;

        if (event.error === 'no-speech' || event.error === 'aborted') {
          return;
        }

        console.warn('Speech recognition notice:', event.error);
        if (event.error === 'not-allowed') {
          this.isListening = false;
          this.cleanUpRecognition();
          this.onError('Microphone access blocked. Please allow microphone permission in browser settings.');
          this.onStatusChange('denied');
        }
      };

      recognition.onend = () => {
        this.isSpeechActive = false;
        this.lastSessionEndTime = Date.now();
        if (this.recognition !== recognition) return;

        // Auto-restart recognition to keep continuous listening active
        if (this.isListening) {
          this.restartTimer = setTimeout(() => {
            if (this.isListening && !this.isSpeechActive) {
              this.triggerSpeechSession();
            }
          }, 350);
        } else {
          this.onStatusChange('idle');
          this.onVolumeLevel(0);
        }
      };

      recognition.start();

    } catch (err) {
      this.isSpeechActive = false;
      if (err.name !== 'InvalidStateError') {
        console.warn('Speech engine start notice:', err);
      }
      if (this.isListening) {
        this.restartTimer = setTimeout(() => {
          if (this.isListening) this.triggerSpeechSession();
        }, 1000);
      }
    }
  }

  async startListening() {
    this.isListening = true;
    this.cleanUpRecognition();

    // 1. Check secure context for mobile/LAN
    const isInsecureRemote = typeof window !== 'undefined' && !window.isSecureContext &&
      window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';

    if (isInsecureRemote) {
      this.isListening = false;
      this.onError('Mobile browsers strictly block microphone access on plain HTTP. Please open our secure HTTPS link: https://safepulse-web-app.web.app');
      this.onStatusChange('denied');
      return;
    }

    const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      this.isListening = false;
      this.onError('Speech Recognition is not supported on this browser. Please use Google Chrome.');
      this.onStatusChange('unsupported');
      return;
    }

    // 2. Directly start speech recognition session (Zero mic conflicts, Zero background recorder locking)
    this.triggerSpeechSession();
  }

  stopListening() {
    this.isListening = false;
    this.isSpeechActive = false;
    this.cleanUpRecognition();

    this.onVolumeLevel(0);
    this.onLiveSpeech('');
    this.onStatusChange('idle');
  }
}
