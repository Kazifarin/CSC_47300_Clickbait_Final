const paths = {
  map: "m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15",
  calendar: "M8 3v4m8-4v4M4 9h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  watch: "m9 5 11 7-11 7z",
  practice: "m14 6 4 4M4 20l4-1 12-12-3-3L5 16z",
  test: "M9 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 14l3 3 5-6",
  upload: "M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18",
  integral: "M16 4c-2-2-4-1-4 2l-2 12c0 3-2 4-4 2",
} as const;

export function StudyIcon({ name, className }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={paths[name]} />
    </svg>
  );
}
