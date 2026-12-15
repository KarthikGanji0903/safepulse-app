import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLiveFirebase, setIsLiveFirebase] = useState(false);

  useEffect(() => {
    setIsLiveFirebase(authService.isLiveFirebase());

    const unsubscribe = authService.onAuthStateChanged(user => {
      setCurrentUser(user);
      setLoading(false);
    });

    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  const login = async (email, password) => {
    const user = await authService.login(email, password);
    setCurrentUser(user);
    return user;
  };

  const register = async (email, password, displayName) => {
    const user = await authService.register(email, password, displayName);
    setCurrentUser(user);
    return user;
  };

  const logout = async () => {
    return authService.logout();
  };

  const resetPassword = async (email) => {
    return authService.resetPassword(email);
  };

  const updateUserProfile = async (displayName) => {
    const updated = await authService.updateUserProfile(displayName);
    setCurrentUser(prev => ({ ...prev, displayName }));
    return updated;
  };

  const value = {
    currentUser,
    loading,
    isLiveFirebase,
    login,
    register,
    logout,
    resetPassword,
    updateUserProfile
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
