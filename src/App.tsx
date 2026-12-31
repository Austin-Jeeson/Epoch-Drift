import {ChevronDown, ChevronUp, Pause, Play, RotateCcw, Volume2, VolumeX} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {
  DesertRunnerEngine,
  type CameraPreset,
  type HudSnapshot,
  type LightingPreset,
} from './game/engine';

const INITIAL_HUD: HudSnapshot = {
  mode: 'START',
  score: 0,
  highScore: 0,
  orbs: 0,
  epoch: 1,
  speedKmh: 65,
  isNewBest: false,
  muted: false,
  cameraPreset: 'cinematic',
  lightingPreset: 'auto',
  epochBanner: null,
};

function formatScore(val: number): string {
  return String(Math.floor(val)).padStart(5, '0');
}

const CAMERA_OPTIONS: Array<{id: CameraPreset; label: string}> = [
  {id: 'cinematic', label: '3/4 View'},
  {id: 'side', label: 'Side'},
  {id: 'dynamic', label: 'Action'},
];

const LIGHTING_OPTIONS: Array<{id: LightingPreset; label: string}> = [
  {id: 'auto', label: 'Auto'},
  {id: 'golden', label: 'Golden'},
  {id: 'dusk', label: 'Dusk'},
  {id: 'twilight', label: 'Twilight'},
];

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<DesertRunnerEngine | null>(null);
  const swipeStartYRef = useRef<number | null>(null);
  const swipeUsedRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [dockOpen, setDockOpen] = useState(true);
  const [isCoarse, setIsCoarse] = useState(false);

  useEffect(() => {
    setIsCoarse(Boolean(window.matchMedia?.('(pointer: coarse)').matches));
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const engine = new DesertRunnerEngine(mount, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isUtilityControl =
        target?.tagName === 'BUTTON' && target.dataset.utility === 'true';
      if (isUtilityControl && (e.code === 'Space' || e.code === 'Enter')) {
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) engine.pressJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        engine.pressDuck(!e.repeat);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        if (!e.repeat) engine.pressJump();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        if (!e.repeat) engine.togglePause();
      } else if (e.code === 'KeyM') {
        if (!e.repeat) engine.toggleMute();
      } else if (e.code === 'KeyH') {
        if (!e.repeat) setDockOpen((prev) => !prev);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        engine.releaseJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        engine.releaseDuck();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hud.mode !== 'PLAYING') return;
    if ((e.target as HTMLElement).closest('button')) return;
    swipeStartYRef.current = e.clientY;
    swipeUsedRef.current = false;
    engineRef.current?.pressJump();
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hud.mode !== 'PLAYING' || swipeStartYRef.current === null || swipeUsedRef.current) return;
    if (e.clientY - swipeStartYRef.current > 36) {
      swipeUsedRef.current = true;
      engineRef.current?.triggerSwipeDuck();
    }
  };

  const handleStagePointerUp = () => {
    if (hud.mode === 'PLAYING') {
      engineRef.current?.releaseJump();
    }
    swipeStartYRef.current = null;
    swipeUsedRef.current = false;
  };

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#140c08] text-[#faf2e4] select-none touch-none"
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={handleStagePointerUp}
    >
      {/* Isolated WebGL Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" aria-label="Epoch Drift 3D desert runner" />

      {/* Subtle atmospheric edge vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 45%, transparent 56%, rgba(18, 10, 6, 0.42) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Minimal Top-Left Unboxed HUD */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-10 flex items-start justify-between px-6 pt-5">
        <div
          className={`flex flex-wrap items-baseline gap-x-7 gap-y-2 transition-opacity duration-200 ${
            hud.mode === 'START' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="flex flex-col gap-0.5 [text-shadow:0_2px_12px_rgba(14,8,5,0.75)]">
            <span className="text-[11px] font-medium tracking-[0.1em] uppercase text-[#faf2e4]/70">
              Score
            </span>
            <span className="font-mono tabular-nums text-2xl font-semibold leading-none">
              {formatScore(hud.score)}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 [text-shadow:0_2px_12px_rgba(14,8,5,0.75)]">
            <span className="text-[11px] font-medium tracking-[0.1em] uppercase text-[#faf2e4]/70">
              Best
            </span>
            <span className="font-mono tabular-nums text-2xl font-semibold leading-none text-[#e3c496]">
              {formatScore(hud.highScore)}
            </span>
          </div>

          <span className="hidden sm:inline-block self-center h-6 w-px bg-[#faf2e4]/20" aria-hidden="true" />

          <div className="flex flex-col gap-0.5 [text-shadow:0_2px_12px_rgba(14,8,5,0.75)]">
            <span className="text-[11px] font-medium tracking-[0.1em] uppercase text-[#faf2e4]/70">
              Insights
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-2xl font-semibold leading-none text-[#ecc77d]">
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 1.5L13.5 8L8 14.5L2.5 8L8 1.5Z" fill="#ecc77d" stroke="#faf2e4" strokeWidth="1" />
              </svg>
              {hud.orbs}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 [text-shadow:0_2px_12px_rgba(14,8,5,0.75)]">
            <span className="text-[11px] font-medium tracking-[0.1em] uppercase text-[#faf2e4]/70">
              Epoch
            </span>
            <span className="font-mono tabular-nums text-2xl font-semibold leading-none">
              {hud.epoch}
            </span>
          </div>
        </div>

        {/* Quiet Top-Right Speed Readout during active run */}
        {hud.mode === 'PLAYING' && (
          <div className="hidden sm:flex flex-col items-end gap-0.5 [text-shadow:0_2px_12px_rgba(14,8,5,0.75)]">
            <span className="text-[11px] font-medium tracking-[0.1em] uppercase text-[#faf2e4]/65">
              Velocity
            </span>
            <span className="font-mono tabular-nums text-lg font-medium leading-none text-[#faf2e4]/90">
              {hud.speedKmh} km/h
            </span>
          </div>
        )}
      </header>

      {/* Epoch Milestone Toast */}
      <div
        className={`pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-10 text-2xl tracking-[0.08em] text-[#ecc77d] transition-all duration-300 [text-shadow:0_2px_16px_rgba(14,8,5,0.85)] ${
          hud.epochBanner ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
        }`}
        style={{fontFamily: '"Iowan Old Style", "Palatino Linotype", Georgia, serif'}}
        aria-live="polite"
      >
        {hud.epochBanner}
      </div>

      {/* Start Overlay — Airy over live 3D desert dunes */}
      {hud.mode === 'START' && (
        <section
          className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 pb-20 text-center"
          style={{
            background:
              'linear-gradient(180deg, rgba(20,12,8,0.28) 0%, rgba(20,12,8,0.12) 48%, rgba(20,12,8,0.48) 100%)',
          }}
        >
          <div className="max-w-xl flex flex-col items-center [text-shadow:0_4px_24px_rgba(14,8,5,0.8)]">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#ecc77d] mb-3">
              3D Desert Data Runner
            </p>
            <h1
              className="text-5xl sm:text-7xl font-semibold tracking-tight text-[#faf2e4] leading-[1.02]"
              style={{fontFamily: '"Iowan Old Style", "Palatino Linotype", Georgia, serif'}}
            >
              Epoch Drift
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#faf2e4]/80 max-w-md leading-relaxed">
              Pilot an autonomous desert rover over glowing data nodes, duck beneath hovering drones, and gather Insight orbs across shifting dunes.
            </p>

            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="mt-7 inline-flex items-center justify-center rounded-full bg-[#c8613f] hover:bg-[#e07b56] active:scale-[0.98] px-8 py-3.5 text-sm font-semibold text-[#faf2e4] border border-[#faf2e4]/25 transition-all cursor-pointer whitespace-nowrap shadow-[0_12px_32px_rgba(14,8,5,0.45)] focus-visible:outline-2 focus-visible:outline-[#ecc77d] focus-visible:outline-offset-2"
            >
              Start Game
            </button>

            <p className="mt-5 text-xs sm:text-sm text-[#faf2e4]/75">
              Space / Up / Tap — Jump &amp; Double-Jump
              <span className="mx-2 text-[#faf2e4]/35" aria-hidden="true">
                ·
              </span>
              Down / Swipe — Duck
            </p>

            {hud.highScore > 0 && (
              <p className="mt-2.5 font-mono tabular-nums text-xs tracking-wider text-[#e3c496]">
                Best run · {formatScore(hud.highScore)}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Pause Overlay */}
      {hud.mode === 'PAUSED' && (
        <section className="absolute inset-0 z-20 flex items-center justify-center px-6 bg-[#140c08]/45">
          <div className="w-full max-w-sm rounded-2xl border border-[#e3c496]/25 bg-[#1b110c]/92 p-7 text-center shadow-[0_24px_64px_rgba(10,5,3,0.65)]">
            <h2
              className="text-3xl font-semibold text-[#faf2e4]"
              style={{fontFamily: '"Iowan Old Style", "Palatino Linotype", Georgia, serif'}}
            >
              Paused
            </h2>
            <p className="mt-2 text-sm text-[#faf2e4]/70">The dunes are holding steady.</p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="inline-flex items-center gap-2 rounded-full bg-[#c8613f] hover:bg-[#e07b56] px-6 py-2.5 text-sm font-semibold text-[#faf2e4] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startGame()}
                className="inline-flex items-center gap-2 rounded-full border border-[#e3c496]/25 bg-[#2a1a12] hover:bg-[#3a2419] px-5 py-2.5 text-sm font-medium text-[#faf2e4] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Restart
              </button>
            </div>
            <p className="mt-4 text-xs text-[#faf2e4]/50">Press P or Escape to resume</p>
          </div>
        </section>
      )}

      {/* Game Over Overlay */}
      {hud.mode === 'GAME_OVER' && (
        <section className="absolute inset-0 z-20 flex items-center justify-center px-6 bg-[#140c08]/45">
          <div className="w-full max-w-md rounded-2xl border border-[#e3c496]/25 bg-[#1b110c]/92 p-8 text-center shadow-[0_24px_64px_rgba(10,5,3,0.68)]">
            <h2
              className="text-4xl font-semibold text-[#faf2e4]"
              style={{fontFamily: '"Iowan Old Style", "Palatino Linotype", Georgia, serif'}}
            >
              Run Ended
            </h2>
            <p className="mt-2 text-sm text-[#ecc77d]">
              {hud.isNewBest ? `New best · Epoch ${hud.epoch}` : `Reached Epoch ${hud.epoch}`}
            </p>

            <div className="my-6 grid grid-cols-3 gap-3 border-y border-[#e3c496]/20 py-5">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] uppercase tracking-[0.08em] text-[#faf2e4]/55">
                  Score
                </span>
                <span className="font-mono tabular-nums text-2xl font-semibold text-[#faf2e4]">
                  {formatScore(hud.score)}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[11px] uppercase tracking-[0.08em] text-[#faf2e4]/55">
                  Best
                </span>
                <span className="font-mono tabular-nums text-2xl font-semibold text-[#e3c496]">
                  {formatScore(hud.highScore)}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[11px] uppercase tracking-[0.08em] text-[#faf2e4]/55">
                  Insights
                </span>
                <span className="font-mono tabular-nums text-2xl font-semibold text-[#ecc77d]">
                  {hud.orbs}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="inline-flex items-center justify-center rounded-full bg-[#c8613f] hover:bg-[#e07b56] active:scale-[0.98] px-8 py-3 text-sm font-semibold text-[#faf2e4] border border-[#faf2e4]/20 transition-all cursor-pointer whitespace-nowrap"
            >
              Play Again
            </button>
            <p className="mt-4 text-xs text-[#faf2e4]/50">
              Press Space or Enter to restart immediately
            </p>
          </div>
        </section>
      )}

      {/* Touch Duck Button (Mobile / Coarse Pointer Only) */}
      {isCoarse && hud.mode === 'PLAYING' && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            engineRef.current?.pressDuck(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            engineRef.current?.releaseDuck();
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            engineRef.current?.releaseDuck();
          }}
          className="absolute left-4 bottom-20 z-20 inline-flex items-center gap-1.5 rounded-full border border-[#e3c496]/30 bg-[#1b110c]/82 px-5 py-3 text-sm font-semibold text-[#faf2e4] active:bg-[#c8613f]"
        >
          <ChevronDown className="w-4 h-4" />
          Duck
        </button>
      )}

      {/* Collapsible Unified Bottom Control Dock (Zero Side-Panel Occlusion, No backdrop-filter over WebGL) */}
      <div
        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-4 z-30 flex flex-col items-center transition-transform duration-200 max-w-[94vw] ${
          dockOpen ? 'translate-y-0' : 'translate-y-[calc(100%-30px)]'
        }`}
      >
        <button
          type="button"
          data-utility="true"
          onClick={() => setDockOpen((prev) => !prev)}
          className="pointer-events-auto inline-flex items-center gap-1 rounded-t-xl border border-b-0 border-[#e3c496]/22 bg-[#1a100b]/86 px-3.5 py-1 text-[11px] font-medium tracking-wide text-[#faf2e4]/75 hover:text-[#faf2e4] transition-colors cursor-pointer whitespace-nowrap"
          aria-expanded={dockOpen}
          title="Toggle controls dock (H)"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#e3c496]/22 bg-[#1a100b]/86 px-3 py-2 shadow-[0_14px_38px_rgba(8,4,2,0.62)]">
          {/* Camera Presets */}
          <div className="flex items-center gap-1 rounded-lg bg-[#120a07]/70 p-0.5" role="group" aria-label="Camera angle">
            {CAMERA_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-utility="true"
                onClick={() => engineRef.current?.setCameraPreset(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  hud.cameraPreset === opt.id
                    ? 'bg-[#c8613f] text-[#faf2e4]'
                    : 'text-[#faf2e4]/68 hover:text-[#faf2e4]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="hidden sm:inline-block h-5 w-px bg-[#e3c496]/18" aria-hidden="true" />

          {/* Lighting Mood Presets */}
          <div className="flex items-center gap-1 rounded-lg bg-[#120a07]/70 p-0.5" role="group" aria-label="Lighting mood">
            {LIGHTING_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-utility="true"
                onClick={() => engineRef.current?.setLightingPreset(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  hud.lightingPreset === opt.id
                    ? 'bg-[#d4a654] text-[#1a100b]'
                    : 'text-[#faf2e4]/68 hover:text-[#faf2e4]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="h-5 w-px bg-[#e3c496]/18" aria-hidden="true" />

          {/* Sound & Pause Actions */}
          <div className="flex items-center gap-1">
            {hud.mode === 'PLAYING' && (
              <button
                type="button"
                data-utility="true"
                onClick={() => engineRef.current?.togglePause()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#faf2e4]/80 hover:bg-[#2a1a12] hover:text-[#faf2e4] transition-colors cursor-pointer"
                aria-label="Pause game"
                title="Pause (P)"
              >
                <Pause className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              data-utility="true"
              onClick={() => engineRef.current?.toggleMute()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#faf2e4]/80 hover:bg-[#2a1a12] hover:text-[#faf2e4] transition-colors cursor-pointer"
              aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
              aria-pressed={hud.muted}
              title="Toggle sound (M)"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-[#faf2e4]/50" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
