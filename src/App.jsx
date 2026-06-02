import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Gauge,
  Mic2,
  Pause,
  Play,
  RefreshCcw,
  SlidersHorizontal,
  Square,
  Volume2,
} from 'lucide-react';

const SAMPLE_TEXT =
  'Welcome to your text to speech converter. Type or paste text here, choose a voice, then press play.';

function App() {
  const [text, setText] = useState(SAMPLE_TEXT);
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [volume, setVolume] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const utteranceRef = useRef(null);

  const supportsSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!supportsSpeech) return undefined;

    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);
      setSelectedVoice((current) => current || availableVoices[0]?.name || '');
    };

    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);

    return () => {
      window.speechSynthesis.cancel();
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [supportsSpeech]);

  const chosenVoice = useMemo(
    () => voices.find((voice) => voice.name === selectedVoice),
    [selectedVoice, voices]
  );

  const canSpeak = supportsSpeech && text.trim().length > 0;
  const canDownload = text.trim().length > 0;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const estimatedMinutes = Math.max(1, Math.ceil(wordCount / 150));

  const speak = () => {
    if (!canSpeak) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.voice = chosenVoice || null;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;
    utterance.onend = () => {
      setIsSpeaking(false);
      setIsPaused(false);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setIsPaused(false);
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
    setIsPaused(false);
  };

  const pause = () => {
    window.speechSynthesis.pause();
    setIsPaused(true);
  };

  const resume = () => {
    window.speechSynthesis.resume();
    setIsPaused(false);
  };

  const stop = () => {
    window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setIsSpeaking(false);
    setIsPaused(false);
  };

  const reset = () => {
    stop();
    setText(SAMPLE_TEXT);
    setRate(1);
    setPitch(1);
    setVolume(1);
  };

  const downloadText = () => {
    if (!canDownload) return;

    const blob = new Blob([text.trim()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'text-to-speech-script.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen px-4 py-6 text-slate-950 sm:px-6 lg:px-8">
      <section className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-5xl flex-col justify-center gap-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/80 px-3 py-1 text-sm font-medium text-teal-800 shadow-sm">
              <Volume2 aria-hidden="true" className="h-4 w-4" />
              Browser powered speech
            </div>
            <h1 className="text-4xl font-semibold tracking-normal text-slate-950 sm:text-5xl">
              Text To Speech Converter
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
              Turn written words into clear audio with a simple, distraction-free web interface.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">
            <Mic2 aria-hidden="true" className="h-4 w-4 text-teal-700" />
            {voices.length || 0} voices found
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
            <div className="mb-3 flex items-center justify-between gap-3">
              <label htmlFor="speech-text" className="text-sm font-semibold text-slate-800">
                Text
              </label>
              <span className="text-sm text-slate-500">
                {wordCount} words · about {estimatedMinutes} min
              </span>
            </div>
            <textarea
              id="speech-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Type or paste text to convert into speech..."
              className="min-h-[21rem] w-full resize-none rounded-lg border border-slate-200 bg-slate-50 p-4 text-base leading-7 text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
            />

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={speak}
                disabled={!canSpeak}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-teal-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Play aria-hidden="true" className="h-4 w-4" />
                Speak
              </button>
              <button
                type="button"
                onClick={isPaused ? resume : pause}
                disabled={!isSpeaking}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
              >
                {isPaused ? (
                  <Play aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <Pause aria-hidden="true" className="h-4 w-4" />
                )}
                {isPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={stop}
                disabled={!isSpeaking}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
              >
                <Square aria-hidden="true" className="h-4 w-4" />
                Stop
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <RefreshCcw aria-hidden="true" className="h-4 w-4" />
                Reset
              </button>
              <button
                type="button"
                onClick={downloadText}
                disabled={!canDownload}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                Download
              </button>
            </div>
          </section>

          <aside className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
            <div className="mb-5 flex items-center gap-2">
              <SlidersHorizontal aria-hidden="true" className="h-5 w-5 text-teal-700" />
              <h2 className="text-lg font-semibold text-slate-900">Controls</h2>
            </div>

            {!supportsSpeech && (
              <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                Your browser does not support speech synthesis.
              </p>
            )}

            <div className="space-y-5">
              <div>
                <label htmlFor="voice" className="mb-2 block text-sm font-semibold text-slate-800">
                  Voice
                </label>
                <select
                  id="voice"
                  value={selectedVoice}
                  onChange={(event) => setSelectedVoice(event.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100"
                >
                  {voices.length === 0 ? (
                    <option>Default voice</option>
                  ) : (
                    voices.map((voice) => (
                      <option key={`${voice.name}-${voice.lang}`} value={voice.name}>
                        {voice.name} ({voice.lang})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <RangeControl
                label="Speed"
                value={rate}
                min="0.5"
                max="2"
                step="0.1"
                icon={<Gauge aria-hidden="true" className="h-4 w-4" />}
                onChange={setRate}
              />
              <RangeControl
                label="Pitch"
                value={pitch}
                min="0"
                max="2"
                step="0.1"
                icon={<SlidersHorizontal aria-hidden="true" className="h-4 w-4" />}
                onChange={setPitch}
              />
              <RangeControl
                label="Volume"
                value={volume}
                min="0"
                max="1"
                step="0.1"
                icon={<Volume2 aria-hidden="true" className="h-4 w-4" />}
                onChange={setVolume}
              />
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}

function RangeControl({ icon, label, max, min, onChange, step, value }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <span className="text-teal-700">{icon}</span>
          {label}
        </label>
        <span className="min-w-10 rounded-md bg-slate-100 px-2 py-1 text-center text-xs font-semibold text-slate-600">
          {Number(value).toFixed(1)}
        </span>
      </div>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-2 w-full cursor-pointer accent-teal-700"
      />
    </div>
  );
}

export default App;
