import { useCallback, useState } from 'react';

const TONE_PRESETS = {
  chime: { type: 'sine', startFreq: 880, endFreq: 1760, peakGain: 0.25, duration: 0.4 },
  alert: { type: 'triangle', startFreq: 587.33, endFreq: 880, peakGain: 0.2, duration: 0.35 },
};

export function useAudioAlert(defaultMuted = false) {
  const [isMuted, setIsMuted] = useState(defaultMuted);

  const play = useCallback(
    (preset = 'chime') => {
      if (isMuted || typeof window === 'undefined') return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        const config = TONE_PRESETS[preset] || TONE_PRESETS.chime;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = config.type;
        osc.frequency.setValueAtTime(config.startFreq, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(config.endFreq, ctx.currentTime + 0.14);

        gain.gain.setValueAtTime(config.peakGain, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + config.duration);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + config.duration);
        osc.onended = () => {
          ctx.close().catch(() => {});
        };
      } catch {
        // Browser memblokir autoplay sebelum interaksi pengguna
      }
    },
    [isMuted]
  );

  const toggleMute = useCallback(() => setIsMuted((prev) => !prev), []);

  return { play, isMuted, setIsMuted, toggleMute };
}

export default useAudioAlert;
