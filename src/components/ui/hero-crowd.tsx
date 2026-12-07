import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Pause, Play } from 'lucide-react';

const portraits = Object.values(import.meta.glob<string>('@/src/assets/images/hero-civic-portraits/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
}));

const layers = [
  { depth: 'back', spacing: 0.46, maxPeople: 30, speed: 19 },
  { depth: 'middle', spacing: 0.51, maxPeople: 24, speed: 30 },
  { depth: 'front', spacing: 0.53, maxPeople: 18, speed: 44 },
];
const speedMultipliers = [0.72, 1.15, 0.86, 1.24, 0.96, 1.07, 0.79];
const edgePortraits = [
  { side: 'left', image: portraits[3] },
  { side: 'right', image: portraits[7] },
];

export function HeroCrowd({ pauseLabel, resumeLabel }: { pauseLabel: string; resumeLabel: string }) {
  const scene = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const element = scene.current;
    if (!element) return;

    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    const intersection = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    resize.observe(element);
    intersection.observe(element);

    return () => {
      resize.disconnect();
      intersection.disconnect();
    };
  }, []);

  const { width, height } = size;
  const speedScale = Math.min(1, 0.55 + width / 2200);
  const toggleLabel = paused ? resumeLabel : pauseLabel;
  const ToggleIcon = paused ? Play : Pause;

  return (
    <div ref={scene} className="civic-hero-scene relative shrink-0 overflow-clip" data-paused={paused || !inView}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {height > 0 && layers.map((layer, layerIndex) => {
          const count = Math.min(layer.maxPeople, Math.ceil(width / (height * layer.spacing)) + 1);

          return (
            <div key={layer.depth} className="civic-hero-crowd-layer" data-depth={layer.depth}>
              {layer.depth === 'front' && edgePortraits.map(({ side, image }) => (
                <img key={side} className="civic-hero-edge-portrait" data-side={side} src={image} alt="" draggable={false} decoding="async" />
              ))}
              {Array.from({ length: count }, (_, index) => {
                const phase = (index + 0.5) / count;
                const movesLeft = (index + layerIndex) % 2 === 1;
                const speed = layer.speed * speedScale * speedMultipliers[(index + layerIndex * 2) % speedMultipliers.length];
                const duration = (width + height * 0.7) / speed;
                const style = {
                  '--person-position': `${phase * 100}%`,
                  '--person-height': `${82 + ((index * 7 + layerIndex * 11) % 19)}%`,
                  '--person-rise': `${((index * 3 + layerIndex) % 7) - 3}%`,
                  '--person-duration': `${duration}s`,
                  '--person-delay': `${-(movesLeft ? 1 - phase : phase) * duration}s`,
                } as CSSProperties;

                return (
                  <div
                    key={index}
                    className="civic-hero-portrait"
                    data-direction={movesLeft ? 'left' : 'right'}
                    style={style}
                  >
                    <img
                      src={portraits[(index * 5 + layerIndex * 4) % portraits.length]}
                      alt=""
                      draggable={false}
                      decoding="async"
                    />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        aria-label={toggleLabel}
        title={toggleLabel}
        onClick={() => setPaused(value => !value)}
        className="absolute right-3 bottom-3 z-10 inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-sm hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 motion-reduce:hidden dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <ToggleIcon aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
