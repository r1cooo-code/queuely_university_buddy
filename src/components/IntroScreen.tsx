import React, { useEffect, useState } from 'react';
import { ArrowRight, Mic, ShieldCheck, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { QueuelyLogo } from './QueuelyLogo';
import { QueuelyMascot, type MascotMood } from './QueuelyMascot';

interface IntroScreenProps {
  onStartJourney: () => void;
}

const GREETINGS = [
  'Hi! I am Queuely, your Registrar Buddy!',
  'Need your TOR, COE, or office hours? Ask me!',
  'Click "Start Your Journey" when you are ready!',
];

export const IntroScreen: React.FC<IntroScreenProps> = ({ onStartJourney }) => {
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [mood, setMood] = useState<MascotMood>('waving');
  const [greetingIndex, setGreetingIndex] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 1500;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(pct);
      if (pct < 100) {
        rafId = requestAnimationFrame(tick);
      } else {
        setReady(true);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleMascotClick = () => {
    setMood('happy');
    setGreetingIndex((prev) => (prev + 1) % GREETINGS.length);
    window.setTimeout(() => setMood('waving'), 1600);
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex flex-col items-center justify-center px-6 py-10 bg-gradient-to-br from-[#0c2150] via-[#1746a2] to-[#112d6b] text-white">
      {/* Subtle animated particles */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="animate-particle-drift absolute top-[14%] left-[12%] w-24 h-24 rounded-full bg-[#f47721]/20 blur-xl" />
        <div
          className="animate-particle-drift absolute bottom-[18%] right-[14%] w-36 h-36 rounded-full bg-sky-400/20 blur-2xl"
          style={{ animationDelay: '1.5s' }}
        />
        <div
          className="animate-particle-drift absolute top-[24%] right-[22%] w-3 h-3 rounded-full bg-[#ffb16f]"
          style={{ animationDelay: '0.6s' }}
        />
        <div
          className="animate-particle-drift absolute bottom-[26%] left-[20%] w-2.5 h-2.5 rounded-full bg-white/70"
          style={{ animationDelay: '2.2s' }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 max-w-xl w-full flex flex-col items-center text-center"
      >
        <div className="mb-6 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-5 py-3 shadow-lg">
          <div className="inline-flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl grid place-items-center bg-[#f47721] shadow-md">
              <svg viewBox="0 0 100 100" className="w-8 h-8" aria-hidden="true">
                <circle cx="44" cy="43" r="26" fill="none" stroke="white" strokeWidth="10" />
                <path d="M63 62 L83 82" stroke="#102e68" strokeWidth="12" strokeLinecap="round" />
                <circle cx="44" cy="43" r="7" fill="white" />
              </svg>
            </div>
            <div className="text-left">
              <div className="text-2xl font-display font-extrabold tracking-tight text-white">
                Queue<span className="text-[#ffb16f]">ly</span>
              </div>
              <div className="text-xs text-blue-100/85">University Registrar Buddy</div>
            </div>
          </div>
        </div>

        {/* Interactive Animated Mascot */}
        <div className="my-2">
          <QueuelyMascot
            mood={mood}
            size="xl"
            speechBubble={GREETINGS[greetingIndex]}
            onPoke={handleMascotClick}
          />
        </div>

        <h1 className="mt-4 text-3xl sm:text-5xl font-display font-extrabold tracking-tight text-white text-balance">
          Your Smart University Registrar Portal
        </h1>
        <p className="mt-3 text-sm sm:text-base text-blue-100/90 max-w-md leading-relaxed">
          Check real-time office availability, request documents, and talk directly with Queuely AI by voice or text.
        </p>

        {/* Feature highlights */}
        <div className="mt-6 grid grid-cols-3 gap-3 w-full max-w-md text-xs text-blue-100">
          <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 flex flex-col items-center gap-1.5">
            <Mic className="w-4 h-4 text-[#ffb16f]" />
            <span>AI Voice Chat</span>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 flex flex-col items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#ffb16f]" />
            <span>Live Status</span>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 flex flex-col items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#ffb16f]" />
            <span>Dual Portals</span>
          </div>
        </div>

        {/* Loading Progress & Start Button */}
        <div className="mt-8 w-full max-w-sm">
          {!ready ? (
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium text-blue-100 font-mono-num">
                <span>Loading Registrar Portal...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-3 w-full rounded-full bg-white/15 overflow-hidden p-0.5 border border-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#f47721] to-[#ffb16f] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              onClick={onStartJourney}
              className="w-full py-4 px-7 rounded-2xl bg-gradient-to-r from-[#f47721] to-[#ff8b3d] hover:from-[#ff8533] hover:to-[#ff9c57] text-white font-display font-bold text-base tracking-wide shadow-xl shadow-[#f47721]/35 inline-flex items-center justify-center gap-2.5 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
            >
              <span>START YOUR JOURNEY</span>
              <ArrowRight className="w-5 h-5" />
            </motion.button>
          )}

          {!ready && (
            <button
              type="button"
              onClick={onStartJourney}
              className="mt-4 text-xs text-blue-200 hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Skip intro
            </button>
          )}
        </div>
      </motion.div>

      <div className="hidden">
        <QueuelyLogo />
      </div>
    </div>
  );
};
