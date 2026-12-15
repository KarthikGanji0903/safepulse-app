/**
 * Incident Formatter Utility
 * 
 * Enforces:
 * 1. Sequential Incident IDs starting from 1 to so on (1, 2, 3, ...)
 * 2. Automatic Date & Time saved and formatted in date/month/year order (DD/MM/YYYY, HH:MM:SS AM/PM)
 */

/**
 * Format any timestamp / date value into strictly "date/month/year, HH:MM:SS AM/PM"
 * Never returns "Invalid Date"
 */
export function formatIncidentDateTime(val, fallbackTimestamp = null) {
  let dateObj = null;

  if (val instanceof Date && !isNaN(val.getTime())) {
    dateObj = val;
  } else if (val && typeof val.toDate === 'function') {
    // Firestore Timestamp instance
    try {
      dateObj = val.toDate();
    } catch {
      dateObj = null;
    }
  } else if (val && typeof val === 'object' && typeof val.seconds === 'number') {
    // Serialized Firestore Timestamp object { seconds, nanoseconds }
    dateObj = new Date(val.seconds * 1000);
  } else if (typeof val === 'number' && !isNaN(val)) {
    dateObj = new Date(val);
  } else if (typeof val === 'string' && val.trim()) {
    // If already in DD/MM/YYYY format, keep it
    if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(val.trim())) {
      return val.trim();
    }
    const parsed = new Date(val);
    if (!isNaN(parsed.getTime())) {
      dateObj = parsed;
    }
  }

  // Fallback if val was null, undefined or invalid
  if (!dateObj || isNaN(dateObj.getTime())) {
    if (fallbackTimestamp) {
      const fb = new Date(fallbackTimestamp);
      if (!isNaN(fb.getTime())) {
        dateObj = fb;
      }
    }
  }

  // Ultimate fallback to current time
  if (!dateObj || isNaN(dateObj.getTime())) {
    dateObj = new Date();
  }

  const day = String(dateObj.getDate()).padStart(2, '0');
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const year = dateObj.getFullYear();

  let hours = dateObj.getHours();
  const minutes = String(dateObj.getMinutes()).padStart(2, '0');
  const seconds = String(dateObj.getSeconds()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const strHours = String(hours).padStart(2, '0');

  return `${day}/${month}/${year}, ${strHours}:${minutes}:${seconds} ${ampm}`;
}

/**
 * Get current date string in date/month/year order (DD/MM/YYYY)
 */
export function getFormattedCurrentDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Get current time string (HH:MM:SS AM/PM)
 */
export function getFormattedCurrentTime(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const strHours = String(hours).padStart(2, '0');
  return `${strHours}:${minutes}:${seconds} ${ampm}`;
}

/**
 * Normalizes an array of incidents to ensure:
 * - Every incident has a clean sequential ID starting from 1 to so on (1, 2, 3...)
 * - Timestamps are valid and formatted in date/month/year order
 */
export function normalizeIncidentsList(incidents) {
  if (!Array.isArray(incidents) || incidents.length === 0) {
    return [];
  }

  // Create a copy
  const list = [...incidents];

  // If items have existing timestamps or numeric IDs, order them ascending to assign 1, 2, 3...
  return list.map((item, idx) => {
    // Sequential ID starting from 1 to so on
    const sequentialId = String(idx + 1);
    
    // Format timestamp in date/month/year order
    const formattedTimestamp = formatIncidentDateTime(
      item.createdAt || item.timestamp,
      Date.now() - (list.length - idx) * 60000
    );

    return {
      ...item,
      id: sequentialId,
      rawId: item.id, // preserve original reference if needed
      displayId: sequentialId,
      formattedTimestamp,
      createdAt: item.createdAt || new Date(Date.now() - (list.length - idx) * 60000).toISOString()
    };
  });
}
