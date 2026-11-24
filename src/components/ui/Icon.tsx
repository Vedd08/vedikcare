import type { IconName } from '../../content/site'

/** Line icons from the approved design (24×24, 1.7 stroke). */
const paths: Record<IconName, string> = {
  scoop: 'M4 14h9a4 4 0 0 0 4-4V7H4v7zM17 9h3M3 3l18 18',
  bag: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM8.5 12l2.5 2.5L16 9.5',
  cal: 'M4 6h16v14H4zM8 3v5M16 3v5M4 10h16M9 15l2 2 4-4',
  clock: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l3 2M10 3h4M3 9h3M2 13h4',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
  muscle: 'M6 15c0-5 3-9 7-9 2 0 3 1 3 3s-2 2-3 2c3 0 6 2 6 6 0 3-3 5-7 5H9c-2 0-3-1-3-3z',
  leaf: 'M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l7-7',
  gut: 'M8 4c-3 0-4 3-4 5s2 3 4 3 4 1 4 3-2 3-4 3M16 4c3 0 4 3 4 5s-2 3-4 3-4 1-4 3 2 3 4 3',
}

export function Icon({ name, size = 26 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#4A2416"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
