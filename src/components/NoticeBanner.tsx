"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import { Notice } from "@/types";

type Props = {
  notice: Notice | null;
  onDismiss: () => void;
};

let unlockedAudioContext: AudioContext | null = null;

function getAudioContext() {
  unlockedAudioContext ??= new AudioContext();
  return unlockedAudioContext;
}

async function unlockAudio() {
  try {
    const ctx = getAudioContext();

    if (ctx.state === "suspended") {
      await ctx.resume();
    }
  } catch {
    // Safari may still block audio until a real user gesture.
  }
}

function playNoticeSound() {
  try {
    const ctx = getAudioContext();

    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const playTone = (
      freq: number,
      startTime: number,
      duration: number,
      vol: number,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();

      osc.type = "sine";
      osc.connect(gain);
      gain.connect(compressor);
      compressor.connect(ctx.destination);
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(vol, startTime + 0.015);
      gain.gain.setValueAtTime(vol, startTime + duration - 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    const t = ctx.currentTime + 0.05;
    playTone(659.25, t, 0.18, 0.28);
    playTone(830.61, t + 0.2, 0.18, 0.28);
    playTone(987.77, t + 0.4, 0.22, 0.28);
  } catch {
    // AudioContext недоступний — ігноруємо
  }
}

export default function NoticeBanner({ notice, onDismiss }: Props) {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handler = () => void unlockAudio();

    window.addEventListener("click", handler, { once: true });
    window.addEventListener("touchstart", handler, { once: true });
    window.addEventListener("pointerdown", handler, { once: true });

    return () => {
      window.removeEventListener("click", handler);
      window.removeEventListener("touchstart", handler);
      window.removeEventListener("pointerdown", handler);
    };
  }, []);

  useEffect(() => {
    let showTimer: ReturnType<typeof setTimeout> | null = null;

    if (!notice) {
      showTimer = setTimeout(() => setVisible(false), 0);
      return () => {
        if (showTimer) clearTimeout(showTimer);
      };
    }

    showTimer = setTimeout(() => {
      setVisible(true);
      playNoticeSound();
    }, 0);

    // Автозакрити через 6 секунд
    timerRef.current = setTimeout(() => {
      setVisible(false);
      setTimeout(onDismiss, 350);
    }, 6000);

    return () => {
      if (showTimer) clearTimeout(showTimer);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [notice, onDismiss]);

  const dismiss = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setVisible(false);
    setTimeout(onDismiss, 350);
  };

  if (!notice) return null;

  return (
    <div
      className={`fixed top-0 left-0 right-0 z-50 flex justify-center px-3 transition-all duration-350 ease-out ${
        visible ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0"
      }`}
      style={{ paddingTop: "max(env(safe-area-inset-top), 12px)" }}
    >
      <div
        role="status"
        className="mt-1 w-full max-w-sm overflow-hidden rounded-[26px] bg-[var(--teal)] text-[var(--on-teal)] shadow-[0_12px_36px_rgba(0,0,0,0.28)]"
      >
        <div className="flex items-start gap-3 py-3 pl-4 pr-2">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-[var(--lav-2)] text-[#16191d]">
            <Bell className="size-[18px]" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="text-[13px] opacity-70">Оголошення</div>
            <p className="line-clamp-4 text-[15px] leading-snug">{notice.text}</p>
          </div>

          <button
            type="button"
            onClick={dismiss}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full opacity-80 transition-opacity hover:opacity-100"
            aria-label="Закрити"
          >
            <X className="size-[18px]" />
          </button>
        </div>

        {/* Скільки лишилось до автозакриття */}
        <div
          className="h-[3px] origin-left bg-[var(--lav-2)]"
          style={{ animation: visible ? "notice-progress 6s linear forwards" : "none" }}
        />
      </div>
    </div>
  );
}
