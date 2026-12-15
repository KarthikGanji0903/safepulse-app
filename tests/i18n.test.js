import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, TRANSLATIONS, en, te, hi, ta } from '../src/context/translations/index.js';

test('i18n - all 4 required languages are registered', () => {
  const langIds = LANGUAGES.map(l => l.id);
  assert.deepEqual(langIds, ['en', 'te', 'hi', 'ta']);
  assert.ok(TRANSLATIONS.en);
  assert.ok(TRANSLATIONS.te);
  assert.ok(TRANSLATIONS.hi);
  assert.ok(TRANSLATIONS.ta);
});

test('i18n - all languages have 100% complete key coverage matching English', () => {
  const enKeys = Object.keys(en);
  assert.ok(enKeys.length > 300, `Expected > 300 keys, found ${enKeys.length}`);

  ['te', 'hi', 'ta'].forEach(langCode => {
    const dict = TRANSLATIONS[langCode];
    const missingKeys = enKeys.filter(k => dict[k] === undefined);
    assert.deepEqual(missingKeys, [], `${langCode} is missing translations for keys: ${missingKeys.join(', ')}`);

    // Verify no empty string values
    enKeys.forEach(k => {
      assert.ok(typeof dict[k] === 'string' && dict[k].trim().length > 0, `${langCode}.${k} should not be empty`);
    });
  });
});

test('i18n - Hindi contains accurate Devanagari text for key navigation and pages', () => {
  assert.equal(hi.nav_dashboard, 'डैशबोर्ड');
  assert.equal(hi.nav_contacts, 'आपातकालीन संपर्क');
  assert.equal(hi.nav_fall_monitor, 'फॉल मॉनिटर');
  assert.equal(hi.nav_voice_monitor, 'वॉयस मॉनिटर');
  assert.equal(hi.common_cancel, 'रद्द करें');
  assert.ok(hi.settings_title.length > 0);
});

test('i18n - Telugu contains accurate Telugu script for key navigation and pages', () => {
  assert.equal(te.nav_dashboard, 'డాష్‌బోర్డ్');
  assert.equal(te.nav_fall_monitor, 'పతనం మానిటర్');
  assert.equal(te.nav_voice_monitor, 'వాయిస్ మానిటర్');
  assert.equal(te.common_cancel, 'రద్దు చేయండి');
  assert.ok(te.nav_contacts.length > 0);
  assert.ok(te.settings_title.length > 0);
});

test('i18n - Tamil contains accurate Tamil script for key navigation and pages', () => {
  assert.equal(ta.nav_dashboard, 'டாஷ்போர்டு');
  assert.equal(ta.nav_contacts, 'அவசர தொடர்புகள்');
  assert.equal(ta.common_cancel, 'ரத்து செய்');
  assert.ok(ta.nav_fall_monitor.length > 0);
  assert.ok(ta.nav_voice_monitor.length > 0);
  assert.ok(ta.settings_title.length > 0);
});
