import test from 'node:test';
import assert from 'node:assert/strict';
import { VoiceDistressRecognizer, DEFAULT_DISTRESS_KEYWORDS } from '../src/utils/voiceRecognizer.js';

test('VoiceDistressRecognizer - normalizes phrases and strips punctuation', () => {
  const recognizer = new VoiceDistressRecognizer();
  
  assert.equal(recognizer.normalizePhrase('  HELP ME!  '), 'help me');
  assert.equal(recognizer.normalizePhrase('Save Me, please!'), 'save me please');
  assert.equal(recognizer.normalizePhrase('I need help...'), 'i need help');
});

test('VoiceDistressRecognizer - matches distress keywords accurately', () => {
  const recognizer = new VoiceDistressRecognizer({ keywords: DEFAULT_DISTRESS_KEYWORDS });

  const exactMatch = recognizer.matchesDistressKeyword('help me');
  assert.equal(exactMatch.matched, true);
  assert.equal(exactMatch.keyword, 'help me');

  const sentenceMatch = recognizer.matchesDistressKeyword('Please somebody rescue me quickly');
  assert.equal(sentenceMatch.matched, true);
  assert.equal(sentenceMatch.keyword, 'rescue');

  const saveMeMatch = recognizer.matchesDistressKeyword('Save me, please!');
  assert.equal(saveMeMatch.matched, true);
  assert.equal(saveMeMatch.keyword, 'save me');

  const emergencyMatch = recognizer.matchesDistressKeyword('This is an emergency!');
  assert.equal(emergencyMatch.matched, true);
  assert.equal(emergencyMatch.keyword, 'emergency');

  const needHelpMatch = recognizer.matchesDistressKeyword('I need help!');
  assert.equal(needHelpMatch.matched, true);
  assert.equal(needHelpMatch.keyword, 'need help');

  const helpMatch = recognizer.matchesDistressKeyword('Help!');
  assert.equal(helpMatch.matched, true);
  assert.equal(helpMatch.keyword, 'help');

  const sosMatch = recognizer.matchesDistressKeyword('S.O.S.');
  assert.equal(sosMatch.matched, true);
  assert.equal(sosMatch.keyword, 'sos');

  const falseMatch = recognizer.matchesDistressKeyword('Good morning, how are you today?');
  assert.equal(falseMatch.matched, false);
});
