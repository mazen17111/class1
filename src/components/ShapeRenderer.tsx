import React, { useId } from 'react';
import { Check } from 'lucide-react';
import { GameShapeType } from '../types';

interface ShapeRendererProps {
  shape: GameShapeType;
  color: string;
  label?: string;
  subLabel?: string;
  imageUrl?: string;
  showImage?: boolean;
  isSolved?: boolean;
  sizeClassName?: string;
  onClick?: () => void;
  disabled?: boolean;
}

function getShapeGeometry(shape: GameShapeType) {
  switch (shape) {
    case 'circle':
      return <circle cx="100" cy="100" r="88" />;
    case 'square':
      return <rect x="18" y="18" width="164" height="164" rx="14" />;
    case 'rounded':
      return <rect x="14" y="24" width="172" height="152" rx="42" />;
    case 'triangle':
      return <polygon points="100,14 188,176 12,176" strokeLinejoin="round" />;
    case 'star':
      return (
        <polygon
          points="100,10 124,68 188,72 138,114 155,178 100,142 45,178 62,114 12,72 76,68"
          strokeLinejoin="round"
        />
      );
    case 'hexagon':
      return (
        <polygon
          points="100,12 178,56 178,144 100,188 22,144 22,56"
          strokeLinejoin="round"
        />
      );
    case 'diamond':
      return (
        <polygon
          points="100,12 188,100 100,188 12,100"
          strokeLinejoin="round"
        />
      );
    case 'heart':
      return (
        <path d="M100 176 C96 172 22 124 22 70 C22 40 45 20 72 20 C88 20 96 30 100 38 C104 30 112 20 128 20 C155 20 178 40 178 70 C178 124 104 172 100 176 Z" />
      );
  }
}

export const ShapeRenderer: React.FC<ShapeRendererProps> = ({
  shape,
  color,
  label,
  subLabel,
  imageUrl,
  showImage = false,
  isSolved = false,
  sizeClassName = 'w-full h-full',
  onClick,
  disabled = false,
}) => {
  const rawId = useId();
  const clipId = `shape-clip-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const content = (
    <div
      className={`relative select-none flex items-center justify-center ${sizeClassName}`}
    >
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full drop-shadow-md overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>{getShapeGeometry(shape)}</clipPath>
        </defs>

        <g
          fill={color}
          stroke={isSolved ? '#10B981' : '#FFFFFF'}
          strokeWidth={isSolved ? 8 : 6}
        >
          {getShapeGeometry(shape)}
        </g>

        {showImage && imageUrl && (
          <g clipPath={`url(#${clipId})`}>
            <image
              href={imageUrl}
              x="22"
              y="22"
              width="156"
              height="156"
              preserveAspectRatio="xMidYMid slice"
              opacity="0.92"
            />
            <rect x="0" y="132" width="200" height="68" fill="rgba(15,23,42,0.58)" />
          </g>
        )}
      </svg>

      {/* Center overlay label */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center px-4 text-center pointer-events-none ${
          shape === 'triangle' ? 'pt-7' : shape === 'heart' ? 'pb-2' : ''
        }`}
      >
        {label && (
          <span
            className={`font-black leading-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] break-words max-w-[80%] ${
              showImage && imageUrl
                ? 'mt-16 text-xs sm:text-sm'
                : label.length > 10
                  ? 'text-sm sm:text-base'
                  : label.length > 4
                    ? 'text-base sm:text-xl'
                    : 'text-2xl sm:text-3xl'
            }`}
          >
            {label}
          </span>
        )}
        {subLabel && (
          <span className="mt-1 text-[11px] font-bold text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] line-clamp-1 max-w-[78%]">
            {subLabel}
          </span>
        )}
      </div>

      {/* Solved check indicator */}
      {isSolved && (
        <span className="absolute -top-1 -left-1 w-8 h-8 rounded-full bg-emerald-500 text-white border-2 border-white shadow-md flex items-center justify-center pointer-events-none">
          <Check className="w-5 h-5 stroke-[3]" />
        </span>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="w-full h-full flex items-center justify-center transition-transform duration-150 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 rounded-2xl cursor-pointer disabled:opacity-60"
      >
        {content}
      </button>
    );
  }

  return content;
};
