import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Gauge,
  Mic2,
  Pause,
  Play,
  RefreshCcw,
  Square,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';

const SAMPLE_TEXT =
  'Good narration starts with clean text. Paste a paragraph, choose the voice you like, then tune the pace until it sounds natural.';

const VOICE_FILTERS = ['All', 'Local', 'Remote'];

function App() {
  const [text, setText] = useState(SAMPLE_TEXT);
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [voiceFilter, setVoiceFilter] = useState('All');
  const [audioExportMessage, setAudioExportMessage] = useState('');
  const [isExportingAudio, setIsExportingAudio] = useState(false);
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [volume, setVolume] = useState(0.9);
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

  const filteredVoices = useMemo(() => {
    if (voiceFilter === 'Local') return voices.filter((voice) => voice.localService);
    if (voiceFilter === 'Remote') return voices.filter((voice) => !voice.localService);
    return voices;
  }, [voiceFilter, voices]);

  const chosenVoice = useMemo(
    () => voices.find((voice) => voice.name === selectedVoice),
    [selectedVoice, voices]
  );

  const cleanText = text.trim();
  const canSpeak = supportsSpeech && cleanText.length > 0;
  const canDownloadAudio = canSpeak && !isExportingAudio;
  const wordCount = cleanText ? cleanText.split(/\s+/).length : 0;
  const characterCount = text.length;
  const estimatedSeconds = Math.max(5, Math.round((wordCount / 155) * 60));
  const estimatedTime =
    estimatedSeconds >= 60
      ? `${Math.floor(estimatedSeconds / 60)}m ${estimatedSeconds % 60}s`
      : `${estimatedSeconds}s`;

  const status = !supportsSpeech
    ? 'Speech unavailable'
    : isPaused
      ? 'Paused'
      : isSpeaking
        ? 'Speaking'
        : 'Ready';

  const speak = () => {
    if (!canSpeak) return;

    window.speechSynthesis.cancel();

    const utterance = createUtterance(cleanText, chosenVoice, rate, pitch, volume);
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

  const pauseOrResume = () => {
    if (!isSpeaking) return;

    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      return;
    }

    window.speechSynthesis.pause();
    setIsPaused(true);
  };

  const stop = () => {
    if (!supportsSpeech) return;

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
    setVolume(0.9);
  };

  const clearText = () => {
    stop();
    setText('');
    setAudioExportMessage('');
  };

  const downloadText = () => {
    if (!cleanText) return;

    const blob = new Blob([cleanText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'winski-lab-script.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const downloadAudio = () => {
    if (!canDownloadAudio) return;

    if (!navigator.mediaDevices?.getDisplayMedia || typeof MediaRecorder === 'undefined') {
      setAudioExportMessage('Audio download is not supported by this browser.');
      return;
    }

    exportSpeechAudio();
  };

  const exportSpeechAudio = async () => {
    let captureStream;

    setIsExportingAudio(true);
    setAudioExportMessage('Choose this browser tab and enable tab audio to create the download.');
    stop();

    try {
      captureStream = await navigator.mediaDevices.getDisplayMedia({
        audio: true,
        video: true,
      });

      const audioTracks = captureStream.getAudioTracks();

      if (audioTracks.length === 0) {
        setAudioExportMessage('No tab audio was shared, so WinskiLab could not create an audio file.');
        return;
      }

      const audioStream = new MediaStream(audioTracks);
      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(audioStream, { mimeType })
        : new MediaRecorder(audioStream);
      const chunks = [];

      recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      });

      await new Promise((resolve, reject) => {
        recorder.addEventListener('stop', resolve, { once: true });
        recorder.addEventListener('error', () => reject(new Error('Recording failed.')), {
          once: true,
        });

        const utterance = createUtterance(cleanText, chosenVoice, rate, pitch, volume);

        utterance.onend = () => {
          setIsSpeaking(false);
          setIsPaused(false);
          if (recorder.state !== 'inactive') recorder.stop();
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          setIsPaused(false);
          if (recorder.state !== 'inactive') recorder.stop();
          reject(new Error('Speech playback failed.'));
        };

        utteranceRef.current = utterance;
        recorder.start();
        window.speechSynthesis.speak(utterance);
        setIsSpeaking(true);
        setIsPaused(false);
      });

      if (chunks.length === 0) {
        setAudioExportMessage('WinskiLab did not receive audio from the shared tab.');
        return;
      }

      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = 'winski-lab-voice.webm';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setAudioExportMessage('Audio downloaded as winski-lab-voice.webm.');
    } catch (error) {
      setAudioExportMessage(
        error.name === 'NotAllowedError'
          ? 'Audio download was cancelled before tab audio was shared.'
          : 'WinskiLab could not create the audio download.'
      );
    } finally {
      captureStream?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis.cancel();
      utteranceRef.current = null;
      setIsSpeaking(false);
      setIsPaused(false);
      setIsExportingAudio(false);
    }
  };

  return (
    <main className="min-h-screen bg-stone-50 text-zinc-950">
      <section className="mx-auto grid min-h-screen w-full max-w-7xl gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:px-8">
        <div className="flex min-h-[calc(100vh-2.5rem)] flex-col gap-5">
          <header className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800">
                <Volume2 aria-hidden="true" className="h-4 w-4" />
                {status}
              </div>
              <h1 className="text-4xl font-semibold tracking-normal text-zinc-950 sm:text-5xl">
                WinskiLab
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-zinc-600">
                Write, preview, and shape speech from one focused workspace.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:w-[21rem]">
              <Metric label="Words" value={wordCount} />
              <Metric label="Chars" value={characterCount} />
              <Metric label="Read" value={estimatedTime} />
            </div>
          </header>

          <section className="flex flex-1 flex-col rounded-lg border border-zinc-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 p-3">
              <label htmlFor="speech-text" className="text-sm font-semibold text-zinc-800">
                Script
              </label>
              <div className="flex items-center gap-2">
                <IconButton label="Reset script" onClick={reset}>
                  <RefreshCcw aria-hidden="true" className="h-4 w-4" />
                </IconButton>
                <IconButton label="Clear script" onClick={clearText} disabled={!text}>
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </IconButton>
                <IconButton label="Download script" onClick={downloadText} disabled={!cleanText}>
                  <Download aria-hidden="true" className="h-4 w-4" />
                </IconButton>
              </div>
            </div>

            <textarea
              id="speech-text"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setAudioExportMessage('');
              }}
              placeholder="Type or paste text to convert into speech..."
              className="min-h-[24rem] flex-1 resize-none bg-white p-5 text-lg leading-8 text-zinc-900 outline-none placeholder:text-zinc-400 focus:ring-4 focus:ring-emerald-100"
            />

            <div className="flex flex-wrap items-center gap-3 border-t border-zinc-200 p-3">
              <button
                type="button"
                onClick={speak}
                disabled={!canSpeak}
                className="inline-flex h-11 items-center gap-2 rounded-md bg-zinc-950 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300"
              >
                <Play aria-hidden="true" className="h-4 w-4" />
                Speak
              </button>
              <button
                type="button"
                onClick={pauseOrResume}
                disabled={!isSpeaking}
                className="inline-flex h-11 items-center gap-2 rounded-md border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:text-zinc-300"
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
                className="inline-flex h-11 items-center gap-2 rounded-md border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:text-zinc-300"
              >
                <Square aria-hidden="true" className="h-4 w-4" />
                Stop
              </button>
              <button
                type="button"
                onClick={downloadAudio}
                disabled={!canDownloadAudio}
                className="inline-flex h-11 items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-white disabled:text-zinc-300"
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                {isExportingAudio ? 'Recording...' : 'Download audio'}
              </button>
            </div>

            {audioExportMessage && (
              <div className="border-t border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                {audioExportMessage}
              </div>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-5 lg:py-[5.25rem]">
          <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-zinc-950">Voice</h2>
                <p className="text-sm text-zinc-500">{voices.length} available</p>
              </div>
              <Mic2 aria-hidden="true" className="h-5 w-5 text-emerald-700" />
            </div>

            {!supportsSpeech && (
              <p className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                Speech synthesis is not available in this browser.
              </p>
            )}

            <div className="mb-4 grid grid-cols-3 gap-1 rounded-md bg-zinc-100 p-1">
              {VOICE_FILTERS.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setVoiceFilter(filter)}
                  className={`h-9 rounded text-sm font-semibold transition ${
                    voiceFilter === filter
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>

            <label htmlFor="voice" className="mb-2 block text-sm font-semibold text-zinc-800">
              Selected voice
            </label>
            <select
              id="voice"
              value={selectedVoice}
              onChange={(event) => setSelectedVoice(event.target.value)}
              className="h-11 w-full rounded-md border border-zinc-200 bg-stone-50 px-3 text-sm text-zinc-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
            >
              {filteredVoices.length === 0 ? (
                <option value="">Default voice</option>
              ) : (
                filteredVoices.map((voice) => (
                  <option key={`${voice.name}-${voice.lang}`} value={voice.name}>
                    {voice.name} ({voice.lang})
                  </option>
                ))
              )}
            </select>

            <dl className="mt-4 grid gap-2 text-sm">
              <VoiceDetail label="Language" value={chosenVoice?.lang || 'Browser default'} />
              <VoiceDetail
                label="Source"
                value={chosenVoice ? (chosenVoice.localService ? 'Local' : 'Remote') : 'Default'}
              />
            </dl>
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-zinc-950">Tuning</h2>
                <p className="text-sm text-zinc-500">Adjust playback before speaking.</p>
              </div>
              <Wand2 aria-hidden="true" className="h-5 w-5 text-amber-600" />
            </div>

            <div className="space-y-5">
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
                icon={<Wand2 aria-hidden="true" className="h-4 w-4" />}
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
          </section>
        </aside>
      </section>
    </main>
  );
}

function createUtterance(text, voice, rate, pitch, volume) {
  const utterance = new SpeechSynthesisUtterance(text);

  utterance.voice = voice || null;
  utterance.rate = rate;
  utterance.pitch = pitch;
  utterance.volume = volume;

  return utterance;
}

function getSupportedAudioMimeType() {
  const mimeTypes = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'video/webm;codecs=opus',
    'video/webm',
  ];

  return mimeTypes.find((mimeType) => MediaRecorder.isTypeSupported(mimeType)) || '';
}

function IconButton({ children, disabled = false, label, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:text-zinc-300"
    >
      {children}
    </button>
  );
}

function Metric({ label, value }) {
  return (
    <div className="rounded-md border border-zinc-200 bg-white px-3 py-2 shadow-sm">
      <div className="text-xs font-medium uppercase text-zinc-500">{label}</div>
      <div className="mt-1 truncate text-lg font-semibold text-zinc-950">{value}</div>
    </div>
  );
}

function RangeControl({ icon, label, max, min, onChange, step, value }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-semibold text-zinc-800">
          <span className="text-emerald-700">{icon}</span>
          {label}
        </label>
        <span className="min-w-10 rounded bg-zinc-100 px-2 py-1 text-center text-xs font-semibold text-zinc-600">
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
        className="h-2 w-full cursor-pointer accent-emerald-700"
      />
    </div>
  );
}

function VoiceDetail({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md bg-stone-50 px-3 py-2">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="truncate text-right font-medium text-zinc-800">{value}</dd>
    </div>
  );
}

export default App;
