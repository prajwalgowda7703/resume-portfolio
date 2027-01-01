// Small sounds made in the browser. Nothing plays until the visitor turns sound on.
let audio = null
let on = false
const SCALE = [0, 3, 5, 7, 10]

function note(frequency, length, volume, delay = 0) {
  if (!on) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume()
  const start = audio.currentTime + delay
  const tone = audio.createOscillator()
  const level = audio.createGain()
  tone.frequency.setValueAtTime(frequency, start)
  level.gain.setValueAtTime(0, start)
  level.gain.linearRampToValueAtTime(volume, start + 0.008)
  level.gain.exponentialRampToValueAtTime(0.0001, start + length)
  tone.connect(level).connect(audio.destination)
  tone.start(start)
  tone.stop(start + length + 0.02)
}

export const isOn = () => on
export function setSound(value) {
  on = value
  press()
}
export const press = () => note(620, 0.09, 0.04)
// Each sheet of glass rings at its own pitch.
export function arrive(sheet) {
  const root = 293.66 * 2 ** (SCALE[sheet % SCALE.length] / 12)
  note(root, 1.4, 0.05)
  note(root * 1.5, 1.1, 0.022, 0.09)
}
