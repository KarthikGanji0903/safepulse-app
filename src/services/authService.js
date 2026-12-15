import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import { auth, isRealFirebaseConfigured } from '../firebase/config.js';

// Local storage key for sandbox mode
const SANDBOX_AUTH_KEY = 'aegissafe_sandbox_user';
const SANDBOX_USERS_DB = 'aegissafe_sandbox_registered_users';

function getSandboxUsers() {
  try {
    return JSON.parse(localStorage.getItem(SANDBOX_USERS_DB) || '[]');
  } catch {
    return [];
  }
}

function saveSandboxUsers(users) {
  localStorage.setItem(SANDBOX_USERS_DB, JSON.stringify(users));
}

// Ensure default demo users exist for immediate evaluation
(function initDefaultDemoAccount() {
  const users = getSandboxUsers();
  if (!users.some(u => u.email === 'demo@safepulse.org')) {
    users.push({
      uid: 'demo-user-safepulse',
      email: 'demo@safepulse.org',
      displayName: 'Sai Karthik',
      password: 'Password123!',
      createdAt: new Date().toISOString()
    });
    saveSandboxUsers(users);
  }
  if (!users.some(u => u.email === 'demo@aegissafe.internal')) {
    users.push({
      uid: 'demo-user-101',
      email: 'demo@aegissafe.internal',
      displayName: 'Captain Alex Vance',
      password: 'Password123!',
      createdAt: new Date().toISOString()
    });
    saveSandboxUsers(users);
  }
})();

export const authService = {
  isLiveFirebase() {
    return isRealFirebaseConfigured && Boolean(auth);
  },

  async register(email, password, displayName = '') {
    const cleanName = (displayName || '').trim() || email.split('@')[0];

    if (this.isLiveFirebase()) {
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        try {
          await updateProfile(userCredential.user, { displayName: cleanName });
        } catch (profileErr) {
          console.warn('Live Firebase updateProfile notice:', profileErr);
        }

        const safeUser = {
          uid: userCredential.user.uid,
          email: userCredential.user.email,
          displayName: cleanName,
          createdAt: new Date().toISOString()
        };

        try {
          localStorage.setItem(SANDBOX_AUTH_KEY, JSON.stringify(safeUser));
          localStorage.setItem(`profile_${safeUser.uid}`, JSON.stringify(safeUser));
          localStorage.setItem(`profile_email_${email.toLowerCase().trim()}`, JSON.stringify(safeUser));
        } catch {}

        window.dispatchEvent(new Event('aegissafe_auth_state_change'));
        return {
          ...userCredential.user,
          displayName: cleanName
        };
      } catch (err) {
        if (err.code === 'auth/configuration-not-found' || err.code === 'auth/operation-not-allowed') {
          console.warn(`[AegisSafe] Firebase Auth not active in console (${err.code}). Seamlessly creating local account for ${email}.`);
          // Fall through to local sandbox creation below
        } else {
          throw err;
        }
      }
    }

    // Local Sandbox implementation
    const users = getSandboxUsers();
    if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
      const err = new Error('Email already registered in system.');
      err.code = 'auth/email-already-in-use';
      throw err;
    }

    const newUser = {
      uid: 'usr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      email: email.trim(),
      displayName: cleanName,
      createdAt: new Date().toISOString()
    };

    users.push({ ...newUser, password });
    saveSandboxUsers(users);

    try {
      localStorage.setItem(SANDBOX_AUTH_KEY, JSON.stringify(newUser));
      localStorage.setItem(`profile_${newUser.uid}`, JSON.stringify(newUser));
      localStorage.setItem(`profile_email_${email.toLowerCase().trim()}`, JSON.stringify(newUser));
    } catch {}

    window.dispatchEvent(new Event('aegissafe_auth_state_change'));
    return newUser;
  },

  async login(email, password) {
    const cleanEmail = (email || '').toLowerCase().trim();
    if (!cleanEmail) {
      const err = new Error('Please enter your email address.');
      err.code = 'auth/invalid-email';
      throw err;
    }

    if (this.isLiveFirebase()) {
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);

        // Retrieve preserved display name from local cache if Firebase Auth returns null
        let resolvedName = cred.user.displayName;
        if (!resolvedName) {
          try {
            const p1 = localStorage.getItem(`profile_${cred.user.uid}`);
            if (p1) resolvedName = JSON.parse(p1).displayName;
            if (!resolvedName) {
              const p2 = localStorage.getItem(`profile_email_${cleanEmail}`);
              if (p2) resolvedName = JSON.parse(p2).displayName;
            }
          } catch {}
        }
        if (!resolvedName) {
          resolvedName = email.split('@')[0];
        }

        if (!cred.user.displayName && resolvedName) {
          updateProfile(cred.user, { displayName: resolvedName }).catch(() => {});
        }

        return {
          ...cred.user,
          displayName: resolvedName
        };
      } catch (err) {
        // If user doesn't exist in Firebase
        if (err.code === 'auth/user-not-found') {
          const notFoundErr = new Error('No account found with this email. Please create an account first.');
          notFoundErr.code = 'auth/user-not-found';
          throw notFoundErr;
        }

        if (err.code === 'auth/wrong-password') {
          const wrongPwdErr = new Error('Incorrect password. Please verify your password or create a new account.');
          wrongPwdErr.code = 'auth/wrong-password';
          throw wrongPwdErr;
        }

        if (err.code === 'auth/invalid-credential') {
          // Check local sandbox accounts to give exact guidance
          const users = getSandboxUsers();
          const userInSandbox = users.find(u => u.email.toLowerCase() === cleanEmail);
          if (!userInSandbox) {
            const notFoundErr = new Error('No account found with this email. Please create an account first.');
            notFoundErr.code = 'auth/user-not-found';
            throw notFoundErr;
          } else {
            const wrongPwdErr = new Error('Incorrect password. Please verify your password or create a new account.');
            wrongPwdErr.code = 'auth/wrong-password';
            throw wrongPwdErr;
          }
        }

        // If Firebase Auth email/password provider is not active in console, fallback to registered local sandbox users
        if (err.code === 'auth/configuration-not-found' || err.code === 'auth/operation-not-allowed') {
          const users = getSandboxUsers();
          const existingUser = users.find(u => u.email.toLowerCase() === cleanEmail);
          if (!existingUser) {
            const notFoundErr = new Error('No account found with this email. Please create an account first.');
            notFoundErr.code = 'auth/user-not-found';
            throw notFoundErr;
          }
          if (existingUser.password !== password) {
            const wrongPwdErr = new Error('Incorrect password. Please verify your password or create a new account.');
            wrongPwdErr.code = 'auth/wrong-password';
            throw wrongPwdErr;
          }
          const safeUser = {
            uid: existingUser.uid,
            email: existingUser.email,
            displayName: existingUser.displayName || existingUser.email.split('@')[0],
            createdAt: existingUser.createdAt
          };
          localStorage.setItem(SANDBOX_AUTH_KEY, JSON.stringify(safeUser));
          window.dispatchEvent(new Event('aegissafe_auth_state_change'));
          return safeUser;
        }

        throw err;
      }
    }

    // Local Sandbox login
    const users = getSandboxUsers();
    const user = users.find(u => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      const notFoundErr = new Error('No account found with this email. Please create an account first.');
      notFoundErr.code = 'auth/user-not-found';
      throw notFoundErr;
    }
    if (user.password !== password) {
      const wrongPwdErr = new Error('Incorrect password. Please verify your password or create a new account.');
      wrongPwdErr.code = 'auth/wrong-password';
      throw wrongPwdErr;
    }

    const safeUser = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || user.email.split('@')[0],
      createdAt: user.createdAt
    };
    localStorage.setItem(SANDBOX_AUTH_KEY, JSON.stringify(safeUser));
    window.dispatchEvent(new Event('aegissafe_auth_state_change'));
    return safeUser;
  },

  async logout() {
    if (this.isLiveFirebase() && auth) {
      try {
        await signOut(auth);
      } catch (e) {}
    }
    localStorage.removeItem(SANDBOX_AUTH_KEY);
    window.dispatchEvent(new Event('aegissafe_auth_state_change'));
  },

  async resetPassword(email) {
    if (this.isLiveFirebase()) {
      try {
        return await sendPasswordResetEmail(auth, email);
      } catch (e) {
        console.warn('Firebase reset password error, using sandbox fallback:', e);
      }
    }
    const users = getSandboxUsers();
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase().trim());
    if (!user) {
      const err = new Error('No user found with this email address.');
      err.code = 'auth/user-not-found';
      throw err;
    }
    console.info(`[Sandbox Auth] Password reset link simulated for ${email}`);
    return true;
  },

  onAuthStateChanged(callback) {
    if (this.isLiveFirebase()) {
      const unsub = onAuthStateChanged(auth, (fbUser) => {
        if (fbUser) {
          let resolvedName = fbUser.displayName;
          if (!resolvedName) {
            try {
              const p1 = localStorage.getItem(`profile_${fbUser.uid}`);
              if (p1) resolvedName = JSON.parse(p1).displayName;
              if (!resolvedName && fbUser.email) {
                const p2 = localStorage.getItem(`profile_email_${fbUser.email.toLowerCase().trim()}`);
                if (p2) resolvedName = JSON.parse(p2).displayName;
              }
            } catch {}
          }
          if (!resolvedName && fbUser.email) {
            resolvedName = fbUser.email.split('@')[0];
          }

          callback({
            ...fbUser,
            displayName: resolvedName || 'User'
          });
        } else {
          try {
            const stored = localStorage.getItem(SANDBOX_AUTH_KEY);
            callback(stored ? JSON.parse(stored) : null);
          } catch {
            callback(null);
          }
        }
      });

      const checkLocal = () => {
        if (!auth || !auth.currentUser) {
          try {
            const stored = localStorage.getItem(SANDBOX_AUTH_KEY);
            callback(stored ? JSON.parse(stored) : null);
          } catch {
            callback(null);
          }
        }
      };

      window.addEventListener('aegissafe_auth_state_change', checkLocal);
      return () => {
        unsub();
        window.removeEventListener('aegissafe_auth_state_change', checkLocal);
      };
    }

    // Sandbox subscription
    const checkState = () => {
      try {
        const stored = localStorage.getItem(SANDBOX_AUTH_KEY);
        const user = stored ? JSON.parse(stored) : null;
        callback(user);
      } catch {
        callback(null);
      }
    };

    checkState();
    window.addEventListener('aegissafe_auth_state_change', checkState);
    return () => {
      window.removeEventListener('aegissafe_auth_state_change', checkState);
    };
  },

  getCurrentUser() {
    if (this.isLiveFirebase() && auth?.currentUser) {
      return auth.currentUser;
    }
    try {
      const stored = localStorage.getItem(SANDBOX_AUTH_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  },

  async updateUserProfile(displayName) {
    const trimmed = (displayName || '').trim();
    if (this.isLiveFirebase() && auth?.currentUser) {
      try {
        await updateProfile(auth.currentUser, { displayName: trimmed });
      } catch (e) {
        console.warn('Firebase updateProfile warning:', e);
      }
    }

    // Update sandbox stored user
    try {
      const stored = localStorage.getItem(SANDBOX_AUTH_KEY);
      if (stored) {
        const u = JSON.parse(stored);
        u.displayName = trimmed;
        localStorage.setItem(SANDBOX_AUTH_KEY, JSON.stringify(u));
        localStorage.setItem(`profile_${u.uid}`, JSON.stringify(u));
        if (u.email) {
          localStorage.setItem(`profile_email_${u.email.toLowerCase().trim()}`, JSON.stringify(u));
        }
      }

      const users = getSandboxUsers();
      const current = this.getCurrentUser();
      const idx = users.findIndex(u => u.email === current?.email || u.uid === current?.uid);
      if (idx !== -1) {
        users[idx].displayName = trimmed;
        saveSandboxUsers(users);
      }
    } catch (e) {
      console.warn('Local profile update warning:', e);
    }

    window.dispatchEvent(new Event('aegissafe_auth_state_change'));
    return { ...this.getCurrentUser(), displayName: trimmed };
  }
};

