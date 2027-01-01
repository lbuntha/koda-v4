import { useState, useEffect } from 'react';
import { Rotate3D, RotateCcw } from 'lucide-react';
import { Picture } from '../kit/early/Picture';
import { t, type Question } from './round';

type Point = [number, number, number];
const mint = ['#96e8cc', '#42baa4', '#19897f'],
  sky = ['#8eddfb', '#4aabdc', '#2873aa'],
  clay = ['#f4bd9e', '#cb805d', '#935138'],
  violet = ['#c9bcff', '#9381ec', '#6958bf'],
  ice = ['#fff', '#ddeafb', '#abbdd7'],
  ink = ['#627898', '#3e5378', '#213857'],
  rose = ['#ffb8ba', '#f37486', '#c84266'];
// Orthographic projection keeps the same distance scale along both tracks.
// Project fresh vertices for every camera angle so changing view never changes a reading.
function Bench({ q, angle, run, height }: { q: Question; angle: number; run: number; height: number }) {
  const [progress, setProgress] = useState(1);
  useEffect(() => {
    if (
      !run ||
      !q.trial ||
      !q.topic.match(/^s0[12]/) ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const f = Math.min(1, (now - start) / 1050);
      setProgress(f);
      if (f < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [q, run]);
  const u = Number(q.topic.slice(1, 3)),
    c = Math.cos(angle),
    s = Math.sin(angle);
  const project = ([x, y, z]: Point) => [180 + x * c - z * s, 86 - y * 0.94 + (z * c + x * s) * 0.34];
  const at = (x: number, y: number, z: number) => 'translate(' + project([x, y, z]).join(' ') + ')';
  const poly = (pts: Point[], fill: string) => (
    <polygon
      points={pts.map((v) => project(v).join(',')).join(' ')}
      fill={fill}
      stroke={fill}
      strokeLinejoin="round"
      strokeWidth=".8"
    />
  );
  function box(x: number, y: number, z: number, w: number, h: number, d: number, colors = ice, rise = 0) {
    const l = x - w / 2,
      r = x + w / 2,
      a = z - d / 2,
      b = z + d / 2,
      p = s >= 0 ? r : l,
      v = s >= 0 ? 0 : rise;
    return (
      <g>
        {poly(
          [
            [p, y, a],
            [p, y, b],
            [p, y + h + v, b],
            [p, y + h + v, a],
          ],
          colors[2],
        )}
        {poly(
          [
            [l, y, b],
            [r, y, b],
            [r, y + h, b],
            [l, y + h + rise, b],
          ],
          colors[1],
        )}
        {poly(
          [
            [l, y + h + rise, a],
            [r, y + h, a],
            [r, y + h, b],
            [l, y + h + rise, b],
          ],
          colors[0],
        )}
      </g>
    );
  }
  const test = q.trial,
    values = test?.samples.map((v) => (run ? v[run - 1] : 0)) ?? [0, 0];
  const lanes = [-34, 34];
  const strip = u <= 2 && (!!test || q.topic === 's01-02' || q.topic === 's01-practice');
  const art = (pic: string, x: number, y: number, z: number, size: number) => (
    <g transform={at(x, y, z)}>
      <foreignObject x={-size / 2} y={-size} width={size} height={size}>
        <Picture name={pic} className="size-full object-contain" />
      </foreignObject>
    </g>
  );
  const cart = (x: number, y: number, z: number, j: number) => (
    <g transform={at(x, y, z)}>{boxAtOrigin(j)}</g>
  );
  function boxAtOrigin(j: number) {
    return (
      <g transform="translate(-180 -86)">
        {box(0, 3, 0, 30, 8, 14, j ? mint : violet)}
        {box(-3, 11, 0, 15, 7, 12, ice)}
        {[-9, 9].map((x) => (
          <g key={x} transform={at(x, 4, 8)}>
            <circle r="4.8" fill="#263957" />
            <circle r="2" fill="#eaf4ff" />
          </g>
        ))}
      </g>
    );
  }
  const lanesShown = !!test || q.topic === 's01-02' || q.topic === 's01-practice';
  return (
    <svg className="lab3-model" viewBox="0 0 360 138" aria-hidden="true">
      <ellipse cx="181" cy="105" rx="143" ry="21" fill="#243f71" opacity=".11" />
      {box(0, -9, 0, 285, 9, 130, ice)}
      {strip ? (
        lanes.slice(0, lanesShown ? 2 : 1).map((z, j) => {
          const ramp = !!test?.height || q.topic.startsWith('s01');
          const rise = (j ? height : (test?.height ?? height)) * 2;
          const colour = j ? mint : violet;
          const travel = values[j] * 2.5;
          const f = run ? progress : 0;
          const rolling = ramp ? Math.max(0, (f - 0.3) / 0.7) : f;
          const x = ramp && f < 0.3 ? -112 + 40 * (f / 0.3) ** 2 : -72 + travel * (1 - (1 - rolling) ** 2);
          return (
            <g key={j}>
              {box(0, 0, z, 270, 3, 47, colour)}
              {ramp && box(-105, 3, z, 60, 2, 35, ice, rise)}
              {Array.from({ length: 9 }, (_, k) => (
                <g key={k}>{box(-72 + k * 25, 3, z + 18, 1, 1, 7, ink)}</g>
              ))}
              <g
                transform={
                  'rotate(' +
                  (ramp && x < -75 ? (Math.atan(rise / 60) * 180) / Math.PI : 0) +
                  ' ' +
                  project([x, 4, z]).join(' ') +
                  ')'
                }
              >
                {cart(x, ramp && x < -75 ? 4 + (rise * (-75 - x)) / 60 : 3, z, j)}
              </g>
              {lanesShown && (
                <text transform={at(-151, 0, z)} fill="#1f3861" fontWeight="bold" fontSize="13">
                  {j ? 'B' : 'A'}
                </text>
              )}
            </g>
          );
        })
      ) : u === 9 && q.topic === 's09-03' ? (
        <>
          {[clay, mint, violet].map((palette, j) => (
            <g key={j}>
              {box(0, j * 21, 0, 150, 21, 72, palette)}
              <text transform={at(0, 21 * j + 6, 38)} fontWeight="bold" fill="#142c48">
                {q.rows[2 - j][0]}
              </text>
            </g>
          ))}
        </>
      ) : u === 12 ? (
        <>
          {[-90, 90].map((x) => (
            <g key={x}>{box(x, 0, 0, 32, 32, 60, sky)}</g>
          ))}
          {Array.from({ length: 10 }, (_, j) => (
            <g key={j}>{box(20 * j - 90, 32, 0, 19, 5, 50, violet)}</g>
          ))}
          {test && run > 0 && (
            <>
              {box(0, 37, 0, 26, 17, 24, mint)}
              {box(0, 54, 0, 21, 13, 21, rose)}
            </>
          )}
        </>
      ) : u === 10 && test ? (
        <>
          {[-68, 68].map((x, j) => (
            <g key={j}>
              {box(
                x,
                0,
                0,
                80,
                5,
                72,
                j ? mint : clay,
                q.topic === 's10-02' ? 80 * Math.tan((parseFloat(test.labels[j]) * Math.PI) / 180) : 32,
              )}
              {box(x + 49, 0, 0, 18, 8, 72, sky)}
            </g>
          ))}
        </>
      ) : u === 7 && q.topic === 's07-01' ? (
        <>
          {q.rows.map(([letter, v], j) => (
            <g key={letter}>
              {box((j - 1) * 76, 0, 0, 48, 9, 48, clay)}
              {art(q.pic, (j - 1) * 76, 10, 0, Number(v) * 2.4)}
              <text transform={at((j - 1) * 76, 0, 38)} fill="#143b5f">
                {letter}
              </text>
            </g>
          ))}
        </>
      ) : u === 8 && test ? (
        <>
          {[-65, 65].map((x, j) => (
            <g key={x}>
              {box(x, 0, 0, 105, 9, 82, sky)}
              {art('fish', x, 10, 0, 40)}
              <text transform={at(x, 0, 48)} fill="#163852">
                {'AB'[j]}
              </text>
            </g>
          ))}
        </>
      ) : u === 3 && test ? (
        <>
          {[-70, 70].map((x, j) => (
            <g key={j}>
              {box(x, 0, 0, 86, 6, 64, j ? mint : violet)}
              {art('magnet', x, 12, 0, 49)}
              {box(x, 6, 9, 36, 5, 16, ink)}
            </g>
          ))}
        </>
      ) : test && [4, 11].includes(u) ? (
        <>
          {[-66, 66].map((x, j) => (
            <g key={j}>
              {box(x, 0, 0, 78, 7, 65, j ? mint : violet)}
              {art(u === 4 ? 'cup-glass' : 'rain', x, 9, 0, 59)}
            </g>
          ))}
        </>
      ) : q.topic === 's05-02' && test ? (
        <>
          {lanes.map((z, j) => {
            const near = parseInt(test.labels[j]) < parseInt(test.labels[1 - j]);
            return (
              <g key={j}>
                {box(112, 0, z, 6, 40, 52, ice)}
                {art('lamp-on', -116, 0, z, 36)}
                {box(-116 + 228 * (near ? 0.1 : 0.2), 0, z, 4, 24, 9, violet)}
                <text transform={at(-148, 0, z)} fill="#143b5f">
                  {'AB'[j]}
                </text>
              </g>
            );
          })}
        </>
      ) : (
        <>
          {box(0, 0, 0, 120, 7, 76, mint)}
          {art(q.pic, 0, 8, 0, 71)}
        </>
      )}
    </svg>
  );
}
export function Model({
  q,
  run = 0,
  height = 0,
  print = false,
}: {
  q: Question;
  run?: number;
  height?: number;
  print?: boolean;
}) {
  const [view, setView] = useState(0);
  return (
    <div className="lab3-scene">
      <Bench q={q} run={run} height={height} angle={[0.18, -0.34, 0.42, 0][view]} />
      {!print && (
        <div className="lab3-camera">
          <button type="button" aria-label={t('view')} onClick={() => setView((v) => (v + 1) % 4)}>
            <Rotate3D size={21} />
          </button>
          {view !== 0 && (
            <button type="button" aria-label={t('reset')} onClick={() => setView(0)}>
              <RotateCcw size={18} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
