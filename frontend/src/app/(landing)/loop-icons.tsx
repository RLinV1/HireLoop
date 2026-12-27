import type { ReactNode } from "react";

type IconProps = { className?: string };

const SQUIRCLE = "M24 0C40 0 48 8 48 24S40 48 24 48 0 40 0 24 8 0 24 0Z";

function Tile({ fill, className, children }: IconProps & { fill: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <path d={SQUIRCLE} fill={fill} />
      <g fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </g>
    </svg>
  );
}

export function MatchIcon({ className }: IconProps) {
  return (
    <Tile fill="#0f8a5b" className={className}>
      <path d="M35.6 20A12.5 12.5 0 1 1 29 12.6" />
      <path d="M19 24l4.5 4.5L35 16" />
    </Tile>
  );
}

export function TailorIcon({ className }: IconProps) {
  return (
    <Tile fill="#4b3df5" className={className}>
      <path d="M13 15H35M13 24H20M13 33H18" />
      <path d="M24 34.5L25.2 29.5L33 21.7L36.8 25.5L29 33.3Z" fill="#fff" strokeWidth="2.5" />
    </Tile>
  );
}

export function FillIcon({ className }: IconProps) {
  return (
    <Tile fill="#c2620a" className={className}>
      <rect x="10.5" y="15" width="27" height="18" rx="5" />
      <path d="M17.5 21V27" />
      <path d="M24 24H30" />
    </Tile>
  );
}

export function AnswerIcon({ className }: IconProps) {
  return (
    <Tile fill="#1f6fd1" className={className}>
      <path d="M12 14H36V31H24L17 37V31H12Z" />
      <path d="M19 22.5H29" />
    </Tile>
  );
}

export function TrackIcon({ className }: IconProps) {
  return (
    <Tile fill="#c2359a" className={className}>
      <path d="M14 14V21M24 14V28M34 14V35" strokeWidth="6" />
    </Tile>
  );
}
