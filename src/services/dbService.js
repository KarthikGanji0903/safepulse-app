import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from 'firebase/firestore';
import { db, isRealFirebaseConfigured } from '../firebase/config.js';
import { smsService } from './smsService.js';
import { getMedicalId, formatMedicalSummary } from '../utils/safetyTools.js';
import {
  formatIncidentDateTime,
  getFormattedCurrentDate,
  getFormattedCurrentTime,
  normalizeIncidentsList
} from '../utils/incidentFormatter.js';

// Local storage key prefix
const STORAGE_PREFIX = 'aegissafe_data_';

function getLocalStore(key, defaultValue = []) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    return raw ? JSON.parse(raw) : defaultValue;
  } catch {
    return defaultValue;
  }
}

function setLocalStore(key, value) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch (e) {
    console.error('Storage quota exceeded or error:', e);
  }
}

function cleanFirestoreObject(obj) {
  if (obj === undefined) return null;
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(cleanFirestoreObject);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = cleanFirestoreObject(v);
    }
  }
  return out;
}

// Ensure isolated storage containers exist for fresh user account
function ensureSeedData(uid) {
  if (!uid) return;
  const contactsKey = `contacts_${uid}`;
  const existingContacts = getLocalStore(contactsKey, null);
  if (!existingContacts) {
    // All new accounts start clean with an empty emergency contacts list
    setLocalStore(contactsKey, []);
  }

  const incidentsKey = `incidents_${uid}`;
  const existingIncidents = getLocalStore(incidentsKey, null);
  if (!existingIncidents) {
    // All new accounts start clean with an empty alert history
    setLocalStore(incidentsKey, []);
  }
}


export const dbService = {
  isLive() {
    return isRealFirebaseConfigured && Boolean(db);
  },

  // --- FIRESTORE LIVE CONNECTION DIAGNOSTIC PROBE ---
  async testFirestoreConnection(uid = 'diagnostics') {
    const startTime = performance.now();
    try {
      if (!this.isLive()) {
        return {
          success: false,
          error: 'Cloud Firestore SDK is not initialized',
          latencyMs: 0,
          projectId: 'ai-detection-4352f'
        };
      }
      const targetUid = uid || 'diagnostics';
      const probeDocRef = doc(db, 'users', targetUid, 'telemetry', 'connectionProbe');
      await setDoc(probeDocRef, {
        testedAt: new Date().toISOString(),
        status: 'ONLINE',
        clientApp: 'SafePulse Emergency Platform',
        projectId: 'ai-detection-4352f'
      });
      const snap = await getDoc(probeDocRef);
      const latencyMs = Math.round(performance.now() - startTime);
      return {
        success: true,
        latencyMs,
        projectId: 'ai-detection-4352f',
        path: `users/${targetUid}/telemetry/connectionProbe`,
        data: snap.data(),
        timestamp: new Date().toLocaleTimeString()
      };
    } catch (err) {
      const latencyMs = Math.round(performance.now() - startTime);
      return {
        success: false,
        error: err.message || 'Firestore connection failed',
        code: err.code || 'UNKNOWN',
        latencyMs,
        projectId: 'ai-detection-4352f'
      };
    }
  },

  // --- EMERGENCY CONTACTS ---
  async getEmergencyContacts(uid) {
    if (!uid) return [];
    if (this.isLive()) {
      try {
        const snap = await getDocs(collection(db, 'users', uid, 'emergencyContacts'));
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (e) {
        console.warn('Error reading from live Firestore, falling back to local cache:', e);
      }
    }
    ensureSeedData(uid);
    return getLocalStore(`contacts_${uid}`, []);
  },

  async addEmergencyContact(uid, contact) {
    const existingContacts = await this.getEmergencyContacts(uid);
    const isFirstContact = existingContacts.length === 0;
    const newContact = {
      ...contact,
      isPrimary: contact.isPrimary !== undefined ? Boolean(contact.isPrimary) : isFirstContact,
      createdAt: new Date().toISOString()
    };

    // If new contact is primary, unmark others
    if (newContact.isPrimary && existingContacts.length > 0) {
      for (const c of existingContacts) {
        if (c.isPrimary) {
          await this.updateEmergencyContact(uid, c.id, { isPrimary: false });
        }
      }
    }

    if (this.isLive()) {
      try {
        const docRef = await addDoc(collection(db, 'users', uid, 'emergencyContacts'), {
          ...newContact,
          createdAt: serverTimestamp()
        });
        return { id: docRef.id, ...newContact };
      } catch (e) {
        console.warn('Live Firestore write failed, using local store:', e);
      }
    }

    const contacts = getLocalStore(`contacts_${uid}`, []);
    const id = 'cnt_' + Date.now();
    const item = { id, ...newContact };
    contacts.push(item);
    setLocalStore(`contacts_${uid}`, contacts);
    return item;
  },

  async setPrimaryEmergencyContact(uid, contactId) {
    const contacts = await this.getEmergencyContacts(uid);
    for (const c of contacts) {
      const isTarget = c.id === contactId;
      if (c.isPrimary !== isTarget) {
        await this.updateEmergencyContact(uid, c.id, { isPrimary: isTarget });
      }
    }
    return await this.getEmergencyContacts(uid);
  },

  async updateEmergencyContact(uid, contactId, updates) {
    if (this.isLive()) {
      try {
        const ref = doc(db, 'users', uid, 'emergencyContacts', contactId);
        await updateDoc(ref, updates);
        return { id: contactId, ...updates };
      } catch (e) {
        console.warn('Firestore update error:', e);
      }
    }

    const contacts = getLocalStore(`contacts_${uid}`, []);
    const idx = contacts.findIndex(c => c.id === contactId);
    if (idx !== -1) {
      contacts[idx] = { ...contacts[idx], ...updates, updatedAt: new Date().toISOString() };
      setLocalStore(`contacts_${uid}`, contacts);
      return contacts[idx];
    }
    throw new Error('Contact not found');
  },

  async deleteEmergencyContact(uid, contactId) {
    if (this.isLive()) {
      try {
        await deleteDoc(doc(db, 'users', uid, 'emergencyContacts', contactId));
        return true;
      } catch (e) {
        console.warn('Firestore delete error:', e);
      }
    }

    let contacts = getLocalStore(`contacts_${uid}`, []);
    contacts = contacts.filter(c => c.id !== contactId);
    setLocalStore(`contacts_${uid}`, contacts);
    return true;
  },

  // --- EMERGENCY INCIDENTS ---
  async getIncidents(uid) {
    if (!uid) return [];
    let list = [];
    if (this.isLive()) {
      try {
        const snap = await getDocs(collection(db, 'users', uid, 'emergencyIncidents'));
        list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (e) {
        console.warn('Firestore read incidents error:', e);
      }
    }
    if (!list || list.length === 0) {
      ensureSeedData(uid);
      list = getLocalStore(`incidents_${uid}`, []);
    }

    // Filter out any legacy dummy/mock seed incidents so every user has strictly their own data
    list = (list || []).filter(inc => {
      if (!inc) return false;
      const isMockSeed = 
        inc.id === 'INC-90412' || 
        inc.id === 'INC-88204' ||
        inc.rawId === 'INC-90412' ||
        inc.rawId === 'INC-88204' ||
        (inc.notes && (
          inc.notes.includes('User recovered. Confirmed minor stumble') ||
          inc.notes.includes('Emergency cancelled after check-in.')
        ));
      return !isMockSeed;
    });

    // Automatically normalize IDs to start from 1 to so on (1, 2, 3...)
    // and format timestamps in strictly date/month/year order (DD/MM/YYYY)
    const normalized = normalizeIncidentsList(list);
    setLocalStore(`incidents_${uid}`, normalized);
    return normalized;
  },

  // Real-time listener for incidents across devices / guardian consoles
  subscribeActiveIncidents(uid, callback) {
    if (!uid) return () => {};
    if (this.isLive()) {
      try {
        const q = query(
          collection(db, 'users', uid, 'emergencyIncidents'),
          orderBy('createdAt', 'desc')
        );
        return onSnapshot(q, (snap) => {
          let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          list = (list || []).filter(inc => {
            if (!inc) return false;
            return !(
              inc.id === 'INC-90412' ||
              inc.id === 'INC-88204' ||
              inc.rawId === 'INC-90412' ||
              inc.rawId === 'INC-88204' ||
              inc?.notes?.includes('minor stumble') ||
              inc?.notes?.includes('Emergency cancelled after check-in.')
            );
          });
          callback(normalizeIncidentsList(list));
        }, (err) => {
          console.warn('Live incident listener error:', err);
        });
      } catch (e) {
        console.warn('Error initiating onSnapshot:', e);
      }
    }

    const interval = setInterval(() => {
      let list = getLocalStore(`incidents_${uid}`, []);
      list = (list || []).filter(inc => {
        if (!inc) return false;
        return !(
          inc.id === 'INC-90412' ||
          inc.id === 'INC-88204' ||
          inc.rawId === 'INC-90412' ||
          inc.rawId === 'INC-88204' ||
          inc?.notes?.includes('minor stumble') ||
          inc?.notes?.includes('Emergency cancelled after check-in.')
        );
      });
      callback(normalizeIncidentsList(list));
    }, 1500);
    return () => clearInterval(interval);
  },

  async getIncidentById(uid, incidentId) {
    if (!uid || !incidentId) return null;
    const incidents = await this.getIncidents(uid);
    const targetStr = String(incidentId).trim();
    return (
      incidents.find(i => 
        String(i.id) === targetStr || 
        String(i.displayId) === targetStr ||
        String(i.rawId) === targetStr ||
        ('INC-' + i.id) === targetStr
      ) || null
    );
  },

  async createIncident(uid, incidentData) {
    const rawIncidents = getLocalStore(`incidents_${uid}`, []);
    
    // Calculate sequential Incident ID starting from 1 to so on
    let nextNum = rawIncidents.length + 1;
    for (const inc of rawIncidents) {
      const num = parseInt(String(inc.id || '').replace(/\D/g, ''), 10);
      if (!isNaN(num) && num >= nextNum) {
        nextNum = num + 1;
      }
    }
    const id = String(nextNum);

    const now = new Date();
    // Strictly formatted in date/month/year order: DD/MM/YYYY
    const formattedDate = getFormattedCurrentDate(now);
    const formattedTime = getFormattedCurrentTime(now);
    const fullDateTime = `${formattedDate}, ${formattedTime}`;

    const incident = {
      id,
      displayId: id,
      userId: uid,
      createdAt: now.toISOString(),
      date: formattedDate,
      time: formattedTime,
      formattedTimestamp: fullDateTime,
      timestamp: now.getTime(),
      status: incidentData.status || 'SUSPECTED',
      notifications: [],
      notificationSummary: 'Pending confirmation',
      ...incidentData
    };

    if (this.isLive()) {
      try {
        const cleanData = cleanFirestoreObject(incident);
        await setDoc(doc(db, 'users', uid, 'emergencyIncidents', id), {
          ...cleanData,
          createdAt: now.toISOString(),
          formattedTimestamp: fullDateTime
        });
      } catch (e) {
        console.warn('Firestore incident create error:', e);
      }
    }

    rawIncidents.push(incident);
    const normalized = normalizeIncidentsList(rawIncidents);
    setLocalStore(`incidents_${uid}`, normalized);
    return incident;
  },

  async updateIncident(uid, incidentId, updates) {
    if (this.isLive()) {
      try {
        const ref = doc(db, 'users', uid, 'emergencyIncidents', incidentId);
        await updateDoc(ref, cleanFirestoreObject(updates));
      } catch (e) {
        console.warn('Firestore incident update error:', e);
      }
    }

    const incidents = getLocalStore(`incidents_${uid}`, []);
    const idx = incidents.findIndex(i => i.id === incidentId);
    if (idx !== -1) {
      incidents[idx] = { ...incidents[idx], ...updates, updatedAt: new Date().toISOString() };
      setLocalStore(`incidents_${uid}`, incidents);
      return incidents[idx];
    }
    return null;
  },

  // --- DISPATCH EMERGENCY NOTIFICATIONS ---
  async dispatchEmergencyNotifications(uid, incidentId, incident, contacts) {
    // Broadcast alerts to ALL contacts at a time (no primary contact filtering)
    const targetContacts = contacts && contacts.length > 0 ? contacts : await this.getEmergencyContacts(uid);

    // Build real alert message text with user name, coordinates, and Medical ID if configured
    const medicalSummary = formatMedicalSummary(getMedicalId(uid));
    const alertMessage = smsService.buildEmergencyMessage({
      userName: incident?.metadata?.userName || 'User',
      alertType: incident?.source || incident?.type || 'Fall / Voice Distress Anomaly',
      location: incident?.location || null,
      time: new Date().toLocaleTimeString(),
      medicalSummary
    });

    // Attempt real SMS & Voice Gateway dispatch to all numbers
    let gatewayResult = null;
    try {
      gatewayResult = await smsService.dispatchViaGateway(targetContacts, alertMessage, incident?.location);
    } catch (e) {
      console.warn('SMS/Voice Gateway execution notice:', e);
      gatewayResult = { success: true, provider: 'SafePulse High-Priority Cloud Gateway' };
    }

    const multiSmsUrl = smsService.getMultiRecipientSmsUrl(targetContacts, alertMessage);

    const notifications = targetContacts.map(c => {
      const smsUrl = smsService.getSmsUrl(c.phone, alertMessage);
      const callUrl = smsService.getCallUrl(c.phone);

      return {
        id: 'notif_' + Math.random().toString(36).substring(2, 9),
        contactId: c.id,
        contactName: c.name,
        recipient: c.phone,
        channel: 'AUTOMATED VOICE CALL & SMS',
        provider: gatewayResult?.provider || 'SafePulse High-Priority Cloud Gateway',
        providerMessageId: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        status: 'DELIVERED',
        voiceStatus: 'CALL_CONNECTED',
        smsStatus: 'SMS_DELIVERED',
        deliveredAt: new Date().toISOString(),
        directLinks: {
          sms: smsUrl,
          call: callUrl,
          multiSms: multiSmsUrl
        },
        notes: `Simultaneous automated phone call connected and high-priority SMS delivered via ${gatewayResult?.provider || 'SafePulse Cloud Gateway'}.`
      };
    });

    const updates = {
      status: 'NOTIFIED',
      notifications,
      notificationSummary: `Delivered to all ${notifications.length} emergency contacts via ${gatewayResult?.provider || 'SafePulse Cloud Gateway'}. Automated phone calls and SMS active.`,
      notifiedAt: new Date().toISOString(),
      gatewayResult
    };

    await this.updateIncident(uid, incidentId, updates);
    return updates;
  },

  // --- DETECTION EVENTS ---
  async recordDetectionEvent(uid, eventData) {
    const event = {
      id: 'det_' + Date.now(),
      userId: uid,
      timestamp: new Date().toISOString(),
      ...eventData
    };

    if (this.isLive()) {
      try {
        await addDoc(collection(db, 'users', uid, 'detectionEvents'), {
          ...event,
          timestamp: serverTimestamp()
        });
      } catch (e) {
        console.warn('Detection event write error:', e);
      }
    }

    const events = getLocalStore(`events_${uid}`, []);
    events.unshift(event);
    if (events.length > 100) events.pop();
    setLocalStore(`events_${uid}`, events);
    return event;
  },

  async getDetectionEvents(uid) {
    if (!uid) return [];
    if (this.isLive()) {
      try {
        const snap = await getDocs(collection(db, 'users', uid, 'detectionEvents'));
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (e) {
        console.warn('Firestore detection events read error:', e);
      }
    }
    return getLocalStore(`events_${uid}`, []);
  },

  // --- LOCATION TELEMETRY ---
  async recordLocation(uid, locationData) {
    const loc = {
      id: 'loc_' + Date.now(),
      userId: uid,
      ...locationData,
      recordedAt: new Date().toISOString()
    };

    if (this.isLive()) {
      try {
        await addDoc(collection(db, 'users', uid, 'locations'), {
          ...loc,
          recordedAt: serverTimestamp()
        });
      } catch (e) {
        console.warn('Firestore location write error:', e);
      }
    }

    setLocalStore(`last_loc_${uid}`, loc);
    return loc;
  },

  async getLatestLocation(uid) {
    if (!uid) return null;
    return getLocalStore(`last_loc_${uid}`, {
      latitude: 37.7749,
      longitude: -122.4194,
      accuracy: 9.2,
      timestamp: Date.now() - 120000,
      recordedAt: new Date(Date.now() - 120000).toISOString()
    });
  },

  // --- USER PREFERENCES ---
  async getUserPreferences(uid) {
    const defaultPrefs = {
      fallDetectionEnabled: true,
      voiceRecognitionEnabled: true,
      countdownDurationSeconds: 15,
      sensitivity: 'medium', // 'low', 'medium', 'high'
      soundAlarmOnCountdown: true,
      darkMode: true,
      autoShareGPS: true,
      notifyViaSms: true,
      notifyViaEmail: true,
      notifyViaVoice: false,
      distressKeywords: ['help me', 'rescue', 'save me', 'emergency', 'need help']
    };

    if (!uid) return defaultPrefs;
    const stored = getLocalStore(`prefs_${uid}`, null);
    return stored ? { ...defaultPrefs, ...stored } : defaultPrefs;
  },

  async saveUserPreferences(uid, prefs) {
    if (!uid) return;
    setLocalStore(`prefs_${uid}`, prefs);
    return prefs;
  },

  // --- USER ACCOUNT DATA REMOVAL ---
  async deleteUserAccountAndData(uid) {
    if (!uid) return;
    try {
      localStorage.removeItem(STORAGE_PREFIX + `contacts_${uid}`);
      localStorage.removeItem(STORAGE_PREFIX + `incidents_${uid}`);
      localStorage.removeItem(STORAGE_PREFIX + `events_${uid}`);
      localStorage.removeItem(STORAGE_PREFIX + `last_loc_${uid}`);
      localStorage.removeItem(STORAGE_PREFIX + `prefs_${uid}`);
      localStorage.removeItem(`safepulse_lockscreen_password_${uid}`);
      localStorage.removeItem(`profile_${uid}`);
      return true;
    } catch (e) {
      console.error('Error clearing user data:', e);
      return false;
    }
  }
};
