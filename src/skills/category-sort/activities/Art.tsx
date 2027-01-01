import { useId } from 'react';
import { Picture } from '../../kit/early/Picture';

export function Art({ id }: { id: string }) {
  const key = useId().replace(/:/g, '');
  if (!['broccoli', 'onion', 'eggplant'].includes(id))
    return (
      <Picture
        name={id}
        className={id === 'carrot-middle' ? 'cs-carrot' : ''}
      />
    );
  const color =
    id === 'onion'
      ? ['#fff4c3', '#faad47', '#a94820']
      : id === 'eggplant'
        ? ['#ecafff', '#9353c8', '#44235f']
        : ['#adf390', '#45be5c', '#0b784a'];
  return (
    <svg viewBox="0 0 100 100" aria-hidden>
      <defs>
        <radialGradient id={key} cx=".32" cy=".23" r=".82">
          {color.map((c, i) => (
            <stop key={c} offset={i / 2} stopColor={c} />
          ))}
        </radialGradient>
      </defs>
      <ellipse cx="48" cy="91" rx="32" ry="4" fill="#653360" opacity=".12" />
      <g fill={'url(#' + key + ')'}>
        {id === 'broccoli' ? (
          <>
            <path
              fill="#83c646"
              d="M38 91L40 63 14 42 22 35 46 50 44 30H56L54 51 83 34 87 46 61 64 65 90Q52 96 38 91Z"
            />
            {[
              [25, 36],
              [50, 23],
              [75, 36],
              [43, 42],
              [64, 42],
              [25, 49],
              [79, 47],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r={16} />
            ))}
          </>
        ) : id === 'eggplant' ? (
          <>
            <path d="M80 23C94 59 60 96 31 92C4 89 1 53 33 48Q50 44 58 24Z" />
            <path
              fill="#599e36"
              d="M75 20L85 6Q79 3 75 5L67 18Q52 15 44 28L58 26 61 39 71 29 84 40Q91 28 75 20Z"
            />
            <path
              d="M18 70Q20 58 33 56"
              stroke="white"
              opacity=".52"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
          </>
        ) : (
          <>
            <path d="M41 8Q48 19 60 6Q53 24 71 34C110 59 82 94 50 92C14 94 -5 55 29 34Q48 22 41 8Z" />
            <path
              d="M48 22Q1 68 45 91M51 23Q95 68 56 91M50 23Q34 60 50 91"
              fill="none"
              stroke="#c46520"
              strokeWidth="2.8"
              opacity=".57"
            />
          </>
        )}
      </g>
    </svg>
  );
}
