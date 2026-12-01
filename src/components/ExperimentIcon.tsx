import type { ReactNode } from 'react';
import type { SimulationKind } from '../types';
import { cn } from '../lib/utils';

function PendulumIcon() {
  return (
    <>
      <path d="M10 7h28" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M14 7v34" stroke="var(--teal-deep)" strokeWidth="2.7" strokeLinecap="round" />
      <path d="M8 41h32" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M14 9l14 20" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="30" cy="33" r="6" fill="var(--orange)" stroke="var(--ink)" strokeWidth="2.4" />
      <circle cx="28.4" cy="31.3" r="1.6" fill="var(--paper-3)" opacity=".75" />
      <path d="M14 15a18 18 0 0 1 9 6" stroke="var(--line)" strokeWidth="1.8" strokeDasharray="2.5 3" strokeLinecap="round" />
    </>
  );
}

function HelicopterIcon() {
  return (
    <>
      <path d="M5 9h38" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M24 9v7" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 16L9 22l4 7 11-5z" fill="var(--teal-tint)" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M24 16l15 6-4 7-11-5z" fill="var(--paper-2)" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M18 20h12l4 10-4 8H18l-4-8z" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M21 29h6" stroke="var(--orange)" strokeWidth="3" strokeLinecap="round" />
      <rect x="30" y="29" width="4.5" height="11" rx="2.2" fill="var(--blue)" stroke="var(--ink)" strokeWidth="1.7" transform="rotate(8 32 34)" />
      <path d="M17 40h14" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

function FrictionCarIcon() {
  return (
    <>
      <path d="M5 35L25 12" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M5 35h17" stroke="var(--teal-deep)" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 31h15l3 5H21z" fill="var(--orange)" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="24" cy="38" r="3" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="2" />
      <circle cx="37" cy="38" r="3" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="2" />
      <path d="M27 24h7M27 28h5" stroke="var(--blue)" strokeWidth="2" strokeLinecap="round" />
      <path d="M41 27h4M41 32h4" stroke="var(--ink)" strokeWidth="1.7" strokeLinecap="round" opacity=".5" />
    </>
  );
}

function SolubilityIcon() {
  return (
    <>
      <path d="M13 9h22l-2 27a4 4 0 0 1-4 4h-10a4 4 0 0 1-4-4z" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M14 24h20l-1 12a4 4 0 0 1-4 4h-10a4 4 0 0 1-4-4z" fill="var(--teal-tint)" stroke="var(--teal)" strokeWidth="1.6" />
      <rect x="20" y="27" width="4" height="4" rx="1" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="1.3" />
      <rect x="27" y="30" width="4" height="4" rx="1" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="1.3" />
      <path d="M18 6h12" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M35 13c2 2 2 5 0 7M8 16c-2 2-2 5 0 7" stroke="var(--orange)" strokeWidth="1.7" strokeLinecap="round" opacity=".7" />
    </>
  );
}

function PlantIcon() {
  return (
    <>
      <circle cx="36" cy="12" r="5" fill="var(--sun)" stroke="var(--ink)" strokeWidth="1.8" />
      <path d="M36 3v2M36 19v2M27 12h2M43 12h2" stroke="var(--orange)" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 22v16" stroke="var(--success)" strokeWidth="2.7" strokeLinecap="round" />
      <path d="M24 28c-7 0-10-4-10-8 6 0 10 3 10 8z" fill="var(--teal-tint)" stroke="var(--teal-deep)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M24 22c6 0 9-3 9-7-6 0-9 3-9 7z" fill="var(--teal-tint)" stroke="var(--teal-deep)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M14 39h20l-3 4H17z" fill="var(--orange)" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M11 39h26" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function BulbIcon() {
  return (
    <>
      <circle cx="24" cy="18" r="8.5" fill="var(--sun-tint)" stroke="var(--ink)" strokeWidth="2.5" />
      <path d="M20 26h8v3h-8z" fill="var(--blue)" stroke="var(--ink)" strokeWidth="1.8" />
      <path d="M21 31h6M22 34h4" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M24 2v3M11 6l2 2M37 6l-2 2M5 18h3M40 18h3" stroke="var(--orange)" strokeWidth="2" strokeLinecap="round" />
      <path d="M18 41h12" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
      <path d="M20 38h8" stroke="var(--teal-deep)" strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function BridgeIcon() {
  return (
    <>
      <rect x="5" y="30" width="8" height="10" rx="1.5" fill="var(--orange)" stroke="var(--ink)" strokeWidth="2" />
      <rect x="35" y="30" width="8" height="10" rx="1.5" fill="var(--orange)" stroke="var(--ink)" strokeWidth="2" />
      <path d="M9 30c3-9 27-9 30 0" stroke="var(--teal-deep)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M13 27h22" stroke="var(--paper-3)" strokeWidth="5" />
      <path d="M13 27h22" stroke="var(--teal)" strokeWidth="2" strokeDasharray="3 3" />
      <rect x="18" y="17" width="12" height="6" rx="1.5" fill="var(--paper-3)" stroke="var(--ink)" strokeWidth="1.8" />
      <path d="M21 17v-3h6v3" stroke="var(--ink)" strokeWidth="1.6" />
      <path d="M24 9v5M21 12l3 2 3-2" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" />
    </>
  );
}

const ICONS: Record<SimulationKind, () => ReactNode> = {
  paper_helicopter: HelicopterIcon,
  pendulum: PendulumIcon,
  friction_car: FrictionCarIcon,
  solubility: SolubilityIcon,
  plant_growth: PlantIcon,
  bulb_brightness: BulbIcon,
  paper_bridge: BridgeIcon,
};

export function ExperimentIcon({
  kind,
  size = 28,
  className,
}: {
  kind: SimulationKind;
  size?: number;
  className?: string;
}) {
  const IconComponent = ICONS[kind] ?? HelicopterIcon;
  return (
    <svg
      className={cn('experiment-icon', className)}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <IconComponent />
    </svg>
  );
}
