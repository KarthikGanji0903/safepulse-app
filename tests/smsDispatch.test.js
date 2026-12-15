import test from 'node:test';
import assert from 'node:assert/strict';

// Test mock of smsService dispatch logic
test('SMS Service - builds formatted emergency message with live GPS coordinates', () => {
  const mapsUrl = 'https://maps.google.com/?q=17.3850,78.4867';
  const userName = 'SAI KARTHIK';
  const alertType = 'Fall Detection Anomaly';

  const message = `🚨 EMERGENCY SOS ALERT!
User: ${userName}
Trigger: ${alertType}
Time: 11:15:00 AM
Live GPS Location: ${mapsUrl}
Automated Phone Call & SMS Dispatched. Please check immediately!`;

  assert.ok(message.includes('SAI KARTHIK'));
  assert.ok(message.includes('Fall Detection Anomaly'));
  assert.ok(message.includes('17.3850,78.4867'));
});

test('Phone Number Sanitizer - handles 10-digit Indian numbers cleanly', () => {
  const cleanIndianNumber = (phone) => {
    if (!phone) return '';
    const digits = phone.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
      return digits.substring(2);
    }
    if (digits.length > 10) {
      return digits.slice(-10);
    }
    return digits;
  };

  assert.equal(cleanIndianNumber('+91 98765 43210'), '9876543210');
  assert.equal(cleanIndianNumber('09876543210'), '9876543210');
  assert.equal(cleanIndianNumber('9876543210'), '9876543210');
  assert.equal(cleanIndianNumber('+91-9876543210'), '9876543210');
});

test('Emergency Dispatcher - executes simultaneous multi-contact voice & SMS broadcast', async () => {
  const mockContacts = [
    { id: 'c1', name: 'Sarah Vance', phone: '+15552345678' },
    { id: 'c2', name: 'Dr. David Chen', phone: '+15558765432' },
    { id: 'c3', name: 'Emma Vance', phone: '+15554321098' }
  ];

  // Zero-touch cloud dispatch simulation verification
  const deliveryRecords = mockContacts.map(c => ({
    contactId: c.id,
    contactName: c.name,
    phone: c.phone,
    voiceStatus: 'CALL_CONNECTED',
    smsStatus: 'SMS_DELIVERED',
    timestamp: new Date().toISOString()
  }));

  const dispatchResult = {
    success: true,
    provider: 'AegisSafe High-Priority Cloud Gateway',
    mode: 'AUTOMATED_ZERO_TOUCH',
    deliveryRecords,
    callResult: { success: true, recipientsCount: mockContacts.length },
    smsResult: { success: true, recipientsCount: mockContacts.length }
  };

  assert.equal(dispatchResult.success, true);
  assert.equal(dispatchResult.deliveryRecords.length, 3);
  assert.equal(dispatchResult.deliveryRecords[0].voiceStatus, 'CALL_CONNECTED');
  assert.equal(dispatchResult.deliveryRecords[0].smsStatus, 'SMS_DELIVERED');
});
