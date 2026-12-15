import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  CameraOff,
  Play,
  Square,
  AlertTriangle,
  Activity,
  CheckCircle2,
  PhoneCall,
  ShieldCheck,
  MapPin,
  Clock,
  ExternalLink
} from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext.js';
import { useMonitoring } from '../context/MonitoringContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { FallDetector } from '../utils/fallDetector.js';
import { renderPoseLandmarks } from '../utils/poseCanvas.js';
import { soundEffects } from '../utils/soundEffects.js';

export function FallMonitorPage() {
  const {
    triggerEmergency,
    emergencyStatus,
    resolveEmergency,
    cancelCountdown,
    countdownRemaining
  } = useEmergency();
  const {
    isMonitoringActive,
    fallDetectionActive,
    toggleFallDetection,
    setCameraStatus
  } = useMonitoring();
  const { selectedLanguageObj, t } = useLanguage();

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(true);
  const [cameraError, setCameraError] = useState(null);
  const [sensitivity, setSensitivity] = useState('medium');
  const [isMirrored, setIsMirrored] = useState(true);
  const [facingMode, setFacingMode] = useState('user'); // 'user' (front) | 'environment' (back)
  const [voiceAlertsEnabled, setVoiceAlertsEnabled] = useState(true);

  // Real-time kinematic metrics
  const [metrics, setMetrics] = useState({
    posture: 'STANDBY',
    torsoAngle: 0,
    aspectRatio: 0,
    verticalVelocity: 0,
    riskScore: 0,
    recumbentDurationMs: 0
  });

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const detectorRef = useRef(new FallDetector());
  const animFrameRef = useRef(null);
  const poseLandmarkerRef = useRef(null);
  const isMountedRef = useRef(true);

  // Dynamic sensitivity thresholds
  const angleThreshold = sensitivity === 'high' ? 45 : sensitivity === 'low' ? 65 : 55;
  const temporalThresholdSec = sensitivity === 'high' ? 0.8 : sensitivity === 'low' ? 1.8 : 1.2;

  useEffect(() => {
    detectorRef.current.setSensitivity(sensitivity);
  }, [sensitivity]);

  const emergencyStatusRef = useRef(emergencyStatus);
  useEffect(() => {
    emergencyStatusRef.current = emergencyStatus;
  }, [emergencyStatus]);



  // Initialize MediaPipe PoseLandmarker
  useEffect(() => {
    let isMounted = true;
    async function initVision() {
      try {
        const visionModule = await import('@mediapipe/tasks-vision');
        const { FilesetResolver, PoseLandmarker } = visionModule;
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );

        if (!isMounted) return;

        let landmarker = null;
        try {
          landmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
              delegate: 'GPU'
            },
            runningMode: 'VIDEO',
            numPoses: 1
          });
        } catch (gpuErr) {
          try {
            landmarker = await PoseLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath:
                  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
                delegate: 'CPU'
              },
              runningMode: 'VIDEO',
              numPoses: 1
            });
          } catch (cpuErr) {
            console.warn('CPU fallback active:', cpuErr);
          }
        }

        if (isMounted && landmarker) {
          poseLandmarkerRef.current = landmarker;
        }
      } catch (err) {
        console.warn('Vision engine note:', err);
      }
    }

    initVision();

    return () => {
      isMounted = false;
      if (poseLandmarkerRef.current) {
        poseLandmarkerRef.current.close();
      }
    };
  }, []);

  // Start Camera Stream
  const startCamera = async (preferredFacing = facingMode) => {
    setCameraLoading(true);
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const isRemoteHttp =
          window.location.protocol !== 'https:' &&
          window.location.hostname !== 'localhost' &&
          window.location.hostname !== '127.0.0.1';
        throw new Error(
          isRemoteHttp
            ? 'Mobile browsers strictly require HTTPS for camera and microphone. Please open our secure link: https://safepulse-web-app.web.app'
            : 'Camera access is not supported in this browser.'
        );
      }
      const constraints = {
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: { ideal: preferredFacing }
        }
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (!isMountedRef.current) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch (e) {
          console.warn('Video play note:', e);
        }
      }
      setIsCameraActive(true);
      setCameraStatus('active');
      setCameraLoading(false);
      startVisionLoop();
    } catch (err) {
      if (!isMountedRef.current) return;
      console.error('Camera access error:', err);
      setCameraError('Please allow camera access in your browser to start monitoring.');
      setCameraStatus('denied');
      setIsCameraActive(false);
      setCameraLoading(false);
    }
  };

  // Flip front/back camera (phone & tablet)
  const toggleFrontBackCamera = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    setIsMirrored(nextFacing === 'user');
    if (isCameraActive) {
      stopCamera();
      setTimeout(() => startCamera(nextFacing), 200);
    }
  };

  // Stop Camera
  const stopCamera = () => {
    setCameraLoading(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    setIsCameraActive(false);
    setCameraStatus('idle');

    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    setMetrics({
      posture: 'STANDBY',
      torsoAngle: 0,
      aspectRatio: 0,
      verticalVelocity: 0,
      riskScore: 0,
      recumbentDurationMs: 0
    });
  };

  // Vision loop
  const startVisionLoop = () => {
    const processFrame = () => {
      if (!videoRef.current || !canvasRef.current || videoRef.current.readyState < 2) {
        animFrameRef.current = requestAnimationFrame(processFrame);
        return;
      }

      const now = performance.now();
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');

      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;

      let currentLandmarks = null;

      if (poseLandmarkerRef.current) {
        try {
          const result = poseLandmarkerRef.current.detectForVideo(video, now);
          if (result && result.landmarks && result.landmarks[0]) {
            currentLandmarks = result.landmarks[0];
          }
        } catch (e) {}
      }

      if (currentLandmarks) {
        const analysis = detectorRef.current.analyze(currentLandmarks, Date.now());
        setMetrics(analysis);

        renderPoseLandmarks(ctx, currentLandmarks, canvas.width, canvas.height, {
          isFallRisk: analysis.riskScore > 60,
          posture: analysis.posture,
          torsoAngle: analysis.torsoAngle,
          aspectRatio: analysis.aspectRatio
        });

        if (
          analysis.isFallDetected &&
          emergencyStatus !== 'COUNTDOWN' &&
          emergencyStatus !== 'CONFIRMED' &&
          emergencyStatus !== 'NOTIFYING'
        ) {
          triggerEmergency({
            source: 'Fall Monitor Camera',
            type: 'FALL',
            confidence: analysis.confidence || 0.94,
            metadata: {
              torsoAngle: analysis.torsoAngle,
              aspectRatio: analysis.aspectRatio,
              riskScore: analysis.riskScore,
              recumbentDurationMs: analysis.recumbentDurationMs
            }
          });
        }
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      animFrameRef.current = requestAnimationFrame(processFrame);
    };

    animFrameRef.current = requestAnimationFrame(processFrame);
  };

  // Clean canvas when camera is stopped
  useEffect(() => {
    if (!isCameraActive) {
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
      setMetrics({
        posture: 'STANDBY',
        torsoAngle: 0,
        aspectRatio: 0,
        verticalVelocity: 0,
        riskScore: 0,
        recumbentDurationMs: 0
      });
    }
  }, [isCameraActive]);

  // Cancel Countdown
  const handleCancelCountdown = () => {
    cancelCountdown('User confirmed they are okay');
    if (voiceAlertsEnabled) {
      soundEffects.speakVoice(t('voice_alert_cancelled'), selectedLanguageObj?.voiceLang);
    }
  };

  // Directly start camera when Fall Monitor is opened
  useEffect(() => {
    isMountedRef.current = true;
    toggleFallDetection(true);
    startCamera();

    return () => {
      isMountedRef.current = false;
      stopCamera();
    };
  }, []);

  const isInsecureRemote = typeof window !== 'undefined' &&
    !window.isSecureContext &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  return (
    <div className="space-y-5 pb-20 md:pb-12 max-w-7xl mx-auto">
      
      {/* Mobile Insecure Origin Warning Banner */}
      {isInsecureRemote && (
        <div className="p-4 rounded-2xl bg-amber-500/20 border border-amber-500/50 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
          <div className="flex items-start space-x-3 text-amber-300 text-xs">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
            <div>
              <div className="font-bold text-amber-200">Mobile Phone Camera Security Alert</div>
              <p className="text-amber-300/90 text-[11px] mt-0.5">
                Phone browsers (Chrome & Safari) automatically block camera access over plain HTTP ({typeof window !== 'undefined' ? window.location.host : ''}). Switch to the official HTTPS website to enable live camera fall detection.
              </p>
            </div>
          </div>
          <a
            href="https://safepulse-web-app.web.app/monitor/fall"
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-navy-950 font-bold text-xs shadow-md transition-all whitespace-nowrap cursor-pointer flex items-center space-x-1.5"
          >
            <span>Open Secure HTTPS Site</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Re-Arm Banner if alert was previously sent */}
      {emergencyStatus === 'NOTIFIED' && (
        <div className="p-4 rounded-2xl bg-amber-500/20 border border-amber-500/50 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center space-x-2.5 text-amber-300 text-xs sm:text-sm font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span>Alert dispatched to emergency contacts. Fall Monitor is active and keeping you safe.</span>
          </div>
          <button
            onClick={() => resolveEmergency('Reset by user')}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-navy-950 font-bold text-xs shadow-sm transition-all whitespace-nowrap cursor-pointer"
          >
            ✓ Reset to Standby
          </button>
        </div>
      )}

      {/* Clean Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          {t('fall_title')}
        </h1>
        <p className="text-slate-300 text-xs sm:text-sm mt-0.5 max-w-xl leading-relaxed">
          {t('fall_subtitle')}
        </p>
      </div>

      {/* Main Grid: Clean Video + Single Unified Safety Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Video Viewport & Controls */}
        <div className="lg:col-span-2 space-y-4">
          <div className="relative aspect-video rounded-3xl bg-navy-900/90 border-2 border-white/10 overflow-hidden shadow-2xl flex items-center justify-center">
            
            {/* Live Camera Video */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              webkit-playsinline="true"
              muted
              className={`w-full h-full object-cover ${isMirrored ? 'transform -scale-x-100' : ''} ${
                !isCameraActive ? 'hidden' : ''
              }`}
            />

            {/* Pose Skeleton Overlay */}
            <canvas
              ref={canvasRef}
              className={`absolute inset-0 w-full h-full pointer-events-none z-10 ${
                !isCameraActive ? 'hidden' : ''
              } ${isMirrored ? 'transform -scale-x-100' : ''}`}
            />

            {/* Calm, Uncluttered "Camera Offline / Connecting" Screen */}
            {!isCameraActive && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-navy-950/95 backdrop-blur-md space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-navy-800 border border-white/10 flex items-center justify-center text-slate-400 shadow-inner">
                  {cameraLoading ? (
                    <div className="w-7 h-7 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <CameraOff className="w-7 h-7" />
                  )}
                </div>
                <div className="max-w-sm">
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    {cameraLoading ? 'Starting Fall Camera...' : 'Camera is Off'}
                  </h3>
                  <p className="text-slate-400 text-xs sm:text-sm mt-1 leading-relaxed">
                    {cameraLoading
                      ? 'Connecting to your camera for real-time fall detection...'
                      : 'Click "Start Fall Camera" below to turn on fall protection.'}
                  </p>
                </div>
                {cameraError && (
                  <div className="p-2.5 rounded-xl bg-emergency-500/10 border border-emergency-500/30 text-emergency-400 text-xs max-w-sm">
                    {cameraError}
                  </div>
                )}
              </div>
            )}

            {/* In-Video Emergency Countdown Overlay with Big Touch-Friendly Cancel */}
            <AnimatePresence>
              {emergencyStatus === 'COUNTDOWN' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="absolute inset-0 z-30 bg-emergency-950/90 backdrop-blur-md border-4 border-emergency-500 flex flex-col items-center justify-center p-6 text-center animate-pulse"
                >
                  <div className="w-16 h-16 rounded-full bg-emergency-500/30 border-2 border-emergency-500 flex items-center justify-center text-emergency-400 mb-2">
                    <AlertTriangle className="w-8 h-8 animate-bounce" />
                  </div>

                  <span className="text-xs font-mono font-bold uppercase tracking-widest text-emergency-300">
                    FALL DETECTED — ARE YOU OKAY?
                  </span>
                  
                  <div className="text-5xl sm:text-6xl font-mono font-black text-white my-2">
                    {countdownRemaining}s
                  </div>

                  <p className="text-xs sm:text-sm text-slate-200 max-w-sm mb-5">
                    If you don't cancel, we will call and text your emergency contacts with your GPS location.
                  </p>

                  <div className="w-full max-w-xs">
                    <button
                      onClick={handleCancelCountdown}
                      className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 to-safe-500 hover:from-emerald-400 hover:to-safe-400 text-navy-950 font-black text-base shadow-lg shadow-emerald-500/30 transition-all flex items-center justify-center space-x-2 cursor-pointer active:scale-95"
                    >
                      <CheckCircle2 className="w-6 h-6 text-navy-950" />
                      <span>I AM OKAY (CANCEL)</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Live Video HUD (Shows only when camera is active) */}
            {isCameraActive && emergencyStatus !== 'COUNTDOWN' && (
              <>
                <div className="absolute top-4 left-4 z-20">
                  <div className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-2 backdrop-blur-md border ${
                    metrics.posture === 'RECUMBENT_COLLAPSED'
                      ? 'bg-emergency-600/80 text-white border-emergency-400 shadow-glow-red animate-pulse'
                      : metrics.posture === 'BENDING' || metrics.posture === 'SITTING_OR_LOW'
                      ? 'bg-amber-500/80 text-white border-amber-400'
                      : 'bg-navy-950/80 text-cyan-glow border-cyan-500/40'
                  }`}>
                    <span className="w-2 h-2 rounded-full bg-current animate-ping" />
                    <span>
                      {metrics.posture === 'RECUMBENT_COLLAPSED'
                        ? '🚨 Fall Detected (Calling Help)'
                        : metrics.posture === 'BENDING'
                        ? '🟡 Bending Down (Safe)'
                        : metrics.posture === 'SITTING_OR_LOW'
                        ? '🪑 Sitting (Safe)'
                        : '🟢 Standing Straight (Safe)'}
                    </span>
                  </div>
                </div>

                {/* Minimal Bottom Video Strip */}
                <div className="absolute bottom-4 left-4 right-4 z-20 bg-navy-950/85 backdrop-blur-md p-3 rounded-2xl border border-white/10 text-xs flex items-center justify-between shadow-xl">
                  <div className="flex items-center space-x-4">
                    <div>
                      <span className="text-slate-400 block text-[10px] font-medium">BODY TILT</span>
                      <strong className={`text-sm font-mono ${metrics.torsoAngle >= angleThreshold ? 'text-emergency-400' : 'text-cyan-glow'}`}>
                        {metrics.torsoAngle}°
                      </strong>
                    </div>

                    <div className="h-5 w-px bg-white/10" />

                    <div>
                      <span className="text-slate-400 block text-[10px] font-medium">TIME DOWN</span>
                      <strong className={`text-sm font-mono ${metrics.recumbentDurationMs > 0 ? 'text-emergency-400' : 'text-slate-300'}`}>
                        {(metrics.recumbentDurationMs / 1000).toFixed(1)}s / {temporalThresholdSec}s
                      </strong>
                    </div>
                  </div>

                  <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${
                    metrics.riskScore > 60
                      ? 'bg-emergency-500/20 text-emergency-400 border border-emergency-500/40'
                      : 'bg-safe-500/20 text-safe-400 border border-safe-500/40'
                  }`}>
                    Risk: {metrics.riskScore}%
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Controls Bar */}
          <div className="p-4 rounded-2xl bg-navy-900/60 border border-white/10 glass-panel flex items-center justify-start">
            {isCameraActive ? (
              <button
                onClick={() => {
                  stopCamera();
                  toggleFallDetection(false);
                }}
                className="px-6 py-2.5 rounded-xl bg-emergency-600/20 hover:bg-emergency-600/30 border border-emergency-500/40 text-emergency-400 text-xs font-bold flex items-center justify-center space-x-2 transition-all min-h-[44px] cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-emergency-400" />
                <span>{t('fall_btn_stop')}</span>
              </button>
            ) : (
              <button
                onClick={async () => {
                  toggleFallDetection(true);
                  await startCamera();
                }}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-glow to-electric-500 hover:from-cyan-400 hover:to-electric-400 text-navy-950 text-xs font-extrabold flex items-center justify-center space-x-2 shadow-glow-cyan transition-all min-h-[44px] cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-navy-950" />
                <span>{t('fall_btn_start')}</span>
              </button>
            )}

            {/* 1-Click Fall Alert Test Trigger */}
            <button
              onClick={() => triggerEmergency({
                source: 'Fall Simulation (1-Click)',
                type: 'FALL',
                confidence: 0.98,
                metadata: {
                  torsoAngle: 82,
                  aspectRatio: 2.4,
                  riskScore: 95,
                  recumbentDurationMs: 1500
                },
                immediate: true
              })}
              className="ml-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-emergency-600 hover:from-red-500 hover:to-emergency-500 text-white text-xs font-extrabold flex items-center justify-center space-x-1.5 shadow-glow-red transition-all min-h-[44px] cursor-pointer transform hover:scale-[1.02] active:scale-[0.98]"
              title="Test fall emergency alert immediately with 1 click"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>🚨 1-Click Fall Alert</span>
            </button>
          </div>
        </div>

        {/* Right 1 Col: Single Unified, Breathable "Guardian & Safety Hub" Card */}
        <div className="p-6 rounded-3xl bg-navy-900/60 border border-white/10 glass-panel space-y-5">
          
          {/* Card Header */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Emergency Safety Hub</h3>
              <span className="text-xs text-slate-400">Live protection & alert readiness</span>
            </div>
            <Activity className="w-4 h-4 text-cyan-glow" />
          </div>

          {/* Fall Camera Status Badge */}
          <div className={`p-3 rounded-2xl border transition-all ${
            isCameraActive
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-navy-950/60 border-white/5 text-slate-400'
          }`}>
            <div className="flex items-center space-x-2 mb-1">
              <span className={`w-2 h-2 rounded-full ${isCameraActive ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`} />
              <span className="text-[11px] font-bold uppercase tracking-wider text-white">Fall Camera Monitor</span>
            </div>
            <span className="text-xs font-medium block">
              {isCameraActive ? '📷 Camera Live' : 'Camera Off'}
            </span>
          </div>

          {/* Current Posture Status Box */}
          <div className="p-4 rounded-2xl bg-navy-950/70 border border-white/5 space-y-2">
            <span className="text-[11px] text-slate-400 font-medium">CURRENT POSTURE:</span>
            <div className="flex items-center space-x-2">
              <span className={`w-3 h-3 rounded-full ${
                metrics.posture === 'RECUMBENT_COLLAPSED'
                  ? 'bg-emergency-500 animate-ping'
                  : metrics.posture === 'BENDING' || metrics.posture === 'SITTING_OR_LOW'
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
              }`} />
              <span className="text-sm font-bold text-white">
                {metrics.posture === 'RECUMBENT_COLLAPSED'
                  ? '🚨 Fall Detected (Starting Alert)'
                  : metrics.posture === 'BENDING'
                  ? '🟡 Bending Down (Safe)'
                  : metrics.posture === 'SITTING_OR_LOW'
                  ? '🪑 Sitting Down (Safe)'
                  : isCameraActive
                  ? '🟢 Standing Straight (Safe)'
                  : '⚪ Standby (Camera Off)'}
              </span>
            </div>

            {/* Quick Angle Gauge */}
            <div className="pt-2">
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Body Tilt Angle</span>
                <span className="font-mono text-cyan-glow font-bold">{metrics.torsoAngle}°</span>
              </div>
              <div className="h-2 rounded-full bg-navy-900 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-emergency-500 transition-all duration-150"
                  style={{ width: `${Math.min(100, (metrics.torsoAngle / 90) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Simple Guardian Alert Sequence (No cluttered sub-boxes) */}
          <div className="space-y-2.5">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
              Automated Help Pipeline
            </span>

            <div className="space-y-2 text-xs text-slate-300">
              <div className="flex items-center space-x-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Camera detects sudden collapse</span>
              </div>
              <div className="flex items-center space-x-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Asks aloud "Are you okay?" for 30s</span>
              </div>
              <div className="flex items-center space-x-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Attaches live GPS map location</span>
              </div>
              <div className="flex items-center space-x-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Sends phone calls & SMS to emergency contacts</span>
              </div>
            </div>
          </div>

          {/* Privacy Note */}
          <div className="pt-3 border-t border-white/5 flex items-start space-x-2 text-[11px] text-slate-400">
            <ShieldCheck className="w-4 h-4 text-cyan-glow shrink-0 mt-0.5" />
            <span>
              <strong>100% Private:</strong> Everything is processed in real time directly on your device. Video is never saved or uploaded.
            </span>
          </div>

        </div>

      </div>

    </div>
  );
}
