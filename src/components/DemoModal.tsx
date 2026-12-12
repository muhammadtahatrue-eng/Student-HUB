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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0A1019]/85 backdrop-blur-md font-outfit"
    >
      <div className="bg-[#101826] border-t sm:border border-white/[0.08] w-full max-w-3xl rounded-t-[14px] sm:rounded-[14px] overflow-hidden shadow-2xl flex flex-col text-[#EEF3FA] max-h-[92dvh] pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {/* Header */}
        <header className="px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-[10px] bg-[#162033] border border-white/[0.08] flex items-center justify-center text-[#38E1F2] shrink-0">
              <Film className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="xeusar-demo-modal-title" className="font-semibold text-[16px] tracking-tight truncate text-[#EEF3FA]">
                Xeusar commercial &amp; platform tour
              </h3>
              <p className="text-[14px] text-[#8C9BB3] truncate">
                Watch or download the official Xeusar commercial in MP4 or MP3
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
            {/* Switch between Promo Ad Video & Interactive Tour */}
            <div className="flex items-center bg-[#162033] border border-white/[0.08] rounded-[10px] p-1 text-[14px]">
              <button
                type="button"
                onClick={() => setViewMode('video')}
                className={`min-h-[36px] px-3 rounded-[8px] font-medium transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'video'
                    ? 'bg-[#38E1F2] text-[#04222A] font-semibold'
                    : 'text-[#8C9BB3] hover:text-[#EEF3FA]'
                }`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Ad video</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('tour')}
                className={`min-h-[36px] px-3 rounded-[8px] font-medium transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'tour'
                    ? 'bg-[#38E1F2] text-[#04222A] font-semibold'
                    : 'text-[#8C9BB3] hover:text-[#EEF3FA]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Feature tour</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close demo modal"
              className="min-w-[44px] min-h-[44px] p-2 text-[#8C9BB3] hover:text-[#EEF3FA] rounded-[10px] transition-colors cursor-pointer flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {viewMode === 'video' ? (
            <>
              <div className="relative rounded-[14px] overflow-hidden bg-[#0A1019] border border-white/[0.08] aspect-video group">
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
                  className="w-full h-full object-contain bg-[#0A1019]"
                >
                  <source src={AD_VIDEO_URL} type="video/mp4" />
                  Your browser does not support embedded MP4 playback.
                </video>

                {/* Click-to-unmute quick control when browser muted autoplay */}
                {isPlaying && isMuted && !videoError && (
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="min-h-[36px] absolute top-3 right-3 inline-flex items-center gap-1.5 px-3.5 rounded-[10px] bg-[#101826] border border-white/[0.16] text-[#EEF3FA] text-[14px] font-medium transition-colors cursor-pointer"
                  >
                    <VolumeX className="w-4 h-4 text-[#38E1F2]" />
                    <span>Tap for sound</span>
                  </button>
                )}

                {isPlaying && !isMuted && !videoError && (
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label="Mute video"
                    className="opacity-0 group-hover:opacity-100 absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#101826] border border-white/[0.16] text-[#8C9BB3] hover:text-[#EEF3FA] text-[14px] transition-all cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                )}

                {/* Center Play overlay if paused/blocked */}
                {(!isPlaying || autoplayBlocked) && !videoError && (
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label="Play Xeusar Commercial"
                    className="absolute inset-0 flex items-center justify-center bg-[#0A1019]/50 hover:bg-[#0A1019]/30 transition-colors cursor-pointer"
                  >
                    <span className="w-16 h-16 rounded-full bg-[#38E1F2] text-[#04222A] flex items-center justify-center shadow-lg">
                      <Play className="w-7 h-7 fill-[#04222A] ml-0.5" />
                    </span>
                  </button>
                )}

                {videoError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#101826]">
                    <p className="text-[15px] text-[#EEF3FA] mb-4">{videoError}</p>
                    <a
                      href={AD_VIDEO_URL}
                      download="Xeusar_Commercial.mp4"
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-[10px] bg-[#38E1F2] text-[#04222A] text-[14px] font-semibold"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download MP4 video</span>
                    </a>
                  </div>
                )}
              </div>

              {/* Companion MP3 Audio Bar */}
              <div className="p-4 rounded-[14px] bg-[#162033] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-9 h-9 rounded-[10px] bg-[#101826] border border-white/[0.08] flex items-center justify-center text-[#38E1F2]">
                    <Music className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[14px] font-semibold text-[#EEF3FA]">Commercial voiceover &amp; music (MP3)</div>
                    <div className="text-[13px] text-[#8C9BB3] num">192 kbps stereo · 0:31</div>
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
                    className="flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 text-[#8C9BB3]" />
                    <span>Download MP4</span>
                  </a>
                  <a
                    href={AD_AUDIO_URL}
                    download="Xeusar_Commercial.mp3"
                    className="flex-1 sm:flex-initial min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 text-[#8C9BB3]" />
                    <span>Download MP3</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLaunchUpload();
                    }}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4 text-[#8C9BB3]" />
                    <span>Quick upload</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLaunchLibrary();
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 text-[14px] font-semibold text-[#04222A] bg-[#38E1F2] hover:opacity-90 rounded-[10px] transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <span>Explore Study Library</span>
                  <ArrowRight className="w-4 h-4" />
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
                    className={`h-1.5 rounded-full transition-colors cursor-pointer ${
                      activeStep === idx
                        ? 'bg-[#38E1F2]'
                        : 'bg-[#162033] hover:bg-white/25'
                    }`}
                  />
                ))}
              </div>

              {/* Step Detail Card */}
              <div className="p-6 rounded-[14px] bg-[#162033] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-medium text-[#8C9BB3]">
                    Feature spotlight
                  </span>
                  <span className="text-[13px] text-[#8C9BB3] num">
                    {activeStep + 1} / {steps.length}
                  </span>
                </div>

                <h4 className="text-[20px] font-semibold text-[#EEF3FA]">
                  {steps[activeStep].title}
                </h4>

                <p className="text-[15px] text-[#8C9BB3] leading-relaxed">
                  {steps[activeStep].desc}
                </p>

                <div className="pt-2 flex items-center gap-2 text-[14px] text-[#EEF3FA] font-medium">
                  <CheckCircle2 className="w-4 h-4 text-[#38E1F2]" />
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
                    className="min-h-[44px] px-4 text-[14px] font-medium text-[#8C9BB3] hover:text-[#EEF3FA] disabled:opacity-30 rounded-[10px] transition-colors cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStep(prev => Math.min(steps.length - 1, prev + 1))}
                    disabled={activeStep === steps.length - 1}
                    className="min-h-[44px] px-4 text-[14px] font-medium text-[#EEF3FA] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] disabled:opacity-30 rounded-[10px] transition-colors cursor-pointer"
                  >
                    Next feature
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLaunchLibrary();
                  }}
                  className="w-full sm:w-auto min-h-[44px] px-5 text-[14px] font-semibold text-[#04222A] bg-[#38E1F2] hover:opacity-90 rounded-[10px] transition-opacity cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <span>Explore Study Library</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
