import {
  Volume,
  ArrowRight,
  ArrowLeft,
  ArrowDown,
  ChevronsRight,
  ChevronRight,
  ChevronDown,
  ChevronsDown,
  ChevronsLeftRight,
  ChevronsRightLeft,
  Minus,
  Eye,
  EyeOff,
  Hand,
  Ear,
  PawPrint,
  Feather,
  Box,
  GlassWater,
  Waves,
  Sun,
  Moon,
  Refrigerator,
  Snowflake,
  ThermometerSun,
  ThermometerSnowflake,
  Magnet,
  Sprout,
  Mountain,
  AudioLines,
  Droplet,
  Copy,
} from 'lucide-react';
import { Picture } from '../kit/early/Picture';
import { SvgAsset } from '../../assets/svg';
import { pictures } from './questions';

const signs: Record<string, typeof Eye> = {
  '@speaker': Volume,
  '@cold': ThermometerSnowflake,
  '@hot': ThermometerSun,
  '@living': Sprout,
  '@nonliving': Mountain,
  '@solid': Box,
  '@liquid': GlassWater,
  '@freezer': Refrigerator,
  '@frozen': Snowflake,
  '@puddle': Waves,
  '@strong': ChevronsRight,
  '@weak': ChevronRight,
  '@quick': ChevronsDown,
  '@slow': ChevronDown,
  '@apart': ChevronsLeftRight,
  '@together': ChevronsRightLeft,
  '@still': Minus,
  '@visible': Eye,
  '@blocked': EyeOff,
  '@shake': AudioLines,
  '@paw': PawPrint,
  '@wing': Feather,
  '@ear': Ear,
  '@eye': Eye,
  '@day': Sun,
  '@night': Moon,
  '@pages': Copy,
  '@straight': Minus,
};
const paths: Record<string, string> = {
  '@bend': 'M12 70 Q50 -5 88 70',
  '@across': 'M0 50H100',
  '@down': 'M50 0V100',
  '@corner': 'M0 50H29 Q50 50 50 71V100',
  '@fin': 'M10 77 Q42 73 43 15 Q81 30 85 75 Q54 57 10 77Z',
  '@webbed': 'M45 10V47L10 77Q30 70 49 93Q62 75 90 77L55 47V10Z',
  '@tongue': 'M12 34Q50 2 88 34Q78 60 50 58Q23 60 12 34ZM31 44Q49 32 69 44V68A19 19 0 0 1 31 68Z',
  '@nose': 'M51 13Q48 38 29 58Q15 74 35 75Q50 88 66 75Q87 73 70 57M29 72L36 71M64 71L71 72',
  '@burrow': 'M3 81V47Q52 -5 97 47V81H72V63A22 22 0 0 0 28 63V81Z',
  '@smooth': 'M3 63H97',
  '@bumpy': 'M3 63L17 48L31 63L45 48L59 63L73 48L87 63L97 53',
};
export function Art({ name }: { name: string }) {
  if (name === 'kit-hand' || name === 'kit-bell' || name === 'kit-sound')
    return (
      <span className="ks-img">
        <SvgAsset id={name} size="100%" untitled />
      </span>
    );
  if (!name.startsWith('@')) return <Picture name={name} className="ks-img" />;
  const Sign = signs[name];
  if (Sign) return <Sign className="ks-img ks-sign" strokeWidth={2.3} />;
  const path = paths[name];
  if (path)
    return (
      <svg viewBox="0 0 100 100" className="ks-img ks-sign">
        <path
          d={path}
          stroke="currentColor"
          strokeWidth={['@across', '@down', '@corner'].includes(name) ? 18 : 7}
          strokeLinejoin="round"
          fill={['@webbed', '@fin', '@tongue', '@burrow'].includes(name) ? '#ff9a97' : 'none'}
        />
      </svg>
    );
  if (/^@day\d/.test(name))
    return (
      <span className="ks-strip">
        <Sun />
        <span style={{ width: Number(name.slice(4)) * 10 + '%' }} />
        <Moon />
      </span>
    );
  if (name.startsWith('@poles'))
    return (
      <span className="ks-poles" style={name.endsWith('V') ? { transform: 'rotate(90deg) scale(.51)' } : undefined}>
        {name
          .replace(/V$/, '')
          .slice(6)
          .split('-')
          .map((end, i) => (
            <span key={i}>
              {[...end].map((color) => (
                <b key={color} data-pole={color}>
                  {color === 'R' ? '●' : '◆'}
                </b>
              ))}
            </span>
          ))}
      </span>
    );
  const out = name === '@push';
  if (out || name === '@pull')
    return (
      <span className="ks-symbol">
        <Hand />
        {out ? <ArrowRight /> : <ArrowLeft />}
        <i />
      </span>
    );
  if (name === '@attract')
    return (
      <span className="ks-symbol">
        <Magnet />
        <ArrowLeft />
        <i />
      </span>
    );
  if (name === '@float' || name === '@sink')
    return (
      <span className="ks-glass">
        <i style={{ top: name === '@float' ? '21%' : '71%' }} />
      </span>
    );
  if (name === '@on' || name === '@off')
    return (
      <span className="ks-tap">
        <svg viewBox="0 0 100 100" className="ks-img">
          <path
            d="M5 32H59Q80 32 80 53M36 33V13M21 12H51"
            fill="none"
            stroke="#53699d"
            strokeWidth="12"
            strokeLinejoin="round"
          />
          {name === '@on' && <path d="M80 54V97" stroke="#17afe3" strokeWidth="9" />}
        </svg>
      </span>
    );
  if (name === '@bead' || name === '@soak')
    return (
      <span className="ks-drop">
        {name === '@bead' ? <Droplet /> : <ArrowDown />}
        <b />
      </span>
    );
  if (name === '@near' || name === '@far')
    return (
      <span className="ks-symbol">
        <Art name="lamp" />
        {name === '@near' ? <ArrowRight /> : <ArrowLeft />}
        <i />
      </span>
    );
  return (
    <span className="ks-roof">
      <b style={{ left: name === '@left' ? '0%' : name === '@middle' ? '32%' : '64%' }} />
      <i />
    </span>
  );
}
export function Card({ value }: { value: string }) {
  return (
    <span className="ks-card">
      {pictures(value).map((p, i) => (
        <Art key={i} name={p} />
      ))}
    </span>
  );
}
