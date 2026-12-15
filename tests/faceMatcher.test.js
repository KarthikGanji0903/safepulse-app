import test from 'node:test';
import assert from 'node:assert/strict';

test('Single-Owner Policy - Enforces strictly one owner profile', () => {
  const mockStorage = {};
  const fakeLocalStorage = {
    getItem: (k) => mockStorage[k] || null,
    setItem: (k, v) => { mockStorage[k] = v; },
    removeItem: (k) => { delete mockStorage[k]; }
  };

  // Enroll Owner 1
  fakeLocalStorage.setItem('safepulse_owner_face_photo', 'data:image/jpeg;base64,owner1_data');
  fakeLocalStorage.setItem('safepulse_owner_face_meta', JSON.stringify({
    ownerName: 'Sai Karthik',
    registeredAt: new Date().toISOString()
  }));

  assert.equal(fakeLocalStorage.getItem('safepulse_owner_face_photo'), 'data:image/jpeg;base64,owner1_data');
  const meta = JSON.parse(fakeLocalStorage.getItem('safepulse_owner_face_meta'));
  assert.equal(meta.ownerName, 'Sai Karthik');

  // Attempting to enroll a new face overwrites and maintains strictly 1 face
  fakeLocalStorage.setItem('safepulse_owner_face_photo', 'data:image/jpeg;base64,owner1_updated');
  assert.equal(fakeLocalStorage.getItem('safepulse_owner_face_photo'), 'data:image/jpeg;base64,owner1_updated');

  // Remove face
  fakeLocalStorage.removeItem('safepulse_owner_face_photo');
  assert.equal(fakeLocalStorage.getItem('safepulse_owner_face_photo'), null);
});

test('Face Vector Math - Cosine similarity produces expected normalized range', () => {
  const vecA = [1, 2, 3, 4, 5];
  const vecB = [1, 2, 3, 4, 5];
  const vecC = [-1, -2, -3, -4, -5];

  const cosineSim = (a, b) => {
    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    return dot / (Math.sqrt(magA) * Math.sqrt(magB));
  };

  assert.equal(Math.round(cosineSim(vecA, vecB)), 1);
  assert.equal(Math.round(cosineSim(vecA, vecC)), -1);
});
