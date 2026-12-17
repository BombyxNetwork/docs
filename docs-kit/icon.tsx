const paths: Record<string, string> = {
  overview: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  bolt: 'M13.5 2 4 14h7l-.5 8L20 10h-7z',
  download: 'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
  cube: 'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  database: 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  flask: 'M9 3h6m-5 0v7l-6 9q-1 2 1 2h14q2 0 1-2l-6-9V3M7.5 14h9',
  rocket: 'M9 15 6 12C9 6 14 3 21 3c0 7-3 12-9 15zm-2-5H4l-2 4 5-1m7 4v3l-4 2 1-5M4 17l-2 5 5-2m6-11a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  braces: 'M9 3H7q-2 0-2 2v4q0 3-3 3 3 0 3 3v4q0 2 2 2h2M15 3h2q2 0 2 2v4q0 3 3 3-3 0-3 3v4q0 2-2 2h-2',
  nodes: 'M9 3h6v6H9zM2 15h6v6H2zm14 0h6v6h-6zm-4-6v3m-7 3v-3h14v3',
  globe: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0h20M12 2c-5 5-5 15 0 20 5-5 5-15 0-20Z',
  wallet: 'M20 9V7H5a2 2 0 0 1 0-4h12v4M3 5v14q0 2 2 2h15v-5m1-5h-5a2.5 2.5 0 0 0 0 5h5z',
  chip: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
  files: 'M8 3h9l4 4v10H8zM4 7v14h13M15 3v5h6',
  tool: 'M21 6a6 6 0 0 1-7 8l-7 7a3 3 0 0 1-4-4l7-7a6 6 0 0 1 8-7l-4 4 3 3Z',
  search: 'M3 10.5a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0ZM16 16l5 5',
  sun: 'M7.5 12a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  terminal: 'm4 6 6 6-6 6m9 0h7',
  close: 'M5 5l14 14M5 19 19 5',
  menu: 'M3 6h18M3 12h18M3 18h18',
  chevron: 'm9 6 6 6-6 6',
  copy: 'M9 9h12v12H9zM15 6V3H3v12h3',
  wrap: 'M3 6h18M3 11h14a3.5 3.5 0 1 1 0 7h-5m3-3-3 3 3 3M3 18h4',
  check: 'm4 12 5 5L20 6',
  stack: 'm12 2 10 5.5-10 5.4L2 7.5zM2 12l10 5.5L22 12M2 16.5 12 22l10-5.5',
  api: 'M16 2h5v5h-5zM3 2h5v5H3zm13 15h5v5h-5zM3 17h5v5H3zM5.5 7v3l13 4v3M18.5 7v3l-13 4v3',
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  if (name === 'ts') return <span className="ts-icon" aria-hidden="true">TS</span>;
  if (name === 'python') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {[0,180].map(angle => <path key={angle} transform={`rotate(`+angle+` 12 12)`} fillRule="evenodd" d="M12 1Q6.5 1 6.5 4v2H12v1H4Q1 7 1 12t3 5h1.5v-2A4 4 0 0 1 10 11h4q3.5 0 3.5-3V4Q17.5 1 12 1M9 3a1 1 0 1 1 0 2 1 1 0 1 1 0-2"/>)}
  </svg>;
  if (name === 'github') return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .8a11.5 11.5 0 0 0-3.64 22.41c.57.11.78-.25.78-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.34-1.27-1.69-1.27-1.69-1.05-.72.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.34.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.27-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.3-.51-1.47.11-3.06 0 0 .97-.31 3.16 1.18a10.9 10.9 0 0 1 5.75 0c2.2-1.49 3.16-1.18 3.16-1.18.62 1.59.23 2.76.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.43-2.7 5.39-5.26 5.68.42.36.78 1.05.78 2.13v3.18c0 .3.21.66.79.55A11.5 11.5 0 0 0 12 .8"/></svg>;
  return <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
