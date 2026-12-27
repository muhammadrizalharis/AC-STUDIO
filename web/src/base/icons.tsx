/** Ikon garis 24×24. Selalu ditemani teks atau aria-label, jadi disembunyikan dari pembaca layar. */
const PATHS = {
  brush: 'M4 20c3 1 6-1 6-4l9-10-2-2L7 13c-3 0-4 3-3 7ZM10 16l-3-3',
  queue: 'M4 6h10M4 12h10M4 18h6M18 9v9M15 15l3 3 3-3',
  grid: 'M4 4h7v7H4ZM13 4h7v7h-7ZM4 13h7v7H4ZM13 13h7v7h-7Z',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM14.5 9c-1-1-4-1-4 .8 0 2 4 1.2 4 3.4 0 1.8-3 2-4.5.8M12 7v10',
  shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6ZM9 12l2 2 4-4',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9.5 9.5c0-3 5-3 5 0 0 2-2.5 2-2.5 4M12 17v.01',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21c1-5 4-6 8-6s7 1 8 6',
  more: 'M4 11.5h1v1H4ZM11.5 11.5h1v1h-1ZM19 11.5h1v1h-1Z',
  plus: 'M12 5v14M5 12h14',
  star: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8Z',
  dice: 'M4 4h16v16H4ZM8 8h1v1H8ZM15 8h1v1h-1ZM8 15h1v1H8ZM15 15h1v1h-1Z',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  copy: 'M9 9h11v11H9ZM5 15H4V4h11v1',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10Z',
  exit: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
}

export type IconName = keyof typeof PATHS

export function Icon({ name, className = 'size-4' }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={`shrink-0 stroke-current stroke-[1.8] ${className}`} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  )
}
