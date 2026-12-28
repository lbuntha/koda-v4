// A stable sky and rolling hills for each profile, even after a name or outfit change.
const meadows = [
  "from-sky-200 via-sky-50 to-emerald-100 text-emerald-400",
  "from-violet-200 via-fuchsia-50 to-indigo-100 text-indigo-400",
  "from-amber-200 via-orange-50 to-rose-100 text-rose-400",
  "from-teal-200 via-cyan-50 to-sky-100 text-sky-400",
  "from-pink-200 via-rose-50 to-purple-100 text-purple-400",
  "from-lime-200 via-yellow-50 to-green-100 text-green-500",
];

export function ProfileMeadow({ seed }: { seed: string }) {
  let key = 0;
  for (const c of seed) key = (Math.imul(key, 31) + c.charCodeAt(0)) >>> 0;
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br dark:brightness-[.32] ${meadows[key % meadows.length]}`}>
      <svg className="absolute inset-x-0 bottom-0 h-2/3 w-full" viewBox="0 0 600 120" preserveAspectRatio="none">
        <path fill="currentColor" opacity=".18" d="M0 70Q110 10 300 65T600 35V120H0Z" />
        <path fill="currentColor" opacity=".23" d="M0 90Q140 125 350 70T600 86V120H0Z" />
      </svg>
    </div>
  );
}
