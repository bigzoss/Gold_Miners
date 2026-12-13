const paths: Record<string, string> = {
  trophy: '<path d="M6 3h12v5q0 7-6 7T6 8zM6 5H2q0 7 6 7m10-7h4q0 7-6 7M12 15v5m-5 1h10"/>',
  infinite: '<path d="M12 12C8 5 2 5 2 12s6 7 10 0 10-7 10 0-6 7-10 0Z"/>',
  pierce: '<path d="M12 2v19m-5-5 5 5 5-5M7 5 2 10l3 6M17 5l5 5-3 6M9 9l3 3 3-3"/>',
  double: '<path stroke-width="2.6" d="m2 9 7 7M2 16l7-7m4-1c0-5 9-5 9 0 0 4-9 6-9 11h9"/>',
  play: '<path fill="currentColor" d="M6 4.4q0-2 2-1L21 11q1.5 1 0 2L8 20.6q-2 1-2-1Z"/>',
  map: '<path d="m2 5 6-2.5 8 3L22 3v16l-6 2.5-8-3L2 21z M8 2.5v16m8-13v16"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  help: '<path stroke-width="2.8" d="M7.5 8a4.6 4.6 0 1 1 7.1 3.7Q12 13 12 15m0 4.5v.1"/>',
  hook: '<circle cx="13" cy="4" r="2.6"/><path d="M13 7v4a5.5 5.5 0 1 1-5.5 5.5m0-3-2 4 4 .2"/>',
  pause: '<path stroke-width="4" d="M8 5v14M16 5v14"/>',
  undo: '<path d="M8 4 2 10l6 6M3 10h11a7 7 0 0 1 6 10"/>',
  lamp: '<path d="M10 4V3a2 2 0 0 1 4 0v1M5 7l3-3h8l3 3zM6 7l2 12h8l2-12M6 21h12"/><path fill="currentColor" d="M12 10q-4 6 0 6t0-6"/>',
  star: '<path fill="currentColor" d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
  retry: '<path d="M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6"/>',
  speed: '<path d="M3 18a10 10 0 1 1 18 0zM12 14l5-6"/>',
  home: '<path d="M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
}
export function icon(name: string) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    paths[name] +
    '</svg>'
  )
}
