import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Play,
  Download,
  Film,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Upload,
  Volume2,
  VolumeX,
  Music
} from 'lucide-react';

interface DemoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLaunchLibrary: () => void;
  onLaunchUpload: () => void;
}

const BASE_ASSET_URL = (import.meta as any)?.env?.BASE_URL || '/';
const AD_VIDEO_URL = `${BASE_ASSET_URL.endsWith('/') ? BASE_ASSET_URL : `${BASE_ASSET_URL}/`}assets/studyvault-ad.mp4`;
const AD_AUDIO_URL = `${BASE_ASSET_URL.endsWith('/') ? BASE_ASSET_URL : `${BASE_ASSET_URL}/`}assets/studyvault-ad.mp3`;

export const DemoModal: React.FC<DemoModalProps> = ({
  isOpen,
  onClose,
  onLaunchLibrary,
  onLaunchUpload
}) => {
  const [viewMode, setViewMode] = useState<'video' | 'tour'>('video');
  const [activeStep, setActiveStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      }
      setIsPlaying(false);
      setVideoError(null);
      return;
    }
    setViewMode('video');
    setActiveStep(0);
    setVideoError(null);
  }, [isOpen]);

  // Reliably start playback when modal opens in video mode (handling iframe unmuted autoplay policies)
  useEffect(() => {
    if (!isOpen || viewMode !== 'video') return;
    const videoEl = videoRef.current;
    if (!videoEl) return;

    let cancelled = false;
    const startPlayback = async () => {
      try {
        videoEl.muted = false;
        setIsMuted(false);
        await videoEl.play();
        if (!cancelled) {
          setIsPlaying(true);
          setAutoplayBlocked(false);
        }
      } catch {
        // Fallback to muted autoplay if browser iframe blocks unmuted autoplay
        try {
          videoEl.muted = true;
          setIsMuted(true);
          await videoEl.play();
          if (!cancelled) {
            setIsPlaying(true);
            setAutoplayBlocked(false);
          }
        } catch {
          if (!cancelled) {
            setIsPlaying(false);
            setAutoplayBlocked(true);
          }
        }
      }
    };

    const timer = window.setTimeout(startPlayback, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, viewMode]);

  if (!isOpen) return null;

  const handleTogglePlay = async () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (videoEl.paused) {
      try {
        await videoEl.play();
        setIsPlaying(true);
        setAutoplayBlocked(false);
      } catch {
        videoEl.muted = true;
        setIsMuted(true);
        await videoEl.play().catch(() => {});
      }
    } else {
      videoEl.pause();
      setIsPlaying(false);
    }
  };

  const handleToggleMute = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    const nextMuted = !videoEl.muted;
    videoEl.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const steps = [
    {
      title: '1. Discover Peer Study Materials',
      desc: 'Instant debounced search across course codes, professors, and keywords with filters for lecture notes, exam papers, cheat sheets, and summaries.',
      highlight: 'No paywalls or subscription barriers.'
    },
    {
      title: '2. High-Fidelity Document Reader',
      desc: 'Preview PDF pages directly inside the browser with zoom controls, page-by-page inspection, formula highlights, and instant downloads.',
      highlight: 'Zero latency in-browser document preview.'
    },
    {
      title: '3. Seamless Quick Upload in Study Library',
      desc: 'Drag and drop PDF lecture notes, past papers, or cheat sheets directly inside the Study Library Quick Upload modal.',
      highlight: 'Instant publishing to the global library.'
    },
    {
      title: '4. Real-Time Global Community',
      desc: 'Track live registered students, shared study materials, and total downloads synchronized in real time across every device.',
      highlight: 'Built for university students worldwide.'
    }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="xeusar-demo-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150 font-outfit"
    >
      <div className="glass-card bg-[#0a0a0a]/95 border-t sm:border border-white/20 w-full max-w-3xl rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,0.92)] flex flex-col text-white max-h-[92dvh] pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {/* Header */}
        <header className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-cyan-400/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0">
              <Film className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="xeusar-demo-modal-title" className="font-bold text-sm sm:text-base tracking-tight truncate">
                Xeusar Commercial &amp; Platform Tour
              </h3>
              <p className="text-[11px] sm:text-xs text-white/50 truncate">
                Watch or download the official Xeusar commercial in MP4 or MP3
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
            {/* Switch between Promo Ad Video & Interactive Tour */}
            <div className="flex items-center bg-white/[0.04] border border-white/10 rounded-xl p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('video')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'video'
                    ? 'bg-cyan-400 text-black font-bold'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Ad Video</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('tour')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'tour'
                    ? 'bg-cyan-400 text-black font-bold'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>Feature Tour</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close demo modal"
              className="min-w-[40px] min-h-[40px] p-2 text-white/50 hover:text-white rounded-xl transition-colors cursor-pointer flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="p-4 sm:p-7 overflow-y-auto space-y-4">
          {viewMode === 'video' ? (
            <>
              <div className="relative rounded-2xl overflow-hidden bg-black border border-cyan-400/25 shadow-[0_0_40px_rgba(0,229,255,0.14)] aspect-video group">
                <video
                  ref={videoRef}
                  src={AD_VIDEO_URL}
                  controls
                  playsInline
                  preload="auto"
                  onPlay={() => {
                    setIsPlaying(true);
                    setAutoplayBlocked(false);
                  }}
                  onPause={() => setIsPlaying(false)}
                  onVolumeChange={(e) => setIsMuted((e.currentTarget as HTMLVideoElement).muted)}
                  onError={() =>
                    setVideoError('Unable to stream video preview directly. You can download the MP4 or MP3 below.')
                  }
                  className="w-full h-full object-contain bg-black"
                >
                  <source src={AD_VIDEO_URL} type="video/mp4" />
                  Your browser does not support embedded MP4 playback.
                </video>

                {/* Click-to-unmute quick control when browser muted autoplay */}
                {isPlaying && isMuted && !videoError && (
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/80 hover:bg-black border border-cyan-400/45 text-cyan-300 text-xs font-semibold backdrop-blur-md transition-all cursor-pointer shadow-lg"
                  >
                    <VolumeX className="w-3.5 h-3.5" />
                    <span>Tap for Sound</span>
                  </button>
                )}

                {isPlaying && !isMuted && !videoError && (
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label="Mute video"
                    className="opacity-0 group-hover:opacity-100 absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/75 border border-white/20 text-white/80 hover:text-white text-xs backdrop-blur-md transition-all cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                )}

                {/* Center Play overlay if paused/blocked */}
                {(!isPlaying || autoplayBlocked) && !videoError && (
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label="Play Xeusar Commercial"
                    className="absolute inset-0 flex items-center justify-center bg-black/35 hover:bg-black/20 transition-colors cursor-pointer"
                  >
                    <span className="w-16 h-16 rounded-full bg-cyan-400 text-black flex items-center justify-center shadow-[0_0_30px_rgba(0,229,255,0.55)] hover:scale-105 transition-transform">
                      <Play className="w-7 h-7 fill-black ml-0.5" />
                    </span>
                  </button>
                )}

                {videoError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-black/85">
                    <p className="text-xs sm:text-sm text-white/80 mb-4">{videoError}</p>
                    <a
                      href={AD_VIDEO_URL}
                      download="Xeusar_Commercial.mp4"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-cyan-400 text-black text-xs font-bold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download MP4 Video</span>
                    </a>
                  </div>
                )}
              </div>

              {/* Companion MP3 Audio Bar */}
              <div className="p-3 sm:p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="w-8 h-8 rounded-xl bg-cyan-400/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
                    <Music className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Commercial Voiceover &amp; Music (MP3)</div>
                    <div className="text-[11px] text-white/50">192 kbps Stereo Audio · 0:31</div>
                  </div>
                </div>
                <audio
                  controls
                  preload="metadata"
                  src={AD_AUDIO_URL}
                  className="w-full sm:max-w-xs h-9"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={AD_VIDEO_URL}
                    download="Xeusar_Commercial.mp4"
                    className="flex-1 sm:flex-initial min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Download MP4</span>
                  </a>
                  <a
                    href={AD_AUDIO_URL}
                    download="Xeusar_Commercial.mp3"
                    className="flex-1 sm:flex-initial min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/35 text-xs font-semibold text-cyan-200 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Download MP3</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLaunchUpload();
                    }}
                    className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.04] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/85 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Quick Upload</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLaunchLibrary();
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold text-black bg-white hover:bg-white/90 rounded-full transition-all cursor-pointer shadow-md whitespace-nowrap"
                >
                  <span>Launch Study Library</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-6">
              {/* Step indicators */}
              <div className="grid grid-cols-4 gap-2">
                {steps.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    aria-label={`Step ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      activeStep === idx
                        ? 'bg-cyan-400 shadow-[0_0_10px_rgba(0,240,255,0.8)]'
                        : 'bg-white/20 hover:bg-white/40'
                    }`}
                  />
                ))}
              </div>

              {/* Step Detail Card */}
              <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-widest text-cyan-300/80 font-jetbrains">
                    Feature Spotlight
                  </span>
                  <span className="text-xs text-white/60 font-mono">
                    {activeStep + 1} / {steps.length}
                  </span>
                </div>

                <h4 className="text-xl font-bold text-white">
                  {steps[activeStep].title}
                </h4>

                <p className="text-sm text-white/75 leading-relaxed">
                  {steps[activeStep].desc}
                </p>

                <div className="pt-2 flex items-center gap-2 text-xs text-emerald-400 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{steps[activeStep].highlight}</span>
                </div>
              </div>

              {/* Quick jump actions */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveStep(prev => Math.max(0, prev - 1))}
                    disabled={activeStep === 0}
                    className="px-4 py-2 text-xs font-semibold text-white/60 hover:text-white disabled:opacity-30 rounded-lg transition-colors cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStep(prev => Math.min(steps.length - 1, prev + 1))}
                    disabled={activeStep === steps.length - 1}
                    className="px-4 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 disabled:opacity-30 rounded-lg transition-colors cursor-pointer"
                  >
                    Next Feature
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLaunchLibrary();
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 text-xs font-bold text-black bg-white hover:bg-white/90 rounded-full transition-all cursor-pointer shadow-md inline-flex items-center justify-center gap-1.5"
                >
                  <span>Launch Study Library</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
