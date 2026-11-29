import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Keyboard,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LanguageCode } from '../../shared/types';
import { api } from '../api';
import { t } from '../i18n';
import { QueuelyMascot, type MascotMood } from './QueuelyMascot';

interface VoiceAssistantProps {
  language: LanguageCode;
  aiConfigured: boolean;
  onVoiceUsed?: () => void;
}

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  mode: 'voice' | 'text';
  demoMode?: boolean;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SAMPLE_QUESTIONS_EN = [
  "What are the registrar's office hours?",
  "Is the registrar's office open today?",
  'What documents are required for enrollment?',
  'How can I request my transcript of records?',
  'Who is the registrar employee?',
  'Where can I submit my documents?',
];

const SAMPLE_QUESTIONS_FIL = [
  'Ano ang oras ng bukas ng Registrar Office?',
  'Bukas ba ang registrar ngayon?',
  'Anong mga dokumento ang kailangan para sa enrollment?',
  'Paano ako makakapag-request ng transcript of records?',
  'Sino ang mga available na kawani ng registrar?',
  'Saan ko ipapasa ang aking mga dokumento?',
];

export const VoiceAssistant: React.FC<VoiceAssistantProps> = ({
  language,
  aiConfigured,
  onVoiceUsed,
}) => {
  const [mode, setMode] = useState<'voice' | 'text'>('voice');
  const [muted, setMuted] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [inputText, setInputText] = useState('');
  const [demoNotice, setDemoNotice] = useState(!aiConfigured);
  const [micError, setMicError] = useState('');

  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 'welcome_1',
      role: 'assistant',
      text:
        language === 'fil'
          ? 'Kumusta! Ako si Queuely, ang iyong University Registrar Voice Buddy. Pindutin ang mikropono o mag-type ng tanong tungkol sa oras ng opisina, enrollment, o pagkuha ng dokumento!'
          : 'Hello! I am Queuely, your University Registrar Voice Buddy. Tap the microphone to speak or type a question about office hours, enrollment, staff availability, or requesting your transcript!',
      timestamp: new Date().toISOString(),
      mode: 'text',
      demoMode: !aiConfigured,
    },
  ]);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  useEffect(() => {
    return () => {
      stopPlayback();
      recognitionRef.current?.stop();
    };
  }, []);

  const stopPlayback = () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const speakWithBrowserFallback = (text: string) => {
    if (!('speechSynthesis' in window) || muted) {
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'fil' ? 'fil-PH' : 'en-US';
    utter.rate = 1.02;
    utter.pitch = 1.06;
    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const speakResponse = async (text: string) => {
    if (muted) return;
    stopPlayback();
    setIsSpeaking(true);

    try {
      const tts = await api.synthesizeSpeech({ text, language });
      if (!tts.demoMode && tts.audioBase64) {
        const audio = new Audio(`data:${tts.mimeType || 'audio/wav'};base64,${tts.audioBase64}`);
        activeAudioRef.current = audio;
        audio.onended = () => setIsSpeaking(false);
        audio.onerror = () => speakWithBrowserFallback(text);
        await audio.play();
        return;
      }
    } catch {
      // Fall through to browser speechSynthesis
    }

    speakWithBrowserFallback(text);
  };

  const handleSend = async (textToSend: string, triggerMode: 'voice' | 'text' = mode) => {
    const clean = textToSend.trim();
    if (!clean || isThinking) return;

    setMicError('');
    setLiveTranscript('');
    setInputText('');

    const userMsg: ChatEntry = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: new Date().toISOString(),
      mode: triggerMode,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setIsThinking(true);

    try {
      const res = await api.sendAiChat({
        message: clean,
        mode: triggerMode,
        language,
        history: nextMessages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
      });

      setDemoNotice(res.demoMode);
      if (triggerMode === 'voice') {
        onVoiceUsed?.();
      }

      const botMsg: ChatEntry = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        timestamp: new Date().toISOString(),
        mode: triggerMode,
        demoMode: res.demoMode,
      };
      setMessages((prev) => [...prev, botMsg]);
      setIsThinking(false);

      // Automatically read AI answers aloud when unmuted and in voice mode (or when spoken)
      if (!muted && (triggerMode === 'voice' || mode === 'voice')) {
        await speakResponse(res.reply);
      }
    } catch (err) {
      setIsThinking(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? `Sorry, I ran into a connection issue: ${err.message}`
              : 'Sorry, I could not process that request right now.',
          timestamp: new Date().toISOString(),
          mode: triggerMode,
          demoMode: true,
        },
      ]);
    }
  };

  const startVoiceCapture = async () => {
    setMicError('');
    stopPlayback();

    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => BrowserSpeechRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRecognition })
        .webkitSpeechRecognition;

    if (SpeechRecCtor) {
      try {
        const rec = new SpeechRecCtor();
        rec.lang = language === 'fil' ? 'fil-PH' : 'en-US';
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        let finalTranscript = '';
        rec.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0]?.transcript || '';
          }
          finalTranscript = combined;
          setLiveTranscript(combined);
        };

        rec.onerror = (ev) => {
          setIsListening(false);
          if (ev.error === 'not-allowed') {
            setMicError('Microphone permission was denied. Allow mic access in your browser or use Text Mode.');
          } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
            setMicError(`Voice input error (${ev.error}). You can type below anytime.`);
          }
        };

        rec.onend = () => {
          setIsListening(false);
          if (finalTranscript.trim()) {
            handleSend(finalTranscript.trim(), 'voice');
          }
        };

        recognitionRef.current = rec;
        setIsListening(true);
        rec.start();
        return;
      } catch {
        setIsListening(false);
      }
    }

    // Fallback: record audio clip and send to /api/ai/transcribe
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          setIsListening(false);
          const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = async () => {
            const base64 = String(reader.result || '').split(',')[1] || '';
            if (!base64) return;
            setIsThinking(true);
            try {
              const tr = await api.transcribeAudio({
                audioBase64: base64,
                mimeType: blob.type || 'audio/webm',
                language,
              });
              setIsThinking(false);
              if (tr.text) {
                handleSend(tr.text, 'voice');
              } else if (tr.error) {
                setMicError(tr.error);
              }
            } catch {
              setIsThinking(false);
              setMicError('Could not transcribe audio clip. Please type your question.');
            }
          };
          reader.readAsDataURL(blob);
        };
        mediaRecorderRef.current = recorder;
        setIsListening(true);
        recorder.start();
      } catch {
        setMicError('Microphone access unavailable. Switch to Text Mode or check browser permissions.');
      }
    } else {
      setMicError('Microphone capture is not supported in this browser. Please use Text Mode.');
    }
  };

  const stopVoiceCapture = () => {
    recognitionRef.current?.stop();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  };

  const mascotMood: MascotMood = isListening
    ? 'listening'
    : isThinking
      ? 'thinking'
      : isSpeaking
        ? 'speaking'
        : 'idle';

  const mascotBubble = isListening
    ? t(language, 'listening')
    : isThinking
      ? t(language, 'thinking')
      : isSpeaking
        ? t(language, 'speaking')
        : language === 'fil'
          ? 'Handa akong makinig!'
          : 'Tap the mic or ask a question!';

  const quickQuestions = language === 'fil' ? SAMPLE_QUESTIONS_FIL : SAMPLE_QUESTIONS_EN;

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left Interactive Voice Mascot Stage */}
      <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-[#102e68] via-[#1746a2] to-[#1e56c5] text-white p-6 border border-[#1746a2] shadow-lg flex flex-col items-center text-center">
        <div className="w-full flex items-center justify-between text-xs mb-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-100">
            <Sparkles className="w-3.5 h-3.5 text-[#ffb16f]" />
            <span>{demoNotice ? 'Demo Mode Active' : 'Live Gemini AI'}</span>
          </span>

          <button
            type="button"
            onClick={() => {
              if (!muted) stopPlayback();
              setMuted(!muted);
            }}
            aria-label={muted ? 'Unmute Queuely voice' : 'Mute Queuely voice'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{muted ? 'Muted' : 'Audio On'}</span>
          </button>
        </div>

        <div className="my-2">
          <QueuelyMascot mood={mascotMood} size="lg" speechBubble={mascotBubble} />
        </div>

        {/* Voice Mode / Text Mode Toggle */}
        <div className="mt-4 w-full grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/20 border border-white/10">
          <button
            type="button"
            onClick={() => setMode('voice')}
            className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'voice' ? 'bg-[#f47721] text-white' : 'text-blue-100 hover:text-white'
            }`}
          >
            <AudioLines className="w-3.5 h-3.5" />
            <span>{t(language, 'voiceMode')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (isListening) stopVoiceCapture();
              setMode('text');
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'text' ? 'bg-[#f47721] text-white' : 'text-blue-100 hover:text-white'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>{t(language, 'textMode')}</span>
          </button>
        </div>

        {/* Microphone Action Button & Sound Waveform */}
        <div className="mt-5 w-full flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={isListening ? stopVoiceCapture : startVoiceCapture}
            disabled={isThinking}
            aria-label={isListening ? 'Stop listening' : 'Speak to Queuely'}
            className={`w-16 h-16 rounded-full grid place-items-center shadow-xl transition-transform cursor-pointer ${
              isListening
                ? 'bg-rose-500 hover:bg-rose-600 scale-110 ring-4 ring-rose-300/40'
                : 'bg-[#f47721] hover:bg-[#ff8a3a] hover:scale-105'
            } disabled:opacity-50`}
          >
            {isListening ? <MicOff className="w-7 h-7 text-white" /> : <Mic className="w-7 h-7 text-white" />}
          </button>

          <p className="text-xs text-blue-100/90">
            {isListening
              ? 'Tap again to send spoken question'
              : 'Tap microphone and ask a question'}
          </p>

          {(isListening || isSpeaking) && (
            <div className="flex items-end justify-center gap-1 h-6" aria-hidden="true">
              {[0, 0.12, 0.24, 0.36, 0.18].map((delay, idx) => (
                <span
                  key={idx}
                  className="w-1.5 h-5 rounded-full bg-[#ffb16f] animate-sound-bar"
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
            </div>
          )}

          {liveTranscript && (
            <div className="w-full rounded-xl bg-white/10 border border-white/15 p-3 text-xs text-left text-white">
              <span className="text-[10px] uppercase tracking-wider text-[#ffb16f] block mb-1">
                Heard:
              </span>
              {liveTranscript}
            </div>
          )}

          {micError && (
            <div className="w-full rounded-xl bg-rose-950/60 border border-rose-400/40 p-2.5 text-xs text-rose-100">
              {micError}
            </div>
          )}
        </div>
      </div>

      {/* Right Chat Stream & Quick Questions */}
      <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#0f1a33] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col hc-surface">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#13203d]">
          <div>
            <h3 className="font-display font-bold text-base text-[#1746a2] dark:text-white">
              Queuely AI Voice &amp; Chat Assistant
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {demoNotice
                ? 'Demo Mode (using live portal data; configure GEMINI_API_KEY in Secrets for Gemini 4 AI)'
                : 'Connected to Gemini AI with live university registrar context'}
            </p>
          </div>
          {isSpeaking && (
            <button
              type="button"
              onClick={stopPlayback}
              className="px-3 py-1.5 rounded-lg bg-[#f47721]/15 text-[#d45d0d] dark:text-[#ffb16f] text-xs font-bold cursor-pointer"
            >
              Stop Speaking
            </button>
          )}
        </div>

        {/* Message List */}
        <div className="h-[380px] overflow-y-auto p-5 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#1746a2] text-white rounded-br-sm'
                    : 'bg-slate-100 dark:bg-[#172647] text-slate-800 dark:text-slate-100 rounded-bl-sm border border-slate-200 dark:border-slate-700'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.text}</p>
                <div
                  className={`mt-2 flex items-center gap-3 text-[11px] ${
                    msg.role === 'user' ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span className="font-mono-num">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {msg.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => speakResponse(msg.text)}
                      aria-label="Replay answer aloud"
                      className="inline-flex items-center gap-1 font-semibold text-[#1746a2] dark:text-[#ffb16f] hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Replay</span>
                    </button>
                  )}
                  {msg.demoMode && <span>Demo Mode</span>}
                </div>
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex items-start">
              <div className="rounded-2xl rounded-bl-sm bg-slate-100 dark:bg-[#172647] border border-slate-200 dark:border-slate-700 px-4 py-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300">
                <span className="inline-flex gap-1" aria-hidden="true">
                  <span className="w-2 h-2 rounded-full bg-[#f47721] animate-bounce" />
                  <span
                    className="w-2 h-2 rounded-full bg-[#f47721] animate-bounce"
                    style={{ animationDelay: '0.15s' }}
                  />
                  <span
                    className="w-2 h-2 rounded-full bg-[#f47721] animate-bounce"
                    style={{ animationDelay: '0.3s' }}
                  />
                </span>
                <span>{t(language, 'thinking')}</span>
              </div>
            </div>
          )}
          <div ref={listEndRef} />
        </div>

        {/* Suggested Questions */}
        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-[#111d38] flex flex-wrap gap-2">
          {quickQuestions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => handleSend(q, 'text')}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#172647] border border-slate-200 dark:border-slate-700 hover:border-[#f47721] text-xs font-medium text-[#1746a2] dark:text-slate-200 cursor-pointer transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Text Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(inputText, 'text');
          }}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={t(language, 'askPlaceholder')}
            aria-label="Ask Queuely a question"
            className="flex-1 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#132141] text-sm outline-none focus:border-[#1746a2]"
          />
          <button
            type="button"
            onClick={isListening ? stopVoiceCapture : startVoiceCapture}
            aria-label={isListening ? 'Stop microphone' : 'Start microphone'}
            className={`p-3 rounded-xl border cursor-pointer transition-colors ${
              isListening
                ? 'bg-rose-500 border-rose-500 text-white'
                : 'bg-slate-100 dark:bg-[#172647] border-slate-200 dark:border-slate-700 text-[#1746a2] dark:text-slate-200 hover:border-[#f47721]'
            }`}
          >
            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
          <button
            type="submit"
            disabled={!inputText.trim() || isThinking}
            aria-label="Send message"
            className="px-5 py-3 rounded-xl bg-[#f47721] hover:bg-[#df6412] disabled:opacity-50 text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
