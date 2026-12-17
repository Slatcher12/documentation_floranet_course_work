import { useMemo } from 'react';

export interface ArtStem {
  color: string;
  quantity: number;
  kind?: 'flower' | 'greenery';
  name?: string;
}

/** Детермінований генератор псевдовипадкових чисел (однаковий букет — однаковий малюнок). */
function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const isGreen = (s: ArtStem) => s.kind === 'greenery' || /евкаліпт|рускус|папороть/i.test(s.name ?? '');

/**
 * SVG-ілюстрація букета, згенерована зі складу (кольори та кількість стебел).
 * Завдяки цьому кожен букет — каталожний чи зібраний у конструкторі — має унікальне превʼю
 * без завантаження фотографій.
 */
export function BouquetArt({ stems, seed, wrap = '#e9d8c4', size = 220 }: { stems: ArtStem[]; seed: string; wrap?: string; size?: number }) {
  const shapes = useMemo(() => {
    const rand = rng(seed + stems.map((s) => s.color + s.quantity).join());
    const flowers: { x: number; y: number; r: number; color: string; petals: number; rot: number }[] = [];
    const leaves: { x: number; y: number; rot: number; color: string; w: number }[] = [];

    const greens = stems.filter(isGreen);
    const blooms = stems.filter((s) => !isGreen(s));
    const totalBlooms = Math.max(1, blooms.reduce((s, b) => s + b.quantity, 0));
    const maxDraw = 26;
    const scale = Math.min(1, maxDraw / totalBlooms);

    for (const g of greens) {
      const n = Math.min(10, Math.max(3, Math.round(g.quantity * 1.5)));
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (1.05 + rand() * 0.9);
        const d = 55 + rand() * 30;
        leaves.push({ x: 110 + Math.cos(a) * d, y: 105 + Math.sin(a) * d * 0.8, rot: (a * 180) / Math.PI + 90, color: g.color, w: 9 + rand() * 6 });
      }
    }
    if (!greens.length)
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (1.1 + (i / 5) * 0.8);
        leaves.push({ x: 110 + Math.cos(a) * 68, y: 105 + Math.sin(a) * 52, rot: (a * 180) / Math.PI + 90, color: '#5a9e6f', w: 10 });
      }

    const palette: string[] = [];
    for (const b of blooms) for (let i = 0; i < Math.max(1, Math.round(b.quantity * scale)); i++) palette.push(b.color);
    const n = palette.length;
    const r = Math.max(11, Math.min(24, 120 / Math.sqrt(n + 2)));
    // Розкладаємо квіти по "куполу" за спіраллю Ферма.
    palette
      .sort(() => rand() - 0.5)
      .forEach((color, i) => {
        const t = (i + 0.5) / n;
        const ang = i * 2.399963;
        const dist = Math.sqrt(t) * 62;
        flowers.push({
          x: 110 + Math.cos(ang) * dist,
          y: 92 + Math.sin(ang) * dist * 0.72,
          r: r * (0.85 + rand() * 0.3),
          color,
          petals: 5 + Math.floor(rand() * 3),
          rot: rand() * 360,
        });
      });
    flowers.sort((a, b) => a.y - b.y);
    return { flowers, leaves };
  }, [stems, seed]);

  return (
    <svg viewBox="0 0 220 220" width={size} height={size} className="bouquet-art" aria-hidden>
      <defs>
        <radialGradient id={`c-${seed}`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#fff" stopOpacity=".65" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* стебла */}
      {[-14, -6, 2, 10].map((dx, i) => (
        <line key={i} x1={110 + dx * 0.4} y1={150} x2={110 + dx} y2={205} stroke="#4f7942" strokeWidth={3} />
      ))}
      {shapes.leaves.map((l, i) => (
        <ellipse key={i} cx={l.x} cy={l.y} rx={l.w} ry={l.w * 2.4} fill={l.color} transform={`rotate(${l.rot} ${l.x} ${l.y})`} opacity={0.9} stroke="#2f5d3a" strokeWidth={0.6} />
      ))}
      {/* упаковка-конус */}
      <path d="M48 120 L110 200 L172 120 Q110 150 48 120 Z" fill={wrap} stroke="#00000022" />
      <path d="M48 120 L80 160 L110 132 Z" fill="#ffffff55" />
      {shapes.flowers.map((f, i) => (
        <g key={i} transform={`translate(${f.x} ${f.y}) rotate(${f.rot})`}>
          {Array.from({ length: f.petals }).map((_, p) => {
            const a = (p / f.petals) * Math.PI * 2;
            return (
              <ellipse
                key={p}
                cx={Math.cos(a) * f.r * 0.55}
                cy={Math.sin(a) * f.r * 0.55}
                rx={f.r * 0.55}
                ry={f.r * 0.42}
                transform={`rotate(${(a * 180) / Math.PI} ${Math.cos(a) * f.r * 0.55} ${Math.sin(a) * f.r * 0.55})`}
                fill={f.color}
                stroke="#00000026"
                strokeWidth={0.7}
              />
            );
          })}
          <circle r={f.r * 0.38} fill={f.color} stroke="#00000033" strokeWidth={0.8} />
          <circle r={f.r * 0.38} fill={`url(#c-${seed})`} />
        </g>
      ))}
      {/* бант */}
      <path d="M100 168 q-16 -10 -18 4 q2 10 18 -4 Z M120 168 q16 -10 18 4 q-2 10 -18 -4 Z" fill="#c9184a" opacity={0.85} />
      <circle cx={110} cy={168} r={4.5} fill="#a4133c" />
    </svg>
  );
}
