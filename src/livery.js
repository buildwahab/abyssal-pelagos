import * as T from 'three'
import { random } from './math.js'

// Cylinder-unwrapped service markings. Alpha is coverage against the hull paint.
export function serviceMarkings() {
  const sheet = document.createElement('canvas')
  sheet.width = 1536
  sheet.height = 1536
  const c = sheet.getContext('2d', { willReadFrequently: true }),
    rng = random(601)
  const bright = '#fff4d4',
    ink = '#121d22',
    silver = '#938776',
    red = '#bc3c19',
    grey = '#576264'
  const rect = (fill, x, y, w, h) => {
    c.fillStyle = fill
    c.fillRect(x, y, w, h)
  }
  const text = (t, x, y, size, color = ink, weight = 700) => {
    c.font = weight + ' ' + size + 'px Arial, sans-serif'
    c.fillStyle = color
    c.fillText(t, x, y)
  }
  function line(color, width, ...coords) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
    c.stroke()
  }
  function circle(color, x, y, r) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  function rivet(x, y, r = 10) {
    circle('#101416a9', x, y, r + 3)
    circle(grey, x, y, r)
    circle(bright, x, y - 3, r * 0.58)
    circle(ink, x, y - 1, r * 0.5)
  }
  function stripe(x, y, width, height, num) {
    c.save()
    c.beginPath()
    c.rect(x, y, width, height)
    c.clip()
    for (let i = -2; i <= num; i++) {
      const a = x + (width * i) / num
      line(ink, (width * 0.53) / num, a, y + height, a + height * 0.54, y)
    }
    c.restore()
  }
  // Thrusters
  rect(red, 0, 0, 136, 768)
  rect(ink, 113, 0, 12, 768)
  rect(bright, 142, 0, 32, 768)
  rect(ink, 181, 0, 6, 768)
  rect(ink, 1216, 0, 11, 768)
  rect(silver, 1233, 0, 3, 768)
  rect(ink, 254, 124, 824, 4)
  rect(ink, 254, 626, 824, 4)
  text('06', 228, 494, 386)
  text('PELAGOS', 684, 332, 104)
  text('MARINE RESEARCH', 693, 395, 51)
  rect(ink, 694, 442, 413, 47)
  text('THRUSTER    /    620 V', 714, 479, 37, bright)
  for (let i = 0; i < 8; i++) rect(ink, 1262, 211 + i * 44, 191, 18)
  for (const x of [212, 1146, 1497]) for (const y of [80, 587]) rivet(x, y, 12)
  stripe(276, 546, 337, 36, 11)
  for (let i = 0; i < 29; i++) rect(ink, 708 + i * 13, 539, rng(1, 10), 52)
  // Upper syntactic foam pack
  c.save()
  c.translate(0, 768)
  rect(ink, 0, 196, 1536, 28)
  rect(bright, 99, 10, 503, 186)
  rect(ink, 580, 9, 9, 188)
  text('MERO', 229, 147, 116)
  text('DIVE   /   06', 674, 131, 77)
  stripe(1220, 0, 295, 196, 7)
  for (let x of [40, 621, 1150, 1512]) rivet(x, 131, 10)
  c.restore()
  // Aft rescue panel and identification
  c.save()
  c.translate(0, 1024)
  rect('#212d31', 0, 418, 1536, 22)
  rect('#293539', 0, 79, 1536, 5)
  c.textAlign = 'center'
  text('PELAGOS', 768, 245, 111)
  c.textAlign = 'start'
  rect(red, 0, 343, 1536, 29)
  text('06', 13, 286, 150)
  text('06', 1326, 286, 150)
  for (let i = 0; i < 7; i++) rivet(47 + i * 240, 45, 8)
  c.restore()
  // Chipped edges expose the original coat
  for (let i = 0; i < 18500; i++) {
    rect(rng() < 0.5 ? '#2f393879' : '#ffdba268', rng(0, 1536), rng(0, 1536), rng(0.5, 3.4), rng(0.6, 5.3))
  }
  const tex = new T.CanvasTexture(sheet)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// A stencil and enamel nameplate shared by the two sides of the pressure shell.
export function stationMarkings() {
  const sheet = document.createElement('canvas')
  sheet.width = 1536
  sheet.height = 320
  const c = sheet.getContext('2d', { willReadFrequently: true }),
    rng = random(3018)
  const cream = '#e6dabc',
    ink = '#162327'
  c.fillStyle = ink
  c.fillRect(0, 0, 1536, 320)
  c.strokeStyle = cream
  c.lineWidth = 5
  c.strokeRect(15, 15, 1506, 290)
  c.fillStyle = cream
  c.font = 'bold 236px Arial, sans-serif'
  c.fillText('O R I E L', 67, 244, 879)
  c.font = 'bold 42px Arial, sans-serif'
  c.fillText('LAB', 1011, 99)
  c.font = 'bold 121px Arial, sans-serif'
  c.fillText('04', 1004, 234)
  c.fillStyle = '#e47526'
  c.fillRect(1201, 36, 297, 250)
  c.save()
  c.beginPath()
  c.rect(1201, 36, 297, 250)
  c.clip()
  c.strokeStyle = ink
  c.lineWidth = 46
  for (let i = -1; i < 4; i++) {
    const x = 1180 + i * 111
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x + 153, 320)
    c.stroke()
  }
  c.restore()
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 8400; i++) {
    const d = rng()
    c.fillStyle = 'rgba(0,0,0,' + rng(0.16, 0.92) + ')'
    c.fillRect(rng(0, 1536), rng(0, 320), d * d * 4.7 + 0.33, rng(0.8, 9.3))
  }
  const texture = new T.CanvasTexture(sheet)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}
