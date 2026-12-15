/**
 * High-Precision Pose Skeleton & Facial Biometrics Canvas Renderer
 * Focused cleanly on Body Skeleton, Eyebrows, and Nose/Nostril Tracking
 * (Eyes, Lips, and Ears removed per user request for a cleaner look)
 */

// Body Skeleton Connections (Torso & Limbs)
const BODY_CONNECTIONS = [
  // Shoulders & Torso
  [11, 12],
  [11, 23], [12, 24],
  [23, 24],
  // Left arm
  [11, 13], [13, 15],
  // Right arm
  [12, 14], [14, 16],
  // Left leg
  [23, 25], [25, 27], [27, 29], [29, 31],
  // Right leg
  [24, 26], [26, 28], [28, 30], [30, 32]
];

export function renderPoseLandmarks(ctx, landmarks, width, height, opts = {}) {
  if (!ctx || !landmarks || landmarks.length === 0) return;

  const options = typeof opts === 'boolean' ? { isFallRisk: opts } : opts;
  const isFallRisk = Boolean(options.isFallRisk || options.riskScore > 60);
  const posture = options.posture || (isFallRisk ? 'RECUMBENT_COLLAPSED' : 'UPRIGHT');
  const torsoAngle = options.torsoAngle || 0;

  ctx.clearRect(0, 0, width, height);

  // Theme colors
  let strokeColor = '#00F0FF'; // Cyan for upright safe
  let glowColor = 'rgba(0, 240, 255, 0.7)';
  if (isFallRisk || posture === 'RECUMBENT_COLLAPSED') {
    strokeColor = '#EF4444'; // Red alert
    glowColor = 'rgba(239, 68, 68, 0.9)';
  } else if (posture === 'BENDING' || posture === 'SITTING_OR_LOW') {
    strokeColor = '#F59E0B'; // Amber safe motion
    glowColor = 'rgba(245, 158, 11, 0.75)';
  }

  // 1. Draw Body Skeleton Segments (Limbs & Torso)
  ctx.save();
  ctx.lineWidth = isFallRisk ? 3.5 : 2.5;
  ctx.strokeStyle = strokeColor;
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = isFallRisk ? 12 : 8;

  BODY_CONNECTIONS.forEach(([startIdx, endIdx]) => {
    const start = landmarks[startIdx];
    const end = landmarks[endIdx];

    if (
      start &&
      end &&
      (start.visibility === undefined || start.visibility > 0.35) &&
      (end.visibility === undefined || end.visibility > 0.35)
    ) {
      ctx.beginPath();
      ctx.moveTo(start.x * width, start.y * height);
      ctx.lineTo(end.x * width, end.y * height);
      ctx.stroke();
    }
  });
  ctx.restore();

  // 2. Clean Face Biometrics (Only Eyebrows and Nose/Nostrils; Ears, Lips, and Eyes removed)
  renderFaceBiometrics(ctx, landmarks, width, height, strokeColor, glowColor, isFallRisk);

  // 3. Torso Vector (Mid-Shoulder to Mid-Hip) with Angle Tag
  const lShoulder = landmarks[11];
  const rShoulder = landmarks[12];
  const lHip = landmarks[23];
  const rHip = landmarks[24];

  if (lShoulder && rShoulder && lHip && rHip) {
    const midShoulderX = ((lShoulder.x + rShoulder.x) / 2) * width;
    const midShoulderY = ((lShoulder.y + rShoulder.y) / 2) * height;
    const midHipX = ((lHip.x + rHip.x) / 2) * width;
    const midHipY = ((lHip.y + rHip.y) / 2) * height;

    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = isFallRisk ? '#DC2626' : '#38BDF8';
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = isFallRisk ? 12 : 8;
    ctx.beginPath();
    ctx.moveTo(midShoulderX, midShoulderY);
    ctx.lineTo(midHipX, midHipY);
    ctx.stroke();

    if (torsoAngle > 0) {
      const tagX = (midShoulderX + midHipX) / 2 + 14;
      const tagY = (midShoulderY + midHipY) / 2;
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = isFallRisk ? '#EF4444' : '#00F0FF';
      ctx.fillText(`${torsoAngle}° tilt`, tagX, tagY);
    }
    ctx.restore();
  }

  // 4. Bounding Box around Core Body (Only if full body detected)
  let minX = 1, maxX = 0, minY = 1, maxY = 0;
  let validPoints = 0;
  landmarks.forEach((pt, idx) => {
    if (idx >= 11 && pt && (pt.visibility === undefined || pt.visibility > 0.35)) {
      minX = Math.min(minX, pt.x);
      maxX = Math.max(maxX, pt.x);
      minY = Math.min(minY, pt.y);
      maxY = Math.max(maxY, pt.y);
      validPoints++;
    }
  });

  if (validPoints >= 6) {
    const pad = 12;
    const bx = Math.max(0, minX * width - pad);
    const by = Math.max(0, minY * height - pad);
    const bw = Math.min(width - bx, (maxX - minX) * width + pad * 2);
    const bh = Math.min(height - by, (maxY - minY) * height + pad * 2);

    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = isFallRisk ? 'rgba(239, 68, 68, 0.7)' : 'rgba(0, 240, 255, 0.35)';
    ctx.strokeRect(bx, by, bw, bh);
    ctx.restore();
  }

  // 5. Draw Body Joint Anchor Dots (Index >= 11)
  ctx.save();
  ctx.shadowBlur = 4;
  landmarks.forEach((pt, idx) => {
    if (idx < 11) return; // Skip face indices
    if (!pt || (pt.visibility !== undefined && pt.visibility < 0.35)) return;

    const px = pt.x * width;
    const py = pt.y * height;

    ctx.beginPath();
    if ([11, 12, 23, 24].includes(idx)) {
      ctx.arc(px, py, 6, 0, 2 * Math.PI);
      ctx.fillStyle = isFallRisk ? '#EF4444' : '#F59E0B';
    } else {
      ctx.arc(px, py, 4, 0, 2 * Math.PI);
      ctx.fillStyle = isFallRisk ? '#FCA5A5' : '#38BDF8';
    }
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  ctx.restore();
}

/**
 * Clean Facial Biometrics Renderer: Eyebrows and Nose/Nostrils only
 */
function renderFaceBiometrics(ctx, landmarks, width, height, strokeColor, glowColor, isFallRisk) {
  const ptNose = landmarks[0];
  const ptLEInner = landmarks[1];
  const ptLE = landmarks[2];
  const ptLEOuter = landmarks[3];
  const ptREInner = landmarks[4];
  const ptRE = landmarks[5];
  const ptREOuter = landmarks[6];
  const ptMouthL = landmarks[9];
  const ptMouthR = landmarks[10];

  if (!ptNose && (!ptLE || !ptRE)) return;

  const toPx = (pt) => (pt && (pt.visibility === undefined || pt.visibility > 0.25))
    ? { x: pt.x * width, y: pt.y * height }
    : null;

  const nose = toPx(ptNose);
  const leInner = toPx(ptLEInner);
  const le = toPx(ptLE);
  const leOuter = toPx(ptLEOuter);
  const reInner = toPx(ptREInner);
  const re = toPx(ptRE);
  const reOuter = toPx(ptREOuter);
  const mouthL = toPx(ptMouthL);
  const mouthR = toPx(ptMouthR);

  // Compute head geometry from eyes and nose
  let eyeDist = 60;
  let faceAngle = 0;
  let eyeMidX = width * 0.5;
  let eyeMidY = height * 0.3;

  if (le && re) {
    const dx = le.x - re.x;
    const dy = le.y - re.y;
    eyeDist = Math.max(20, Math.hypot(dx, dy));
    faceAngle = Math.atan2(dy, dx);
    eyeMidX = (le.x + re.x) / 2;
    eyeMidY = (le.y + re.y) / 2;
  } else if (nose) {
    eyeMidX = nose.x;
    eyeMidY = nose.y - 50;
  }

  const cosA = Math.cos(faceAngle);
  const sinA = Math.sin(faceAngle);
  // Head vectors: up towards forehead, down towards mouth
  const upX = sinA;
  const upY = -cosA;
  const downX = -sinA;
  const downY = cosA;

  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = isFallRisk ? 8 : 5;

  const drawAnchorDot = (x, y, radius = 3.2, fillColor = '#38BDF8') => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = isFallRisk ? '#FCA5A5' : fillColor;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };

  // =============================================================
  // 1. EYEBROWS (Left & Right Arches with Clean Landmark Anchors)
  // =============================================================
  const browRise = eyeDist * 0.32;
  const browPeakExtra = eyeDist * 0.08;

  // Left Eyebrow (subject's left / screen right)
  if (le) {
    const bInX = (leInner ? leInner.x : le.x - eyeDist * 0.22) + upX * (browRise * 0.85);
    const bInY = (leInner ? leInner.y : le.y) + upY * (browRise * 0.85);
    const bPeakX = le.x + upX * (browRise + browPeakExtra);
    const bPeakY = le.y + upY * (browRise + browPeakExtra);
    const bOutX = (leOuter ? leOuter.x : le.x + eyeDist * 0.24) + upX * (browRise * 0.65) + cosA * (eyeDist * 0.06);
    const bOutY = (leOuter ? leOuter.y : le.y) + upY * (browRise * 0.65) + sinA * (eyeDist * 0.06);

    ctx.beginPath();
    ctx.moveTo(bInX, bInY);
    ctx.quadraticCurveTo(bPeakX, bPeakY, bOutX, bOutY);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = strokeColor;
    ctx.stroke();

    drawAnchorDot(bInX, bInY, 2.8, '#00F0FF');
    drawAnchorDot((bInX + bPeakX) / 2, (bInY + bPeakY) / 2, 2.4, '#38BDF8');
    drawAnchorDot(bPeakX, bPeakY, 3.2, '#00F0FF');
    drawAnchorDot(bOutX, bOutY, 2.8, '#38BDF8');
  }

  // Right Eyebrow (subject's right / screen left)
  if (re) {
    const bInX = (reInner ? reInner.x : re.x + eyeDist * 0.22) + upX * (browRise * 0.85);
    const bInY = (reInner ? reInner.y : re.y) + upY * (browRise * 0.85);
    const bPeakX = re.x + upX * (browRise + browPeakExtra);
    const bPeakY = re.y + upY * (browRise + browPeakExtra);
    const bOutX = (reOuter ? reOuter.x : re.x - eyeDist * 0.24) + upX * (browRise * 0.65) - cosA * (eyeDist * 0.06);
    const bOutY = (reOuter ? reOuter.y : re.y) + upY * (browRise * 0.65) - sinA * (eyeDist * 0.06);

    ctx.beginPath();
    ctx.moveTo(bInX, bInY);
    ctx.quadraticCurveTo(bPeakX, bPeakY, bOutX, bOutY);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = strokeColor;
    ctx.stroke();

    drawAnchorDot(bInX, bInY, 2.8, '#00F0FF');
    drawAnchorDot((bInX + bPeakX) / 2, (bInY + bPeakY) / 2, 2.4, '#38BDF8');
    drawAnchorDot(bPeakX, bPeakY, 3.2, '#00F0FF');
    drawAnchorDot(bOutX, bOutY, 2.8, '#38BDF8');
  }

  // =============================================================
  // 2. NOSE & NOSTRILS / NOSE HOLES (Accurate Alar & Openings)
  // =============================================================
  if (nose) {
    // Central Nose Bridge Line (from eye level down to nose tip)
    ctx.beginPath();
    ctx.moveTo(eyeMidX, eyeMidY);
    ctx.lineTo(nose.x, nose.y);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = strokeColor;
    ctx.stroke();

    drawAnchorDot(eyeMidX, eyeMidY, 2.6, '#38BDF8');
    drawAnchorDot(nose.x, nose.y, 4.0, '#00F0FF');

    // Nostril Base Calculation
    const mouthMidY = (mouthL && mouthR) ? (mouthL.y + mouthR.y) / 2 : nose.y + eyeDist * 0.55;
    const noseToMouth = Math.max(18, mouthMidY - nose.y);
    const nostrilDrop = Math.min(noseToMouth * 0.32, eyeDist * 0.22);

    const nostrilBaseX = nose.x + downX * nostrilDrop;
    const nostrilBaseY = nose.y + downY * nostrilDrop;

    const nostrilSpan = eyeDist * 0.24; // Distance between nostrils
    const nRadX = Math.max(3.8, eyeDist * 0.058); // Nostril hole width
    const nRadY = Math.max(2.6, eyeDist * 0.042); // Nostril hole height

    // Left nostril center (screen right side)
    const lNostrilX = nostrilBaseX + cosA * (nostrilSpan * 0.52);
    const lNostrilY = nostrilBaseY + sinA * (nostrilSpan * 0.52);

    // Right nostril center (screen left side)
    const rNostrilX = nostrilBaseX - cosA * (nostrilSpan * 0.52);
    const rNostrilY = nostrilBaseY - sinA * (nostrilSpan * 0.52);

    // Draw Left Nostril Hole (elliptical opening)
    ctx.save();
    ctx.translate(lNostrilX, lNostrilY);
    ctx.rotate(faceAngle + 0.25);
    ctx.beginPath();
    ctx.ellipse(0, 0, nRadX, nRadY, 0, 0, 2 * Math.PI);
    ctx.fillStyle = isFallRisk ? 'rgba(239, 68, 68, 0.35)' : 'rgba(0, 240, 255, 0.25)';
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Draw Right Nostril Hole (elliptical opening)
    ctx.save();
    ctx.translate(rNostrilX, rNostrilY);
    ctx.rotate(faceAngle - 0.25);
    ctx.beginPath();
    ctx.ellipse(0, 0, nRadX, nRadY, 0, 0, 2 * Math.PI);
    ctx.fillStyle = isFallRisk ? 'rgba(239, 68, 68, 0.35)' : 'rgba(0, 240, 255, 0.25)';
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Left and Right Nostril Rim Anchors
    drawAnchorDot(lNostrilX, lNostrilY, 2.6, '#00F0FF');
    drawAnchorDot(rNostrilX, rNostrilY, 2.6, '#00F0FF');

    // Nasal Alar Crease (wings wrapping around nostrils)
    ctx.beginPath();
    ctx.moveTo(nose.x, nose.y);
    ctx.quadraticCurveTo(
      lNostrilX + cosA * (nRadX * 1.5),
      lNostrilY + sinA * (nRadX * 1.5),
      nostrilBaseX + cosA * (nostrilSpan * 0.22),
      nostrilBaseY + sinA * (nostrilSpan * 0.22)
    );
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = strokeColor;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(nose.x, nose.y);
    ctx.quadraticCurveTo(
      rNostrilX - cosA * (nRadX * 1.5),
      rNostrilY - sinA * (nRadX * 1.5),
      nostrilBaseX - cosA * (nostrilSpan * 0.22),
      nostrilBaseY - sinA * (nostrilSpan * 0.22)
    );
    ctx.stroke();

    // Central Septum / Columella dividing line
    ctx.beginPath();
    ctx.moveTo(nose.x, nose.y);
    ctx.lineTo(nostrilBaseX, nostrilBaseY);
    ctx.lineWidth = 2.0;
    ctx.stroke();
    drawAnchorDot(nostrilBaseX, nostrilBaseY, 2.8, '#38BDF8');
  }

  ctx.restore();
}
