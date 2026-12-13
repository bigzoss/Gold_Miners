import type { Cue } from './game.ts'
import { progress } from './save.ts'
let ctx: AudioContext | undefined
export function enable() {
  if (!progress.sound || !window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
}
export function quiet() {
  if (ctx?.state === 'running') void ctx.suspend()
}
function tone(hz: number, duration: number, delay = 0, end = hz) {
  if (!ctx || !progress.sound) return
  const now = ctx.currentTime + delay
  const osc = ctx.createOscillator(),
    gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(hz, now)
  osc.frequency.exponentialRampToValueAtTime(end, now + duration)
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(0.12, now + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.01)
}
export function sound(cue: Cue | 'start', index = 0) {
  switch (cue) {
    case 'pierce':
      tone(330, 0.36, 0, 1320)
      tone(660, 0.38, 0.08, 1760)
      break
    case 'double':
      tone(880, 0.28)
      tone(1320, 0.32, 0.11)
      break
    case 'tide':
      ;[392, 523, 659, 784].forEach((note, i) => tone(note, 0.5, i * 0.1))
      break
    case 'start':
      tone(659, 0.25)
      tone(988, 0.38, 0.09)
      break
    case 'cast':
      tone(370, 0.18, 0, 87)
      break
    case 'slide':
      tone(220, 0.32, 0, 520)
      break
    case 'undo':
      tone(660, 0.2, 0, 330)
      break
    case 'R':
      tone(132, 0.38, 0, 48)
      break
    case 'empty':
      tone(250, 0.18, 0, 140)
      break
    case 'S':
      tone(1175, 0.4)
      break
    case 'M':
      tone(784, 0.5)
      tone(1175, 0.45, 0.08)
      break
    case 'L':
      tone(392, 0.6)
      tone(784, 0.48, 0.1)
      tone(1568, 0.55, 0.16)
      break
    case 'win':
      ;[523, 659, 784, 880, 988, 1046].slice(0, index + 1).forEach((f, i) => tone(f, 0.85, 0.22 + 0.155 * i))
      break
    case 'fail':
      tone(329, 0.35, 0, 294)
      tone(247, 0.46, 0.19)
      break
  }
}
