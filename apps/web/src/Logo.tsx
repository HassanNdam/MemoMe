/** Logo de MemoMe (page cornée), repris du prototype. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <path d="M6 3h14l8 8v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#F2C230" />
      <path d="M20 3v6a2 2 0 0 0 2 2h6" fill="#D9A514" />
      <path d="M9 16h12M9 21h8" stroke="#1B1A17" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
