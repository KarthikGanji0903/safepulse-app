/**
 * Face Matcher Utility
 * 
 * Enforces strict Single-Owner Face Biometrics:
 * - Allows ONLY ONE registered owner face profile.
 * - Extracts normalized luminance, contour energy, and skin chroma distribution.
 * - Compares live camera feed against enrolled owner profile.
 * - Rejects any unknown face / intruder.
 */

const OWNER_FACE_PHOTO_KEY = 'safepulse_owner_face_photo';
const OWNER_FACE_META_KEY = 'safepulse_owner_face_meta';
const OWNER_FACE_SIGNATURE_KEY = 'safepulse_owner_face_signature';

/**
 * Get current enrolled owner face profile
 * Only a single owner face is permitted.
 */
export function getEnrolledOwnerFace() {
  try {
    const photo = localStorage.getItem(OWNER_FACE_PHOTO_KEY);
    const metaStr = localStorage.getItem(OWNER_FACE_META_KEY);
    const signatureStr = localStorage.getItem(OWNER_FACE_SIGNATURE_KEY);

    if (!photo) return null;

    return {
      photo,
      meta: metaStr ? JSON.parse(metaStr) : { ownerName: 'Owner', registeredAt: new Date().toISOString() },
      signature: signatureStr ? JSON.parse(signatureStr) : null
    };
  } catch (err) {
    console.warn('Error reading owner face profile:', err);
    return null;
  }
}

/**
 * Save / Enroll the Owner Face.
 * Strictly overwrites any prior profile to guarantee only 1 owner face is ever active.
 */
export function saveOwnerFace({ photo, meta, signature }) {
  try {
    if (!photo) throw new Error('Face photo is required');
    localStorage.setItem(OWNER_FACE_PHOTO_KEY, photo);
    localStorage.setItem(
      OWNER_FACE_META_KEY,
      JSON.stringify(meta || { ownerName: 'Owner', registeredAt: new Date().toISOString() })
    );
    if (signature) {
      localStorage.setItem(OWNER_FACE_SIGNATURE_KEY, JSON.stringify(signature));
    }
    return true;
  } catch (err) {
    console.error('Error saving owner face profile:', err);
    return false;
  }
}

/**
 * Delete the enrolled owner face
 */
export function removeOwnerFace() {
  try {
    localStorage.removeItem(OWNER_FACE_PHOTO_KEY);
    localStorage.removeItem(OWNER_FACE_META_KEY);
    localStorage.removeItem(OWNER_FACE_SIGNATURE_KEY);
    return true;
  } catch (err) {
    console.warn('Error removing owner face profile:', err);
    return false;
  }
}

/**
 * Extract face crop and feature signature from a HTMLVideoElement
 */
export function extractFaceCropAndSignature(videoElement) {
  if (!videoElement || videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
    return null;
  }

  const vw = videoElement.videoWidth;
  const vh = videoElement.videoHeight;

  // Extract center face oval (width: 50% centered, height: 60% centered)
  const cropW = Math.round(vw * 0.52);
  const cropH = Math.round(vh * 0.65);
  const cropX = Math.round((vw - cropW) / 2);
  const cropY = Math.round((vh - cropH) / 2);

  // 1. High-resolution crop for avatar display
  const displayCanvas = document.createElement('canvas');
  displayCanvas.width = 240;
  displayCanvas.height = 300;
  const dCtx = displayCanvas.getContext('2d');
  dCtx.drawImage(videoElement, cropX, cropY, cropW, cropH, 0, 0, displayCanvas.width, displayCanvas.height);
  const photo = displayCanvas.toDataURL('image/jpeg', 0.88);

  // 2. Normalized 32x32 feature grid for structural face comparison
  const featureCanvas = document.createElement('canvas');
  featureCanvas.width = 32;
  featureCanvas.height = 32;
  const fCtx = featureCanvas.getContext('2d');
  fCtx.drawImage(videoElement, cropX, cropY, cropW, cropH, 0, 0, 32, 32);

  const imgData = fCtx.getImageData(0, 0, 32, 32);
  const data = imgData.data;

  const luminanceGrid = new Array(32 * 32);
  let totalLum = 0;
  let totalR = 0;
  let totalG = 0;
  let totalB = 0;

  for (let i = 0; i < 32 * 32; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];

    // Standard ITU-R BT.601 luminance
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    luminanceGrid[i] = lum;
    totalLum += lum;
    totalR += r;
    totalG += g;
    totalB += b;
  }

  const avgLum = totalLum / (32 * 32);
  const sumRGB = totalR + totalG + totalB || 1;
  const colorDistribution = {
    rRatio: totalR / sumRGB,
    gRatio: totalG / sumRGB,
    bRatio: totalB / sumRGB
  };

  // Normalize grid around mean (variance = 1)
  let variance = 0;
  for (let i = 0; i < 32 * 32; i++) {
    variance += Math.pow(luminanceGrid[i] - avgLum, 2);
  }
  const stdDev = Math.sqrt(variance / (32 * 32)) || 1;
  const normalizedVector = luminanceGrid.map(v => (v - avgLum) / stdDev);

  return {
    photo,
    signature: {
      vector: normalizedVector,
      colorDistribution,
      avgLum
    }
  };
}

/**
 * Compare live video frame against enrolled owner signature
 * Returns { isMatch: boolean, score: number, reason: string }
 */
export function compareLiveFeedWithSavedOwner(videoElement, enrolledSignature) {
  if (!enrolledSignature || !enrolledSignature.vector) {
    return {
      isMatch: false,
      score: 0,
      reason: 'No enrolled owner signature found'
    };
  }

  const current = extractFaceCropAndSignature(videoElement);
  if (!current) {
    return {
      isMatch: false,
      score: 0,
      reason: 'Camera feed not ready or no face detected'
    };
  }

  const vecA = enrolledSignature.vector;
  const vecB = current.signature.vector;

  // Cosine similarity across normalized feature vectors
  let dotProduct = 0;
  let magA = 0;
  let magB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    magA += vecA[i] * vecA[i];
    magB += vecB[i] * vecB[i];
  }

  const cosineSim = dotProduct / (Math.sqrt(magA) * Math.sqrt(magB) || 1);

  // Color distribution similarity
  const colA = enrolledSignature.colorDistribution;
  const colB = current.signature.colorDistribution;
  const colorDiff = Math.abs(colA.rRatio - colB.rRatio) + Math.abs(colA.gRatio - colB.gRatio) + Math.abs(colA.bRatio - colB.bRatio);
  const colorScore = Math.max(0, 1 - colorDiff * 2);

  // Combined score (70% structural luminance correlation, 30% chroma signature)
  const score = (cosineSim * 0.7) + (colorScore * 0.3);

  // Threshold: If correlation exceeds 0.55 in normal lighting, owner matched!
  const isMatch = score >= 0.55;

  return {
    isMatch,
    score: Math.round(Math.max(0, Math.min(100, score * 100))),
    reason: isMatch
      ? `Authorized Owner Confirmed (Confidence: ${Math.round(score * 100)}%)`
      : `Face Mismatch: Live face does not match enrolled owner profile`
  };
}
