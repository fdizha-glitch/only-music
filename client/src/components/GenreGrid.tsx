import React from 'react';

export interface GenreItem {
  id: string;
  label: string;
  query: string;
  stroke: string;
  icon: React.ReactNode;
}

const iconProps = (stroke: string) => ({
  width: 56,
  height: 56,
  viewBox: '0 0 64 64',
  fill: 'none',
  stroke,
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export const GENRES: GenreItem[] = [
  {
    id: 'zim-trending',
    label: 'Zim Trending',
    query: 'zimbabwe trending music zimdancehall hits audio',
    stroke: '#d8cc9e',
    icon: (
      <svg {...iconProps('#d8cc9e')}>
        <path d="M32 13c4 6 10 10 10 18a10 10 0 1 1-20 0c0-4 2-7 4-9 0 3 2 5 4 5-1-5 1-10 2-14z" />
        <path d="M32 45v-8" />
        <path d="M27 39l5-4 5 4" />
        <path d="M16 20v-5l4-1v5" />
        <path d="M46 22v-5l4-1v5" />
      </svg>
    ),
  },
  {
    id: 'sa-house-3step',
    label: 'South Africa House & 3 Step',
    query: 'south africa house 3 step amapiano mix audio',
    stroke: '#a5c2b5',
    icon: (
      <svg {...iconProps('#a5c2b5')}>
        <rect x="12" y="18" width="40" height="28" rx="4" />
        <path d="M20 38V28M26 38V23M32 38V29M38 38V21M44 38V27" />
        <path d="M18 42h28" />
        <circle cx="20" cy="23" r="1.5" fill="#a5c2b5" stroke="none" />
        <circle cx="44" cy="23" r="1.5" fill="#a5c2b5" stroke="none" />
      </svg>
    ),
  },
  {
    id: 'country',
    label: 'Country',
    query: 'country music mix audio',
    stroke: '#d8cc9e',
    icon: (
      <svg {...iconProps('#d8cc9e')}>
        <circle cx="23" cy="41" r="10" />
        <circle cx="23" cy="41" r="3" />
        <path d="M30 34l14-14" />
        <path d="M41 16l7 7-3 3-7-7z" />
        <path d="M18 45l3 3" />
        <path d="M42 40v-7l5-1v7" />
        <circle cx="40" cy="40" r="1.5" />
        <circle cx="45" cy="39" r="1.5" />
        <path d="M22 22v-6l4-1v6" />
      </svg>
    ),
  },
  {
    id: 'pop',
    label: 'Top 40 & Pop Music',
    query: 'top 40 pop hits audio',
    stroke: '#a5c2b5',
    icon: (
      <svg {...iconProps('#a5c2b5')}>
        <circle cx="25" cy="23" r="8" />
        <path d="M19 29l12-12" />
        <path d="M29 29l12 12c2 2-1 5-3 3L26 32" />
        <path d="M41 44c3 3-1 8-6 6-4-2-7 1-8 4" />
      </svg>
    ),
  },
  {
    id: 'indie',
    label: 'Indie Music',
    query: 'indie music playlist audio',
    stroke: '#d6b692',
    icon: (
      <svg {...iconProps('#d6b692')}>
        <rect x="13" y="16" width="38" height="32" rx="3" />
        <path d="M13 33h38" />
        <rect x="18" y="21" width="10" height="7" rx="1" />
        <path d="M33 20v9M39 20v9M45 20v9" />
        <circle cx="33" cy="24" r="1.5" fill="#d6b692" />
        <circle cx="39" cy="26" r="1.5" fill="#d6b692" />
        <circle cx="45" cy="22" r="1.5" fill="#d6b692" />
        <path d="M20 33v15M27 33v15M34 33v15M41 33v15" />
        <rect x="18" y="33" width="4" height="8" fill="#d6b692" />
        <rect x="32" y="33" width="4" height="8" fill="#d6b692" />
        <rect x="39" y="33" width="4" height="8" fill="#d6b692" />
      </svg>
    ),
  },
  {
    id: 'classical',
    label: 'Classical',
    query: 'classical music piano orchestra audio',
    stroke: '#a5c2b5',
    icon: (
      <svg {...iconProps('#a5c2b5')}>
        <path d="M14 44V26c0-6 5-10 11-10 5 0 9 3 11 7 3 6 9 6 12 10 2 3 2 7 2 11H14z" />
        <path d="M14 38h36" />
        <path d="M19 38v6M24 38v6M29 38v6M34 38v6M39 38v6M44 38v6" />
      </svg>
    ),
  },
  {
    id: 'soul',
    label: 'Soul',
    query: 'soul r&b classic music audio',
    stroke: '#b5a2be',
    icon: (
      <svg {...iconProps('#b5a2be')}>
        <rect x="12" y="25" width="40" height="24" rx="2" />
        <path d="M21 25v-6h22v6" />
        <circle cx="22" cy="38" r="6" />
        <circle cx="22" cy="38" r="2" />
        <circle cx="42" cy="38" r="6" />
        <circle cx="42" cy="38" r="2" />
        <rect x="29" y="33" width="6" height="4" rx="0.5" />
        <path d="M29 41h6" />
        <path d="M41 16v-5l5-1v5" />
        <path d="M35 19v-4l3-1v4" />
      </svg>
    ),
  },
  {
    id: '80s',
    label: "80's",
    query: '80s greatest hits music audio',
    stroke: '#b5a2be',
    icon: (
      <svg {...iconProps('#b5a2be')}>
        <circle cx="24" cy="24" r="7" />
        <path d="M19 29l10-10" />
        <path d="M27 30l12 12c2 2-1 5-3 3L24 33" />
        <path d="M41 14l1.5 3.5 3.5.5-2.5 2.5.5 3.5-3-2-3 2 .5-3.5-2.5-2.5 3.5-.5z" />
        <path d="M48 28l1 2 2 .3-1.5 1.5.4 2-1.9-1-1.9 1 .4-2L45 30.3l2-.3z" />
      </svg>
    ),
  },
  {
    id: 'adult-hits',
    label: 'Adult Hits',
    query: 'adult hits timeless music audio',
    stroke: '#d8cc9e',
    icon: (
      <svg {...iconProps('#d8cc9e')}>
        <rect x="13" y="21" width="24" height="24" rx="1" />
        <path d="M25 27l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#d8cc9e" stroke="none" />
        <path d="M37 22a11 11 0 1 1 0 22" fill="#d8cc9e" stroke="none" opacity="0.88" />
        <circle cx="37" cy="33" r="3" fill="#2d2e47" stroke="none" />
        <path d="M18 21l2-5 24 6-2 6" />
      </svg>
    ),
  },
  {
    id: 'classic-hits',
    label: 'Classic Hits',
    query: 'classic rock hits music audio',
    stroke: '#9cb7cd',
    icon: (
      <svg {...iconProps('#9cb7cd')}>
        <rect x="12" y="20" width="40" height="26" rx="2" />
        <rect x="17" y="25" width="30" height="10" rx="1" />
        <circle cx="24" cy="30" r="2.5" />
        <circle cx="40" cy="30" r="2.5" />
        <path d="M27 30h10" />
        <path d="M18 46l3-6h22l3 6" />
      </svg>
    ),
  },
  {
    id: 'easy-listening',
    label: 'Easy Listening',
    query: 'easy listening relaxing chill music audio',
    stroke: '#9cb7cd',
    icon: (
      <svg {...iconProps('#9cb7cd')}>
        <path d="M20 46c0-10-1-16-4-21" />
        <path d="M16 25c-4-3-8-2-10 1M16 25c-1-5 3-8 7-7M16 25c4-2 8 0 9 4" />
        <path d="M44 46c0-10 1-16 4-21" />
        <path d="M48 25c4-3 8-2 10 1M48 25c1-5-3-8-7-7M48 25c-4-2-8 0-9 4" />
        <path d="M20 34c7 8 17 8 24 0" />
        <path d="M20 34c7 4 17 4 24 0" />
      </svg>
    ),
  },
  {
    id: 'world',
    label: 'World Music',
    query: 'world music global rhythms audio',
    stroke: '#9cb7cd',
    icon: (
      <svg {...iconProps('#9cb7cd')}>
        <circle cx="32" cy="32" r="14" />
        <ellipse cx="32" cy="32" rx="6" ry="14" />
        <path d="M18 32h28" />
        <path d="M21 24c3 2 7 3 11 3s8-1 11-3" />
        <path d="M21 40c3-2 7-3 11-3s8 1 11 3" />
        <path d="M16 17v-5l4-1v5" />
        <path d="M46 46v-5l4-1v5" />
      </svg>
    ),
  },
  {
    id: 'electronic',
    label: 'Dance & Electronic',
    query: 'dance electronic dj mix music audio',
    stroke: '#9cb7cd',
    icon: (
      <svg {...iconProps('#9cb7cd')}>
        <rect x="12" y="18" width="40" height="28" rx="2" />
        <circle cx="28" cy="32" r="10" />
        <circle cx="28" cy="32" r="6" />
        <circle cx="28" cy="32" r="2" />
        <path d="M44 22v14l-5 5" />
        <circle cx="44" cy="22" r="2" />
        <path d="M44 41h4M46 39v4" />
      </svg>
    ),
  },
];

interface Props {
  onSelectGenre: (genre: GenreItem) => void;
}

export function GenreGrid({ onSelectGenre }: Props) {
  return (
    <section className="genres-section">
      <h2 className="section-heading">Top Music Genres</h2>
      <div className="genres-grid">
        {GENRES.map(genre => (
          <button
            key={genre.id}
            className="genre-item"
            onClick={() => onSelectGenre(genre)}
            title={`Browse ${genre.label}`}
          >
            <div className="genre-circle">
              {genre.icon}
            </div>
            <span className="genre-label">{genre.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
