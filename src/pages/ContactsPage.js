import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  UserPlus,
  Phone,
  PhoneCall,
  Edit2,
  Trash2,
  Send,
  CheckCircle,
  AlertCircle,
  Check,
  X,
  ShieldCheck,
  Radio,
  Volume2,
  VolumeX,
  Bell,
  AlertTriangle,
  MapPin,
  MessageSquare
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useEmergency } from '../context/EmergencyContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { dbService } from '../services/dbService.js';
import { smsService } from '../services/smsService.js';
import { soundEffects } from '../utils/soundEffects.js';

export function ContactsPage() {
  const { currentUser } = useAuth();
  const { emergencyStatus, activeIncident, resolveEmergency, triggerEmergency, lastKnownLocation } = useEmergency();
  const { t } = useLanguage();

  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Siren and Audio Test State
  const [isSirenTesting, setIsSirenTesting] = useState(false);
  const [liveIncidents, setLiveIncidents] = useState([]);
  const [pushStatus, setPushStatus] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(null);
  const [showConfirmStep, setShowConfirmStep] = useState(false);

  // Form Fields
  const [formData, setFormData] = useState({
    name: '',
    relationship: 'Family Member',
    phone: '',
    email: '',
    channel: 'SMS & PHONE CALL'
  });
  const [formError, setFormError] = useState('');

  // Test Notification state
  const [testResult, setTestResult] = useState(null);
  const [actionToast, setActionToast] = useState(null);

  const handleCallContact = async (contact) => {
    if (!contact?.phone) return;
    const res = await smsService.handleDirectCallAction(contact.phone, contact.name);
    if (res.callSid) {
      setActionToast(`📞 Real Twilio Call active to ${contact.name}! (SID: ${res.callSid}) Mobile phone is ringing.`);
    } else {
      setActionToast(`📞 Dialing ${contact.name} (${contact.phone})... Connecting real call!`);
    }
    setTimeout(() => setActionToast(null), 4000);
  };

  const handleSmsContact = async (contact) => {
    if (!contact?.phone) return;
    const res = await smsService.handleDirectSmsAction(contact.phone, standardAlertMessage, contact.name);
    if (res.smsSid) {
      setActionToast(`📱 Real Twilio SMS delivered to ${contact.name}! (SID: ${res.smsSid})`);
    } else {
      setActionToast(`📱 Real SMS dispatched to ${contact.name} (${contact.phone})!`);
    }
    setTimeout(() => setActionToast(null), 4000);
  };

  const handleSetPrimary = async (contactId) => {
    if (!currentUser?.uid) return;
    try {
      const updated = await dbService.setPrimaryEmergencyContact(currentUser.uid, contactId);
      setContacts(updated);
      const main = updated.find(c => c.id === contactId);
      setActionToast(`⭐ ${main?.name || 'Contact'} is now your Main Emergency Contact! (Will receive automated phone calls)`);
      setTimeout(() => setActionToast(null), 4500);
    } catch (err) {
      console.error('Error setting primary contact:', err);
    }
  };

  // Fetch contacts
  const loadContacts = async () => {
    if (!currentUser?.uid) {
      setContacts([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await dbService.getEmergencyContacts(currentUser.uid);
      setContacts(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContacts();
  }, [currentUser?.uid]);

  // Subscribe to real-time incidents from Firestore
  useEffect(() => {
    if (!currentUser?.uid) {
      setLiveIncidents([]);
      return;
    }
    const unsub = dbService.subscribeActiveIncidents(currentUser.uid, (list) => {
      setLiveIncidents(list || []);
    });
    return () => unsub();
  }, [currentUser?.uid]);

  // Cleanup siren if unmounting
  useEffect(() => {
    return () => {
      if (isSirenTesting) {
        soundEffects.stopSirenLoop();
      }
    };
  }, [isSirenTesting]);

  const activeAlert = (emergencyStatus !== 'IDLE' && emergencyStatus !== 'RESOLVED')
    ? activeIncident
    : liveIncidents.find(i => ['COUNTDOWN', 'CONFIRMED', 'NOTIFIED'].includes(i.status));

  const standardAlertMessage = smsService.buildEmergencyMessage({
    userName: currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User',
    alertType: activeAlert?.source || 'Emergency Alert',
    location: lastKnownLocation,
    time: new Date().toLocaleTimeString()
  });

  const multiSmsUrl = smsService.getMultiRecipientSmsUrl(contacts, standardAlertMessage);

  const handleToggleSirenTest = () => {
    if (isSirenTesting) {
      soundEffects.stopSirenLoop();
      setIsSirenTesting(false);
    } else {
      soundEffects.startSirenLoop();
      setIsSirenTesting(true);
    }
  };

  const handleEnablePush = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const res = await Notification.requestPermission();
        setPushStatus(res);
        if (res === 'granted') {
          new Notification('✅ SafePulse Emergency Receiver Armed', {
            body: 'Your device is armed to receive real-time emergency sirens and SMS triggers.',
            icon: '/favicon.ico'
          });
        }
      } catch (err) {
        console.warn('Push notification error:', err);
      }
    }
  };

  const openAddModal = () => {
    setIsEditing(null);
    setFormData({
      name: '',
      relationship: 'Family Member',
      phone: '',
      email: '',
      channel: 'SMS & PHONE CALL',
      isPrimary: contacts.length === 0
    });
    setFormError('');
    setShowConfirmStep(false);
    setIsModalOpen(true);
  };

  const openEditModal = (contact) => {
    setIsEditing(contact);
    setFormData({
      name: contact.name,
      relationship: contact.relationship,
      phone: contact.phone,
      email: contact.email || '',
      channel: 'SMS & PHONE CALL',
      isPrimary: Boolean(contact.isPrimary)
    });
    setFormError('');
    setShowConfirmStep(false);
    setIsModalOpen(true);
  };

  const validatePhone = (phone) => {
    const phoneRegex = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\./0-9]{7,14}$/;
    return phoneRegex.test(phone.trim());
  };

  const handleProceedToConfirm = (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim()) {
      return setFormError('Contact name is required.');
    }
    if (!validatePhone(formData.phone)) {
      return setFormError('Please provide a valid 10-digit phone number.');
    }

    setShowConfirmStep(true);
  };

  const handleFinalSave = async () => {
    if (!currentUser?.uid) return;
    try {
      if (isEditing) {
        await dbService.updateEmergencyContact(currentUser.uid, isEditing.id, formData);
        if (formData.isPrimary) {
          await dbService.setPrimaryEmergencyContact(currentUser.uid, isEditing.id);
        }
      } else {
        const created = await dbService.addEmergencyContact(currentUser.uid, formData);
        if (formData.isPrimary && created?.id) {
          await dbService.setPrimaryEmergencyContact(currentUser.uid, created.id);
        }
      }
      setIsModalOpen(false);
      loadContacts();
    } catch (err) {
      setFormError(err.message || 'Error saving contact.');
    }
  };

  const handleDelete = async (contactId) => {
    if (window.confirm('Are you sure you want to remove this emergency contact?')) {
      if (!currentUser?.uid) return;
      await dbService.deleteEmergencyContact(currentUser.uid, contactId);
      loadContacts();
    }
  };

  const handleTestAlert = async (contact) => {
    setTestResult({
      status: 'DELIVERED',
      contactName: contact.name,
      channel: 'SMS & PHONE CALL',
      contact,
      time: new Date().toLocaleTimeString()
    });
  };

  return (
    <div className="space-y-6 pb-12">
      
      {/* Clean Human-Friendly Header with Top Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            {t('contacts_title')}
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            {t('contacts_subtitle')}
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-glow to-electric-500 hover:from-cyan-400 hover:to-electric-400 text-navy-950 font-bold text-xs shadow-glow-cyan transition-all flex items-center space-x-2 self-start sm:self-auto cursor-pointer"
        >
          <UserPlus className="w-4 h-4 text-navy-950" />
          <span>+ {t('contacts_btn_add')}</span>
        </button>
      </div>

      {/* Emergency Dispatch Rule Banner */}
      <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 flex items-start space-x-3 text-xs text-slate-300">
        <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 shrink-0">
          <PhoneCall className="w-4 h-4" />
        </div>
        <div>
          <div className="font-bold text-white text-xs">
            {t('contacts_pipeline_title', 'Emergency Alert Rule: 1 Call to Main Contact + SMS to All Contacts')}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
            {t('contacts_pipeline_desc', 'When a fall, voice distress, or 1-click SOS triggers: SafePulse automatically calls your 1 Main Emergency Contact (marked with ⭐). Simultaneously, high-priority SMS alerts with live GPS location are delivered to ALL saved emergency contacts at the exact same time with zero popups.')}
          </div>
        </div>
      </div>

      {/* Device-Safe Action Feedback Toast */}
      {actionToast && (
        <div className="p-3.5 rounded-2xl bg-cyan-950/90 border border-cyan-400 text-cyan-200 text-xs font-mono flex items-center justify-between shadow-lg">
          <div className="flex items-center space-x-2">
            <Radio className="w-4 h-4 text-cyan-400 animate-pulse flex-shrink-0" />
            <span>{actionToast}</span>
          </div>
          <button onClick={() => setActionToast(null)} className="text-slate-400 hover:text-white text-xs font-bold px-2 py-0.5 cursor-pointer">✕</button>
        </div>
      )}

      {/* Test Notification Banner (if tested) */}
      {testResult && (
        <div className="p-4 rounded-2xl bg-navy-900 border border-cyan-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center space-x-3 text-xs">
            <div className="p-2 rounded-xl bg-safe-500/20 text-safe-400">
              <Radio className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <div className="font-bold text-white">
                Ready to Send Alert to {testResult.contactName}
              </div>
              <div className="text-slate-400 text-[11px] mt-0.5 font-mono">
                {testResult.contact?.phone}
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2 flex-wrap">
            {testResult.contact?.phone && (
              <>
                <button
                  type="button"
                  onClick={() => handleCallContact(testResult.contact)}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center space-x-1 shadow-sm transition-all"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>📞 Call Phone</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSmsContact(testResult.contact)}
                  className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center space-x-1 shadow-sm transition-all"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>📱 Send Real SMS</span>
                </button>
              </>
            )}
            <button
              onClick={() => setTestResult(null)}
              className="p-1 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Contacts Cards */}
      {loading ? (
        <div className="py-20 text-center text-slate-400 text-xs font-mono">
          {t('common_loading', 'Loading...')}
        </div>
      ) : contacts.length === 0 ? (
        <div className="py-16 text-center rounded-3xl bg-navy-900/50 border border-white/5 p-8">
          <Users className="w-12 h-12 mx-auto text-slate-600 mb-3" />
          <h3 className="text-base font-bold text-white">{t('contacts_empty', 'No Emergency Contacts Configured')}</h3>
          <button
            onClick={openAddModal}
            className="mt-5 px-5 py-2.5 rounded-xl bg-cyan-glow text-navy-950 font-bold text-xs"
          >
            {t('contacts_btn_add', 'Add Contact')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {contacts.map((contact) => (
            <motion.div
              key={contact.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`p-5 rounded-3xl bg-navy-900/70 border ${
                contact.isPrimary ? 'border-amber-500/50 shadow-glow-amber' : 'border-white/10'
              } glass-panel shadow-sm relative space-y-3`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-10 h-10 rounded-2xl bg-gradient-to-tr ${
                    contact.isPrimary ? 'from-amber-600 to-yellow-500 text-navy-950' : 'from-cyan-900 to-navy-800 text-white'
                  } border border-white/10 flex items-center justify-center font-bold text-base`}>
                    {contact.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="text-sm font-bold text-white">{contact.name}</h3>
                      {contact.isPrimary && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold font-mono">
                          ⭐ MAIN
                        </span>
                      )}
                    </div>
                    <div className="text-slate-400 text-xs">
                      {contact.relationship || t('contacts_relation_family', 'Family Member')}
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => openEditModal(contact)}
                    className="p-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 text-slate-300 hover:text-white transition-colors"
                    title={t('common_edit', 'Edit')}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(contact.id)}
                    className="p-1.5 rounded-lg bg-emergency-500/10 hover:bg-emergency-500/25 text-emergency-400 transition-colors"
                    title={t('common_delete', 'Delete')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Main Contact Toggle / Indicator */}
              <div className="pt-0.5">
                {contact.isPrimary ? (
                  <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] font-semibold flex items-center justify-between">
                    <span className="flex items-center space-x-1">
                      <span>⭐</span>
                      <span>{t('contacts_is_main_badge', 'Main Contact — Receives Emergency Calls')}</span>
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSetPrimary(contact.id)}
                    className="w-full py-1.5 px-3 rounded-xl bg-navy-950 hover:bg-navy-800 text-slate-300 hover:text-amber-300 border border-white/10 text-[11px] font-medium flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
                  >
                    <span>⭐ {t('contacts_set_as_main_btn', 'Set as Main Emergency Contact')}</span>
                  </button>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-navy-950/80 border border-white/5 space-y-1 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{t('contacts_phone_label', 'Phone Number')}:</span>
                  <span className="text-cyan-glow font-bold">{contact.phone}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
                  <span>{t('settings_gateway_title', 'Dispatch Mode')}:</span>
                  <span className="text-emerald-400 font-semibold">
                    {contact.isPrimary ? '📞 Automated Call + 📱 SMS' : '📱 SMS with Live GPS'}
                  </span>
                </div>
              </div>

              {/* Action Buttons: Direct Phone Call & Cellular SMS */}
              <div className="pt-2 flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => handleCallContact(contact)}
                  className="flex-1 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs flex items-center justify-center space-x-1.5 shadow-sm transition-all"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>📞 {t('contacts_call_btn', 'Call')} {contact.name}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSmsContact(contact)}
                  className="flex-1 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center justify-center space-x-1.5 shadow-sm transition-all"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>📱 {t('contacts_sms_btn', 'SMS')} {contact.name}</span>
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Add / Edit Contact Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg p-6 sm:p-8 rounded-3xl bg-navy-900 border border-white/10 glass-panel shadow-2xl relative"
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-xl font-bold text-white">
                    {isEditing ? t('common_edit', 'Edit') + ' ' + t('nav_contacts', 'Emergency Contact') : t('contacts_btn_add', 'Add Emergency Contact')}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {t('contacts_subtitle', 'Will receive simultaneous cellular SMS and emergency phone calls')}
                  </p>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {formError && (
                <div className="mb-4 p-3 rounded-xl bg-emergency-500/10 border border-emergency-500/30 text-emergency-400 text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {!showConfirmStep ? (
                /* Step 1: Input Fields */
                <form onSubmit={handleProceedToConfirm} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('contacts_name_label', 'Full Name')}</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. karthik"
                      className="w-full px-3.5 py-2.5 bg-navy-950 border border-white/10 rounded-xl text-white text-xs focus:outline-none focus:border-cyan-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('contacts_relation_label', 'Relationship')}</label>
                    <select
                      value={formData.relationship}
                      onChange={(e) => setFormData({ ...formData, relationship: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-navy-950 border border-white/10 rounded-xl text-white text-xs focus:outline-none focus:border-cyan-500 transition-colors"
                    >
                      <option value="Family Member">{t('contacts_relation_family', 'Family Member')}</option>
                      <option value="Sister">{t('contacts_relation_sister', 'Sister')}</option>
                      <option value="Brother">{t('contacts_relation_brother', 'Brother')}</option>
                      <option value="Parent">{t('contacts_relation_parent', 'Parent')}</option>
                      <option value="Friend">{t('contacts_relation_friend', 'Friend')}</option>
                      <option value="Doctor">{t('contacts_relation_doctor', 'Doctor')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">{t('contacts_phone_label', 'Phone Number')}</label>
                    <input
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder=""
                      className="w-full px-3.5 py-2.5 bg-navy-950 border border-white/10 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-cyan-500 transition-colors"
                    />
                  </div>

                  {/* Main Emergency Contact Checkbox */}
                  <label className="flex items-start space-x-2.5 p-3 rounded-xl bg-navy-950 border border-white/10 cursor-pointer hover:border-amber-500/40 transition-colors">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.isPrimary)}
                      onChange={(e) => setFormData({ ...formData, isPrimary: e.target.checked })}
                      className="w-4 h-4 rounded bg-navy-900 border-white/20 text-cyan-glow mt-0.5"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-white flex items-center space-x-1">
                        <span>⭐ {t('contacts_form_set_main', 'Set as Main Emergency Contact')}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {t('contacts_form_set_main_desc', 'This contact will receive automated emergency phone calls. (All contacts will receive simultaneous SMS alerts with live GPS).')}
                      </div>
                    </div>
                  </label>

                  <div className="flex justify-end space-x-3 pt-4 border-t border-white/5">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-300 font-semibold text-xs"
                    >
                      {t('contacts_cancel_btn', 'Cancel')}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-cyan-glow text-navy-950 font-bold text-xs shadow-glow-cyan"
                    >
                      {t('contacts_review_confirm_btn', 'Review & Confirm')}
                    </button>
                  </div>
                </form>
              ) : (
                /* Step 2: Confirmation View */
                <div className="space-y-5">
                  <div className="p-4 rounded-2xl bg-navy-950 border border-cyan-500/20 space-y-3">
                    <div className="flex items-center space-x-2 text-cyan-glow text-xs font-bold uppercase tracking-wider font-mono">
                      <ShieldCheck className="w-4 h-4" />
                      <span>{t('contacts_summary_title', 'Contact Verification Summary')}</span>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-400">{t('contacts_summary_name', 'Full Name:')}</span>
                        <span className="text-white font-semibold">{formData.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">{t('contacts_summary_relation', 'Relationship:')}</span>
                        <span className="text-slate-200">{formData.relationship}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">{t('contacts_summary_phone', 'Phone (SMS & Calls):')}</span>
                        <span className="text-cyan-glow font-mono font-semibold">{formData.phone}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Emergency Role:</span>
                        <span className={`font-mono font-bold ${formData.isPrimary ? 'text-amber-300' : 'text-slate-300'}`}>
                          {formData.isPrimary ? '⭐ MAIN (Automated Calls + SMS)' : '📱 SMS with Live GPS'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end space-x-3 pt-4 border-t border-white/5">
                    <button
                      type="button"
                      onClick={() => setShowConfirmStep(false)}
                      className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-300 font-semibold text-xs"
                    >
                      {t('contacts_btn_back_edit', 'Back to Edit')}
                    </button>
                    <button
                      type="button"
                      onClick={handleFinalSave}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-glow to-electric-500 text-navy-950 font-bold text-xs shadow-glow-cyan"
                    >
                      {t('contacts_btn_confirm_save', 'Confirm & Save Contact')}
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
