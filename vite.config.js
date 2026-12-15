import { defineConfig, transformWithOxc } from 'vite';

function jsAsJsxPlugin() {
  return {
    name: 'vite-plugin-js-as-jsx',
    enforce: 'pre',
    async transform(code, id) {
      if (!id.includes('node_modules') && id.endsWith('.js') && (code.includes('<') || code.includes('/>'))) {
        return transformWithOxc(code, id, { lang: 'jsx' });
      }
      return null;
    }
  };
}

// Built-in Telecom Carrier Gateway Dispatcher for Real Calls & SMS
// Runs in Node.js server environment — Bypasses all browser CORS restrictions
function telecomProxyPlugin() {
  function toE164(phone) {
    if (!phone) return '';
    const cleaned = String(phone).replace(/[^\d+]/g, '');
    if (cleaned.startsWith('+')) return cleaned;
    // If 10 digits, default to Indian +91
    if (cleaned.length === 10) return '+91' + cleaned;
    if (cleaned.length === 12 && cleaned.startsWith('91')) return '+' + cleaned;
    return '+' + cleaned;
  }

  function getTwilioDiagnostic(code, message) {
    if (code === 21608) {
      return 'Twilio Trial Account Restriction: You can only call or text verified numbers. Please add this phone number in your Twilio Console at: Console > Phone Numbers > Manage > Verified Caller IDs.';
    }
    if (code === 20003) {
      return 'Twilio Authentication Failed: Invalid Account SID or Auth Token. Please double-check your credentials in Settings.';
    }
    if (code === 21211) {
      return 'Invalid Phone Number: Please make sure the number includes the country code (e.g. +91 9876543210 for India, or +1 for US).';
    }
    if (code === 21606) {
      return 'The Twilio sender number is not capable of outbound phone calls or SMS.';
    }
    if (code === 21408) {
      return 'Permission to call this country is not enabled on your Twilio account. Check Geo Permissions in Twilio Console.';
    }
    return message || 'Twilio carrier dispatch error.';
  }

  return {
    name: 'telecom-dispatch-proxy',
    configureServer(server) {
      server.middlewares.use('/api/dispatch', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }

        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', async () => {
          try {
            const payload = JSON.parse(body || '{}');
            const { provider, action = 'all', twilioConfig, fast2smsApiKey, contacts, message } = payload;

            // 1. Check Twilio Configuration
            const sid = (twilioConfig?.accountSid || process.env.VITE_TWILIO_ACCOUNT_SID || '').trim();
            const token = (twilioConfig?.authToken || process.env.VITE_TWILIO_AUTH_TOKEN || '').trim();
            const fromNum = toE164(twilioConfig?.fromNumber || process.env.VITE_TWILIO_FROM_NUMBER || '');

            if (provider === 'twilio' || (sid && token && fromNum && !fast2smsApiKey)) {
              if (!sid || !token || !fromNum) {
                res.setHeader('Content-Type', 'application/json');
                res.statusCode = 200;
                res.end(JSON.stringify({
                  success: false,
                  realCarrierDelivered: false,
                  missingConfig: true,
                  error: 'Twilio Account SID, Auth Token, or Twilio Sender Number is missing. Please enter them in Settings.'
                }));
                return;
              }

              const authHeader = 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64');
              const results = [];
              const spokenMessage = 'Emergency alert for Sai Karthik. Fall detection or distress anomaly triggered. Live GPS location has been sent via SMS. Please check immediately.';
              const twiml = `<Response><Say voice="alice" language="en-IN">${spokenMessage}</Say></Response>`;

              const shouldCall = action === 'all' || action === 'call_only';
              const shouldSms = action === 'all' || action === 'sms_only';

              for (const c of (contacts || [])) {
                if (!c.phone) continue;
                const toNum = toE164(c.phone);
                let callRes = null;
                let smsRes = null;

                // A. Real Twilio Voice Call (Physically rings the mobile phone)
                if (shouldCall) {
                  try {
                    const callParams = new URLSearchParams();
                    callParams.append('To', toNum);
                    callParams.append('From', fromNum);
                    callParams.append('Twiml', twiml);

                    const callResponse = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
                      method: 'POST',
                      headers: {
                        'Authorization': authHeader,
                        'Content-Type': 'application/x-www-form-urlencoded'
                      },
                      body: callParams.toString()
                    });
                    callRes = await callResponse.json();
                  } catch (e) {
                    callRes = { error: e.message };
                  }
                }

                // B. Real Twilio SMS (Physically delivers SMS message)
                if (shouldSms) {
                  try {
                    const smsParams = new URLSearchParams();
                    smsParams.append('To', toNum);
                    smsParams.append('From', fromNum);
                    smsParams.append('Body', message || '🚨 SafePulse Emergency Alert for Sai Karthik!');

                    const smsResponse = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
                      method: 'POST',
                      headers: {
                        'Authorization': authHeader,
                        'Content-Type': 'application/x-www-form-urlencoded'
                      },
                      body: smsParams.toString()
                    });
                    smsRes = await smsResponse.json();
                  } catch (e) {
                    smsRes = { error: e.message };
                  }
                }

                const callSuccess = callRes ? (!callRes.code && !callRes.error && Boolean(callRes.sid)) : false;
                const smsSuccess = smsRes ? (!smsRes.code && !smsRes.error && Boolean(smsRes.sid)) : false;

                const callDiagnostic = callRes?.code ? getTwilioDiagnostic(callRes.code, callRes.message) : null;
                const smsDiagnostic = smsRes?.code ? getTwilioDiagnostic(smsRes.code, smsRes.message) : null;

                results.push({
                  phone: c.phone,
                  formattedPhone: toNum,
                  name: c.name,
                  callRes,
                  smsRes,
                  callSuccess,
                  smsSuccess,
                  callSid: callRes?.sid || null,
                  smsSid: smsRes?.sid || null,
                  callDiagnostic,
                  smsDiagnostic
                });
              }

              const hasCallSuccess = results.some(r => r.callSuccess);
              const hasSmsSuccess = results.some(r => r.smsSuccess);
              const isOverallSuccess = (shouldCall && shouldSms) ? (hasCallSuccess || hasSmsSuccess) : (shouldCall ? hasCallSuccess : hasSmsSuccess);

              // Collect any errors for diagnostic display
              const firstCallError = results.find(r => r.callRes?.code)?.callRes;
              const firstSmsError = results.find(r => r.smsRes?.code)?.smsRes;
              const diagnosticNote = firstCallError ? getTwilioDiagnostic(firstCallError.code, firstCallError.message) : (firstSmsError ? getTwilioDiagnostic(firstSmsError.code, firstSmsError.message) : null);

              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 200;
              res.end(JSON.stringify({
                success: isOverallSuccess,
                realCarrierDelivered: isOverallSuccess,
                provider: 'Twilio Cloud Telephony (Real Phone Calls & SMS)',
                results,
                hasCallSuccess,
                hasSmsSuccess,
                diagnosticNote,
                notes: isOverallSuccess
                  ? 'Real phone calls and SMS transmitted via Twilio Telecom Network!'
                  : (diagnosticNote || 'Twilio carrier dispatch was attempted but encountered carrier restrictions.')
              }));
              return;
            }

            // 2. Check Fast2SMS Configuration (Indian Numbers)
            const fastKey = (fast2smsApiKey || process.env.VITE_FAST2SMS_API_KEY || '').trim();
            if (provider === 'fast2sms' || fastKey) {
              if (!fastKey) {
                res.setHeader('Content-Type', 'application/json');
                res.statusCode = 200;
                res.end(JSON.stringify({
                  success: false,
                  realCarrierDelivered: false,
                  missingConfig: true,
                  error: 'Fast2SMS API Key is missing. Please enter your API key in Settings.'
                }));
                return;
              }

              const rawNumbers = (contacts || [])
                .map(c => (c.phone || '').replace(/\D/g, '').slice(-10))
                .filter(n => n.length === 10);

              if (rawNumbers.length > 0) {
                try {
                  const fastResp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
                    method: 'POST',
                    headers: {
                      'authorization': fastKey,
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                      route: 'q',
                      message: (message || 'Emergency Alert for Sai Karthik').substring(0, 160),
                      language: 'english',
                      flash: 0,
                      numbers: rawNumbers.join(',')
                    })
                  });
                  const fastData = await fastResp.json();
                  const fastSuccess = fastData.return === true || fastData.status_code === 200;
                  res.setHeader('Content-Type', 'application/json');
                  res.statusCode = 200;
                  res.end(JSON.stringify({
                    success: fastSuccess,
                    realCarrierDelivered: fastSuccess,
                    provider: 'Fast2SMS India Carrier (Real Physical SMS)',
                    data: fastData,
                    notes: fastSuccess
                      ? `Real SMS dispatched to ${rawNumbers.length} Indian mobile number(s)!`
                      : (fastData.message || 'Fast2SMS API error. Check your API key and balance at fast2sms.com.')
                  }));
                  return;
                } catch (e) {
                  res.setHeader('Content-Type', 'application/json');
                  res.statusCode = 200;
                  res.end(JSON.stringify({ success: false, error: e.message }));
                  return;
                }
              } else {
                res.setHeader('Content-Type', 'application/json');
                res.statusCode = 200;
                res.end(JSON.stringify({
                  success: false,
                  error: 'No 10-digit Indian phone numbers found among the contacts to send Fast2SMS.'
                }));
                return;
              }
            }

            // 3. Fallback: No credentials provided
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 200;
            res.end(JSON.stringify({
              success: false,
              needsConfig: true,
              realCarrierDelivered: false,
              reason: 'No Twilio or Fast2SMS API key configured yet. Select Direct Device Telephony for free direct calling, or enter Twilio credentials.'
            }));
          } catch (err) {
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
        });
      });
    }
  };
}

export default defineConfig({
  plugins: [
    jsAsJsxPlugin(),
    telecomProxyPlugin()
  ],
  build: {
    rolldownOptions: {
      moduleTypes: {
        '.js': 'jsx'
      }
    }
  },
  optimizeDeps: {
    rolldownOptions: {
      moduleTypes: {
        '.js': 'jsx'
      }
    }
  },
  server: {
    host: true,
    port: 3000,
    open: false,
    allowedHosts: true
  }
});
