import React from 'react';

export interface BabyToyIconProps {
  className?: string;
  tone?: 'pastel' | 'light';
}

function getColors(tone: 'pastel' | 'light' = 'pastel') {
  if (tone === 'light') {
    return {
      stroke: '#ffffff',
      fillSoft: 'rgba(255, 255, 255, 0.22)',
      fillAccent: '#f5dfa9',
      gold: '#f9e3ad',
    };
  }
  return {
    stroke: '#4e8ec0',
    fillSoft: '#dceefb',
    fillAccent: '#fbf5ea',
    gold: '#d8a35d',
  };
}

/** Cubo de juguete infantil con estrellita */
export const ToyBlockIcon: React.FC<BabyToyIconProps> = ({
  className = 'w-5 h-5',
  tone = 'pastel',
}) => {
  const c = getColors(tone);
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect
        x="3.5"
        y="3.5"
        width="17"
        height="17"
        rx="4"
        fill={c.fillSoft}
        stroke={c.stroke}
        strokeWidth="1.7"
      />
      <rect
        x="6.5"
        y="6.5"
        width="11"
        height="11"
        rx="2"
        fill={c.fillAccent}
        stroke={c.stroke}
        strokeWidth="1.2"
        strokeOpacity="0.6"
      />
      <path
        d="M12 8.4l1.05 2.15 2.35.34-1.7 1.66.4 2.34L12 13.78l-2.1 1.11.4-2.34-1.7-1.66 2.35-.34L12 8.4z"
        fill={c.gold}
      />
    </svg>
  );
};

/** Sonajero tierno de bebé */
export const ToyRattleIcon: React.FC<BabyToyIconProps> = ({
  className = 'w-5 h-5',
  tone = 'pastel',
}) => {
  const c = getColors(tone);
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle
        cx="15.5"
        cy="8.5"
        r="4.7"
        fill={c.fillSoft}
        stroke={c.stroke}
        strokeWidth="1.7"
      />
      <path
        d="M12.2 6.8c1.6 1.5 3.4 3.3 4.9 4.9"
        stroke={c.gold}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="16.4" cy="7.6" r="1" fill={c.gold} />
      <path
        d="M12.1 11.9l-4.7 4.7"
        stroke={c.stroke}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle
        cx="6.2"
        cy="17.8"
        r="2.6"
        fill={c.fillAccent}
        stroke={c.stroke}
        strokeWidth="1.6"
      />
    </svg>
  );
};

/** Chupo / chupón de acuarela infantil */
export const ToyPacifierIcon: React.FC<BabyToyIconProps> = ({
  className = 'w-5 h-5',
  tone = 'pastel',
}) => {
  const c = getColors(tone);
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M9.6 8.2C9.6 5.6 10.8 4 12 4s2.4 1.6 2.4 4.2"
        fill={c.fillAccent}
        stroke={c.stroke}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M6.2 11.4c0-1.9 2.6-3.2 5.8-3.2s5.8 1.3 5.8 3.2c0 2-2.6 3.3-5.8 3.3s-5.8-1.3-5.8-3.3z"
        fill={c.fillSoft}
        stroke={c.stroke}
        strokeWidth="1.7"
      />
      <circle cx="12" cy="11.5" r="1.4" fill={c.gold} />
      <circle
        cx="12"
        cy="17.3"
        r="3.1"
        stroke={c.stroke}
        strokeWidth="1.7"
      />
    </svg>
  );
};

/** Tetero / biberón con detallito dorado */
export const ToyBottleIcon: React.FC<BabyToyIconProps> = ({
  className = 'w-5 h-5',
  tone = 'pastel',
}) => {
  const c = getColors(tone);
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M10.4 5.5c0-1.5.7-2.6 1.6-2.6s1.6 1.1 1.6 2.6"
        fill={c.fillAccent}
        stroke={c.stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect
        x="8.2"
        y="5.8"
        width="7.6"
        height="2.6"
        rx="1.2"
        fill={c.gold}
        stroke={c.stroke}
        strokeWidth="1.3"
      />
      <rect
        x="7.6"
        y="8.4"
        width="8.8"
        height="12.1"
        rx="3"
        fill={c.fillSoft}
        stroke={c.stroke}
        strokeWidth="1.7"
      />
      <path
        d="M10.3 12.2h2.4M10.3 15h1.8M10.3 17.8h2.4"
        stroke={c.stroke}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
};

/** Pirámide de aros apilables */
export const ToyStackingRingsIcon: React.FC<BabyToyIconProps> = ({
  className = 'w-5 h-5',
  tone = 'pastel',
}) => {
  const c = getColors(tone);
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle
        cx="12"
        cy="5.4"
        r="2"
        fill={c.gold}
        stroke={c.stroke}
        strokeWidth="1.4"
      />
      <rect
        x="7.6"
        y="8"
        width="8.8"
        height="3.2"
        rx="1.6"
        fill={c.fillAccent}
        stroke={c.stroke}
        strokeWidth="1.5"
      />
      <rect
        x="5.8"
        y="12"
        width="12.4"
        height="3.4"
        rx="1.7"
        fill={c.fillSoft}
        stroke={c.stroke}
        strokeWidth="1.5"
      />
      <rect
        x="4.2"
        y="16.2"
        width="15.6"
        height="3.8"
        rx="1.9"
        fill={c.fillSoft}
        stroke={c.stroke}
        strokeWidth="1.6"
      />
    </svg>
  );
};

/** Caballito mecedor clásico de madera */
export const ToyRockingHorseIcon: React.FC<BabyToyIconProps> = ({
  className = 'w-5 h-5',
  tone = 'pastel',
}) => {
  const c = getColors(tone);
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M5 17.8c2.4 2.1 11.6 2.1 14 0"
        stroke={c.gold}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M8.5 14.5l-1 3.3M15.3 14.5l1.1 3.3"
        stroke={c.stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M7.2 12.2c0-1.8 1.5-2.8 3.6-2.8h2.6l2-3.4 2.7 1.2-.8 2.4-1.5.7v4.1H7.7c-.4-.7-.5-1.5-.5-2.2z"
        fill={c.fillSoft}
        stroke={c.stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="16.5" cy="7.5" r="0.7" fill={c.stroke} />
    </svg>
  );
};

/** Luna y estrella de cuna */
export const ToyMoonStarIcon: React.FC<BabyToyIconProps> = ({
  className = 'w-5 h-5',
  tone = 'pastel',
}) => {
  const c = getColors(tone);
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M14.8 4.4a6.9 6.9 0 1 0 4.8 11.7 5.6 5.6 0 0 1-4.8-11.7z"
        fill={c.fillSoft}
        stroke={c.stroke}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M17.2 5.2l.7 1.5 1.6.2-1.1 1.1.3 1.6-1.5-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2.7-1.5z"
        fill={c.gold}
      />
    </svg>
  );
};
