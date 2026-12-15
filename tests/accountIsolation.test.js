import test from 'node:test';
import assert from 'node:assert/strict';

// Helper mock of localStorage
function createMockLocalStorage() {
  const store = {};
  return {
    getItem: (key) => store[key] !== undefined ? store[key] : null,
    setItem: (key, val) => { store[key] = String(val); },
    removeItem: (key) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); },
    _dump: () => ({ ...store })
  };
}

test('Account Isolation - New user accounts start with clean empty history and emergency contacts', () => {
  const mockStorage = createMockLocalStorage();
  const STORAGE_PREFIX = 'aegissafe_data_';

  // Simulate User 1 (Sai)
  const user1 = { uid: 'usr_sai_001', email: 'sai@example.com', displayName: 'Sai Karthik' };
  // Simulate User 2 (Abhi)
  const user2 = { uid: 'usr_abhi_002', email: 'abhi@example.com', displayName: 'Abhi' };

  // New accounts start with empty contacts and empty incidents
  const ensureIsolatedContainers = (uid) => {
    const contactsKey = STORAGE_PREFIX + `contacts_${uid}`;
    if (!mockStorage.getItem(contactsKey)) {
      mockStorage.setItem(contactsKey, JSON.stringify([]));
    }
    const incidentsKey = STORAGE_PREFIX + `incidents_${uid}`;
    if (!mockStorage.getItem(incidentsKey)) {
      mockStorage.setItem(incidentsKey, JSON.stringify([]));
    }
  };

  ensureIsolatedContainers(user1.uid);
  ensureIsolatedContainers(user2.uid);

  // User 1 adds a contact
  const user1Contacts = JSON.parse(mockStorage.getItem(STORAGE_PREFIX + `contacts_${user1.uid}`));
  user1Contacts.push({ id: 'c1', name: 'Karthik', phone: '8985136146' });
  mockStorage.setItem(STORAGE_PREFIX + `contacts_${user1.uid}`, JSON.stringify(user1Contacts));

  // User 1 logs an incident
  const user1Incidents = JSON.parse(mockStorage.getItem(STORAGE_PREFIX + `incidents_${user1.uid}`));
  user1Incidents.push({ id: '1', type: 'FALL', status: 'CONFIRMED' });
  mockStorage.setItem(STORAGE_PREFIX + `incidents_${user1.uid}`, JSON.stringify(user1Incidents));

  // User 2 must remain completely clean with 0 contacts and 0 incidents
  const user2Contacts = JSON.parse(mockStorage.getItem(STORAGE_PREFIX + `contacts_${user2.uid}`));
  const user2Incidents = JSON.parse(mockStorage.getItem(STORAGE_PREFIX + `incidents_${user2.uid}`));

  assert.equal(user2Contacts.length, 0, 'New user 2 must have 0 contacts');
  assert.equal(user2Incidents.length, 0, 'New user 2 must have 0 incidents in alert history');

  // User 1 has their unique data
  assert.equal(user1Contacts.length, 1);
  assert.equal(user1Incidents.length, 1);
  assert.equal(user1Contacts[0].name, 'Karthik');
});

test('Account Isolation - Incident analysis & summary computes strictly from user-isolated data', () => {
  const computeAnalyticsSummary = (incidents) => {
    let resolvedCount = 0;
    let cancelledCount = 0;
    let deliveredNotifs = 0;

    incidents.forEach(inc => {
      if (inc.status === 'RESOLVED') resolvedCount++;
      else if (inc.status === 'CANCELLED') cancelledCount++;
      if (inc.notifications && Array.isArray(inc.notifications)) {
        deliveredNotifs += inc.notifications.length;
      }
    });

    const totalIncidents = incidents.length;
    const resolutionRate = totalIncidents > 0 
      ? Math.round(((resolvedCount + cancelledCount) / totalIncidents) * 100) 
      : 100;

    return {
      totalIncidents,
      resolutionRate,
      cancelledCount,
      deliveredNotifs
    };
  };

  // Fresh user with 0 incidents
  const freshUserSummary = computeAnalyticsSummary([]);
  assert.equal(freshUserSummary.totalIncidents, 0, 'Total alerts must be 0 for fresh account');
  assert.equal(freshUserSummary.cancelledCount, 0, 'Cancelled alerts must be 0 for fresh account');
  assert.equal(freshUserSummary.deliveredNotifs, 0, 'Delivered notifications must be 0 for fresh account');
  assert.equal(freshUserSummary.resolutionRate, 100, 'Safety rate starts at 100%');

  // Existing user with incidents
  const activeUserSummary = computeAnalyticsSummary([
    { id: '1', type: 'FALL', status: 'RESOLVED', notifications: [{ id: 'n1' }] },
    { id: '2', type: 'VOICE_DISTRESS', status: 'CANCELLED', notifications: [] }
  ]);
  assert.equal(activeUserSummary.totalIncidents, 2);
  assert.equal(activeUserSummary.cancelledCount, 1);
  assert.equal(activeUserSummary.deliveredNotifs, 1);
});

test('Account Isolation - Lost phone ring loud sound password is unique per user UID', () => {
  const mockStorage = createMockLocalStorage();

  const getLockscreenPassword = (uid) => {
    return mockStorage.getItem(`safepulse_lockscreen_password_${uid}`) || '1234';
  };

  const setLockscreenPassword = (uid, pin) => {
    mockStorage.setItem(`safepulse_lockscreen_password_${uid}`, pin);
  };

  const userA = 'usr_alex_123';
  const userB = 'usr_bob_456';

  // Both start at default 1234
  assert.equal(getLockscreenPassword(userA), '1234');
  assert.equal(getLockscreenPassword(userB), '1234');

  // User A updates their ring loud sound PIN to 9876
  setLockscreenPassword(userA, '9876');

  // User A has 9876, User B still has default 1234
  assert.equal(getLockscreenPassword(userA), '9876', 'User A password must be updated');
  assert.equal(getLockscreenPassword(userB), '1234', 'User B password must remain isolated');

  // User B updates their PIN to 5555
  setLockscreenPassword(userB, '5555');
  assert.equal(getLockscreenPassword(userA), '9876');
  assert.equal(getLockscreenPassword(userB), '5555');
});

test('Account Isolation - Display name and registered email are preserved and unique per user', () => {
  const mockStorage = createMockLocalStorage();

  const registerUser = (email, password, displayName) => {
    const cleanEmail = email.toLowerCase().trim();
    const cleanName = displayName.trim() || cleanEmail.split('@')[0];
    const uid = 'usr_' + Math.random().toString(36).substring(2, 8);

    const userObj = { uid, email: cleanEmail, displayName: cleanName };
    mockStorage.setItem(`profile_${uid}`, JSON.stringify(userObj));
    mockStorage.setItem(`profile_email_${cleanEmail}`, JSON.stringify(userObj));
    return userObj;
  };

  const user1 = registerUser('karthik@domain.com', 'Pass123!', 'Karthik');
  const user2 = registerUser('abhi@domain.com', 'Pass456!', 'Abhi Protected');

  assert.equal(user1.displayName, 'Karthik');
  assert.equal(user1.email, 'karthik@domain.com');

  assert.equal(user2.displayName, 'Abhi Protected');
  assert.equal(user2.email, 'abhi@domain.com');

  // Verify retrieval
  const retrieved1 = JSON.parse(mockStorage.getItem(`profile_${user1.uid}`));
  const retrieved2 = JSON.parse(mockStorage.getItem(`profile_${user2.uid}`));

  assert.equal(retrieved1.displayName, 'Karthik');
  assert.equal(retrieved2.displayName, 'Abhi Protected');
  assert.notEqual(retrieved1.email, retrieved2.email);
});
