/**
 * Modular Fall Detection Engine
 * Evaluates posture, kinematic velocity, torso angle, and temporal consistency
 * based on MediaPipe 33-point body landmarks.
 */

export class FallDetector {
  constructor(config = {}) {
    // Configurable thresholds
    this.torsoAngleThreshold = config.torsoAngleThreshold || 55; // degrees from vertical
    this.aspectRatioThreshold = config.aspectRatioThreshold || 1.05; // width / height
    this.dropVelocityThreshold = config.dropVelocityThreshold || 0.35; // normalized units / sec
    this.temporalThresholdMs = config.temporalThresholdMs || 1200; // time recumbent to confirm fall
    this.cooldownPeriodMs = config.cooldownPeriodMs || 15000; // prevent rapid re-triggering

    // State tracking
    this.prevHipY = null;
    this.prevTimestamp = null;
    this.recumbentStartTime = null;
    this.lastTriggerTime = -Infinity;
    this.postureHistory = [];
  }

  setSensitivity(level) {
    if (level === 'high') {
      this.torsoAngleThreshold = 45;
      this.aspectRatioThreshold = 0.95;
      this.temporalThresholdMs = 800;
    } else if (level === 'low') {
      this.torsoAngleThreshold = 65;
      this.aspectRatioThreshold = 1.25;
      this.temporalThresholdMs = 1800;
    } else {
      // medium default
      this.torsoAngleThreshold = 55;
      this.aspectRatioThreshold = 1.05;
      this.temporalThresholdMs = 1200;
    }
  }

  /**
   * Analyze landmark set for single frame
   * @param {Array} landmarks - Array of 33 normalized landmarks {x, y, z, visibility}
   * @param {number} timestamp - Performance timestamp in ms
   */
  analyze(landmarks, timestamp = Date.now()) {
    if (!landmarks || landmarks.length < 29) {
      return {
        isFallDetected: false,
        posture: 'NO_SUBJECT',
        torsoAngle: 0,
        aspectRatio: 0,
        verticalVelocity: 0,
        riskScore: 0,
        confidence: 0
      };
    }

    // Extract key landmarks
    const lShoulder = landmarks[11];
    const rShoulder = landmarks[12];
    const lHip = landmarks[23];
    const rHip = landmarks[24];
    const lKnee = landmarks[25];
    const rKnee = landmarks[26];
    const lAnkle = landmarks[27];
    const rAnkle = landmarks[28];

    // Compute midpoints
    const midShoulder = {
      x: (lShoulder.x + rShoulder.x) / 2,
      y: (lShoulder.y + rShoulder.y) / 2
    };

    const midHip = {
      x: (lHip.x + rHip.x) / 2,
      y: (lHip.y + rHip.y) / 2
    };

    // Calculate torso vector and angle from vertical
    // In screen coordinates: y points downwards
    const dx = midShoulder.x - midHip.x;
    const dy = midShoulder.y - midHip.y; // Should be negative if upright (shoulder above hip)
    
    // Angle in degrees from upright vertical (0 deg = straight up, 90 deg = horizontal)
    const angleRad = Math.atan2(Math.abs(dx), Math.abs(dy));
    const torsoAngle = Math.round((angleRad * 180) / Math.PI);

    // Compute bounding box aspect ratio (width / height)
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    const coreLandmarks = [lShoulder, rShoulder, lHip, rHip, lKnee, rKnee, lAnkle, rAnkle];
    coreLandmarks.forEach(pt => {
      if (pt) {
        minX = Math.min(minX, pt.x);
        maxX = Math.max(maxX, pt.x);
        minY = Math.min(minY, pt.y);
        maxY = Math.max(maxY, pt.y);
      }
    });

    const boxWidth = Math.max(0.01, maxX - minX);
    const boxHeight = Math.max(0.01, maxY - minY);
    const aspectRatio = parseFloat((boxWidth / boxHeight).toFixed(2));

    // Vertical downward velocity of mid-hip
    let verticalVelocity = 0;
    if (this.prevHipY !== null && this.prevTimestamp !== null) {
      const dt = Math.max(0.01, (timestamp - this.prevTimestamp) / 1000);
      verticalVelocity = parseFloat(((midHip.y - this.prevHipY) / dt).toFixed(2));
    }
    this.prevHipY = midHip.y;
    this.prevTimestamp = timestamp;

    // Classify posture
    let posture = 'UPRIGHT';
    const isTorsoTilted = torsoAngle >= this.torsoAngleThreshold;
    const isBoxHorizontal = aspectRatio >= this.aspectRatioThreshold;
    const isHipNearFloor = midHip.y > 0.72; // Normalized bottom 30% of screen

    if (isTorsoTilted && (isBoxHorizontal || isHipNearFloor)) {
      posture = 'RECUMBENT_COLLAPSED';
    } else if (isTorsoTilted) {
      posture = 'BENDING';
    } else if (isHipNearFloor) {
      posture = 'SITTING_OR_LOW';
    }

    // Heuristic fall risk score (0 to 100%)
    let riskScore = 0;
    if (posture === 'RECUMBENT_COLLAPSED') {
      riskScore = 75;
      if (isBoxHorizontal) riskScore += 15;
      if (isHipNearFloor) riskScore += 10;
    } else if (posture === 'BENDING') {
      riskScore = 25;
    } else if (posture === 'SITTING_OR_LOW') {
      riskScore = 30;
    }

    // Temporal consistency window
    let isFallDetected = false;
    let confidence = 0;

    const inCooldown = (timestamp - this.lastTriggerTime) < this.cooldownPeriodMs;

    if (posture === 'RECUMBENT_COLLAPSED' && !inCooldown) {
      if (!this.recumbentStartTime) {
        this.recumbentStartTime = timestamp;
      }

      const recumbentDuration = timestamp - this.recumbentStartTime;
      if (recumbentDuration >= this.temporalThresholdMs) {
        isFallDetected = true;
        this.lastTriggerTime = timestamp;
        this.recumbentStartTime = null; // reset
        confidence = parseFloat((Math.min(0.98, riskScore / 100)).toFixed(2));
      }
    } else {
      // Posture returned to upright/safe; reset temporal timer
      this.recumbentStartTime = null;
    }

    return {
      isFallDetected,
      posture,
      torsoAngle,
      aspectRatio,
      verticalVelocity,
      riskScore: Math.min(100, riskScore),
      confidence,
      recumbentDurationMs: this.recumbentStartTime ? (timestamp - this.recumbentStartTime) : 0,
      inCooldown
    };
  }

  reset() {
    this.prevHipY = null;
    this.prevTimestamp = null;
    this.recumbentStartTime = null;
    this.lastTriggerTime = -Infinity;
  }
}

/**
 * Generator for synthetic fall simulation landmarks
 * Used for safe browser demonstration without requiring physical falls
 */
export function generateSimulatedLandmarks(stage) {
  // stage: 'STANDING' | 'BENDING' | 'FALLING' | 'COLLAPSED'
  const baseLandmarks = new Array(33).fill(null).map((_, i) => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.95
  }));

  if (stage === 'STANDING') {
    // Face Features
    baseLandmarks[0] = { x: 0.50, y: 0.16, z: 0 }; // nose
    baseLandmarks[1] = { x: 0.485, y: 0.13, z: 0 }; // l-eye-inner
    baseLandmarks[2] = { x: 0.47, y: 0.13, z: 0 };  // l-eye
    baseLandmarks[3] = { x: 0.455, y: 0.13, z: 0 }; // l-eye-outer
    baseLandmarks[4] = { x: 0.515, y: 0.13, z: 0 }; // r-eye-inner
    baseLandmarks[5] = { x: 0.53, y: 0.13, z: 0 };  // r-eye
    baseLandmarks[6] = { x: 0.545, y: 0.13, z: 0 }; // r-eye-outer
    baseLandmarks[7] = { x: 0.44, y: 0.14, z: 0 };  // l-ear
    baseLandmarks[8] = { x: 0.56, y: 0.14, z: 0 };  // r-ear
    baseLandmarks[9] = { x: 0.48, y: 0.19, z: 0 };  // mouth-left
    baseLandmarks[10] = { x: 0.52, y: 0.19, z: 0 }; // mouth-right

    // Torso & Limbs
    baseLandmarks[11] = { x: 0.45, y: 0.28, z: 0 }; // l-shoulder
    baseLandmarks[12] = { x: 0.55, y: 0.28, z: 0 }; // r-shoulder
    baseLandmarks[23] = { x: 0.46, y: 0.55, z: 0 }; // l-hip
    baseLandmarks[24] = { x: 0.54, y: 0.55, z: 0 }; // r-hip
    baseLandmarks[25] = { x: 0.46, y: 0.75, z: 0 }; // l-knee
    baseLandmarks[26] = { x: 0.54, y: 0.75, z: 0 }; // r-knee
    baseLandmarks[27] = { x: 0.46, y: 0.92, z: 0 }; // l-ankle
    baseLandmarks[28] = { x: 0.54, y: 0.92, z: 0 }; // r-ankle
  } else if (stage === 'BENDING') {
    // Upper body tilted forward
    baseLandmarks[0] = { x: 0.25, y: 0.48, z: 0 };
    baseLandmarks[1] = { x: 0.24, y: 0.46, z: 0 };
    baseLandmarks[2] = { x: 0.23, y: 0.46, z: 0 };
    baseLandmarks[3] = { x: 0.22, y: 0.46, z: 0 };
    baseLandmarks[4] = { x: 0.26, y: 0.46, z: 0 };
    baseLandmarks[5] = { x: 0.27, y: 0.46, z: 0 };
    baseLandmarks[6] = { x: 0.28, y: 0.46, z: 0 };
    baseLandmarks[7] = { x: 0.21, y: 0.47, z: 0 };
    baseLandmarks[8] = { x: 0.29, y: 0.47, z: 0 };
    baseLandmarks[9] = { x: 0.24, y: 0.51, z: 0 };
    baseLandmarks[10] = { x: 0.26, y: 0.51, z: 0 };

    baseLandmarks[11] = { x: 0.32, y: 0.50, z: 0 };
    baseLandmarks[12] = { x: 0.35, y: 0.46, z: 0 };
    baseLandmarks[23] = { x: 0.48, y: 0.55, z: 0 };
    baseLandmarks[24] = { x: 0.52, y: 0.55, z: 0 };
    baseLandmarks[25] = { x: 0.48, y: 0.75, z: 0 };
    baseLandmarks[26] = { x: 0.52, y: 0.75, z: 0 };
    baseLandmarks[27] = { x: 0.48, y: 0.92, z: 0 };
    baseLandmarks[28] = { x: 0.52, y: 0.92, z: 0 };
  } else if (stage === 'COLLAPSED') {
    // Horizontal on the floor
    baseLandmarks[0] = { x: 0.22, y: 0.82, z: 0 }; // nose
    baseLandmarks[1] = { x: 0.23, y: 0.80, z: 0 }; // l-eye-inner
    baseLandmarks[2] = { x: 0.24, y: 0.79, z: 0 }; // l-eye
    baseLandmarks[3] = { x: 0.25, y: 0.78, z: 0 }; // l-eye-outer
    baseLandmarks[4] = { x: 0.22, y: 0.80, z: 0 }; // r-eye-inner
    baseLandmarks[5] = { x: 0.21, y: 0.79, z: 0 }; // r-eye
    baseLandmarks[6] = { x: 0.20, y: 0.78, z: 0 }; // r-eye-outer
    baseLandmarks[7] = { x: 0.26, y: 0.79, z: 0 }; // l-ear
    baseLandmarks[8] = { x: 0.19, y: 0.79, z: 0 }; // r-ear
    baseLandmarks[9] = { x: 0.23, y: 0.84, z: 0 }; // mouth-left
    baseLandmarks[10] = { x: 0.21, y: 0.84, z: 0 }; // mouth-right

    baseLandmarks[11] = { x: 0.30, y: 0.80, z: 0 }; // l-shoulder
    baseLandmarks[12] = { x: 0.32, y: 0.86, z: 0 }; // r-shoulder
    baseLandmarks[23] = { x: 0.55, y: 0.82, z: 0 }; // l-hip
    baseLandmarks[24] = { x: 0.58, y: 0.87, z: 0 }; // r-hip
    baseLandmarks[25] = { x: 0.70, y: 0.83, z: 0 }; // l-knee
    baseLandmarks[26] = { x: 0.72, y: 0.88, z: 0 }; // r-knee
    baseLandmarks[27] = { x: 0.84, y: 0.84, z: 0 }; // l-ankle
    baseLandmarks[28] = { x: 0.86, y: 0.89, z: 0 }; // r-ankle
  }

  return baseLandmarks;
}
