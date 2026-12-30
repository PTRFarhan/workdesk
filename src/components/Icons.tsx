interface IconProps {
  size?: number;
}

export function IconToday({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 6V10L12.75 11.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}

export function IconProjects({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2.75" y="3.25" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11.25" y="3.25" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="2.75" y="11.25" width="6" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11.25" y="11.25" width="6" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconNotes({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4.25 3.25H15.75V16.75H4.25V3.25Z" stroke="currentColor" strokeWidth="1.5" />
      <path d="M7 7.25H13M7 10.25H13M7 13.25H10.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconPortfolio({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2.75" y="4.25" width="14.5" height="11.5" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2.75 8H17.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6.25 11.75H10.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconData({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <ellipse cx="10" cy="5.25" rx="6.25" ry="2.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.75 5.25V14.75C3.75 16 6.55 17 10 17C13.45 17 16.25 16 16.25 14.75V5.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.75 10C3.75 11.25 6.55 12.25 10 12.25C13.45 12.25 16.25 11.25 16.25 10" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconMenu({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3 5.5H17M3 10H17M3 14.5H17" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconCollapse({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="2.75" y="3.25" width="14.5" height="13.5" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M7.5 3.25V16.75" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconSun({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="3.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M10 2.5V4.5M10 15.5V17.5M2.5 10H4.5M15.5 10H17.5M4.7 4.7L6.1 6.1M13.9 13.9L15.3 15.3M15.3 4.7L13.9 6.1M6.1 13.9L4.7 15.3"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function IconMoon({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M15.5 12.2A6 6 0 0 1 7.8 4.5a6.25 6.25 0 1 0 7.7 7.7Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function IconClose({ size = 18 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
