export const MAX_PIECES = 6

type P = [number, number]
type PartDef = { poly: P[]; color: string; raw?: boolean }
type ShapeDef = { role: string; parts: PartDef[]; face: { part: number; x: number; y: number; s: number } }

// ---------- geometry helpers (unit space, y down) ----------
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
]
const circ = (cx: number, cy: number, r: number, n = 20): P[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as P
  })
const rot = (poly: P[], a: number, tx = 0, ty = 0): P[] =>
  poly.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a) + tx, x * Math.sin(a) + y * Math.cos(a) + ty])
const dome = (cx: number, cy: number, rx: number, ry: number): P[] => {
  const pts: P[] = []
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry])
  }
  return pts
}
const arc = (r0: number, r1: number, a0: number, a1: number): P[] => {
  const outer: P[] = []
  const inner: P[] = []
  for (let i = 0; i <= 12; i++) {
    const a = a0 + ((a1 - a0) * i) / 12
    outer.push([Math.cos(a) * r1, Math.sin(a) * r1])
    inner.push([Math.cos(a) * r0, Math.sin(a) * r0])
  }
  return [...outer, ...inner.reverse()]
}
const mirrorX = (poly: P[]): P[] => poly.map(([x, y]) => [-x, y] as P).reverse()

function chaikin(poly: P[], it: number): P[] {
  let pts = poly
  for (let k = 0; k < it; k++) {
    const out: P[] = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % pts.length]
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25])
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75])
    }
    pts = out
  }
  return pts
}

function resample(poly: P[]): P[] {
  const n = poly.length
  const lens: number[] = []
  let total = 0
  for (let i = 0; i < n; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % n]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    lens.push(l)
    total += l
  }
  const count = Math.max(12, Math.min(44, Math.round(total * 11)))
  const out: P[] = []
  let seg = 0
  let acc = 0
  for (let i = 0; i < count; i++) {
    const target = (i / count) * total
    while (acc + lens[seg] < target && seg < n - 1) {
      acc += lens[seg]
      seg++
    }
    const t = lens[seg] > 0 ? (target - acc) / lens[seg] : 0
    const a = poly[seg]
    const b = poly[(seg + 1) % n]
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
  return out
}

const buttons: PartDef[] = []
for (const y of [-0.1, 0.28, 0.66]) {
  for (const x of [-0.32, 0, 0.32]) buttons.push({ poly: circ(x, y, 0.11, 10), color: '#8be048', raw: true })
}

const SHAPES: ShapeDef[] = [
  {
    role: 'Writer',
    parts: [
      { poly: rot([[-0.26, -0.55], [0.26, -0.55], [0.26, 0.4], [0, 0.95], [-0.26, 0.4]], 0.5), color: '#f5a623' },
      { poly: rot(rect(-0.26, -0.88, 0.26, -0.56), 0.5), color: '#ff8fab' },
    ],
    face: { part: 0, x: -0.02, y: -0.12, s: 0.2 },
  },
  {
    role: 'Designer',
    parts: [
      { poly: [[0, 0.95], [-0.62, 0.12], [-0.5, -0.4], [0.5, -0.4], [0.62, 0.12]], color: '#a855c7' },
      { poly: rect(-0.42, -0.8, 0.42, -0.46), color: '#c58bea' },
      { poly: circ(0, 0.25, 0.1, 10), color: '#ecd0ff', raw: true },
    ],
    face: { part: 0, x: 0, y: -0.08, s: 0.24 },
  },
  {
    role: 'Researcher',
    parts: [
      { poly: rot(rect(-0.13, 0.55, 0.13, 1.25), -0.785, -0.15, -0.2), color: '#d9731a' },
      { poly: circ(-0.15, -0.2, 0.68, 30), color: '#f08a2c', raw: true },
    ],
    face: { part: 1, x: -0.15, y: -0.2, s: 0.3 },
  },
  {
    role: 'Coder',
    parts: [
      { poly: [[-0.45, -0.72], [-0.95, 0], [-0.45, 0.72], [-0.3, 0.55], [-0.68, 0], [-0.3, -0.55]], color: '#a8d44a' },
      { poly: mirrorX([[-0.45, -0.72], [-0.95, 0], [-0.45, 0.72], [-0.3, 0.55], [-0.68, 0], [-0.3, -0.55]]), color: '#a8d44a' },
      { poly: circ(0, 0, 0.4, 22), color: '#6fc21f', raw: true },
    ],
    face: { part: 2, x: 0, y: -0.02, s: 0.2 },
  },
  {
    role: 'Support',
    parts: [
      { poly: arc(0.68, 0.88, Math.PI, Math.PI * 2), color: '#7ab8e8' },
      { poly: rect(-1.0, -0.14, -0.72, 0.42), color: '#4a9be0' },
      { poly: rect(0.72, -0.14, 1.0, 0.42), color: '#4a9be0' },
      { poly: circ(0, 0.08, 0.52, 24), color: '#3b82d6', raw: true },
    ],
    face: { part: 3, x: 0, y: 0.06, s: 0.22 },
  },
  {
    role: 'Marketer',
    parts: [
      { poly: rot(rect(-0.18, 0.3, 0.1, 0.92), 0.25), color: '#f2788a' },
      { poly: [[-0.92, -0.14], [-0.92, 0.14], [0.3, 0.64], [0.62, 0.56], [0.62, -0.56], [0.3, -0.64]], color: '#e8455a' },
    ],
    face: { part: 1, x: 0.05, y: 0, s: 0.17 },
  },
  {
    role: 'Analyst',
    parts: [
      { poly: rect(-0.92, 0.0, -0.5, 0.85), color: '#3fc79a' },
      { poly: rect(-0.42, -0.4, 0.0, 0.85), color: '#2fb58a' },
      { poly: rect(0.08, -0.85, 0.5, 0.85), color: '#28a07a' },
    ],
    face: { part: 2, x: 0.29, y: -0.5, s: 0.14 },
  },
  {
    role: 'Sales',
    parts: [
      {
        poly: rot([[-0.55, -0.8], [0, -0.85], [0.05, -0.45], [-0.2, -0.35], [-0.2, 0.35], [0.05, 0.45], [0, 0.85], [-0.55, 0.8], [-0.8, 0.5], [-0.8, -0.5]], 0.6),
        color: '#8b5cd6',
      },
    ],
    face: { part: 0, x: -0.4, y: 0.25, s: 0.13 },
  },
  {
    role: 'HR',
    parts: [
      { poly: dome(-0.66, 0.85, 0.3, 0.42), color: '#f0a030' },
      { poly: dome(0.66, 0.85, 0.3, 0.42), color: '#f0a030' },
      { poly: circ(-0.62, 0.08, 0.2, 14), color: '#f5b042', raw: true },
      { poly: circ(0.62, 0.08, 0.2, 14), color: '#f5b042', raw: true },
      { poly: dome(0, 0.92, 0.52, 0.6), color: '#ee9a22' },
      { poly: circ(0, -0.34, 0.32, 20), color: '#f6b64c', raw: true },
    ],
    face: { part: 5, x: 0, y: -0.34, s: 0.19 },
  },
  {
    role: 'Accountant',
    parts: [
      { poly: rect(-0.62, -0.9, 0.62, 0.9), color: '#6fd62a' },
      { poly: rect(-0.48, -0.78, 0.48, -0.42), color: '#a6ea63' },
      ...buttons,
    ],
    face: { part: 1, x: 0, y: -0.6, s: 0.16 },
  },
]

const REST = SHAPES.map((s) => s.parts.map((p) => resample(p.raw ? p.poly : chaikin(p.poly, 2))))
const MAIN_REST = resample(circ(0, 0, 1, 56))
const MAIN_COLOR = '#ff3d7f'
const INK = '#16142b'

export const ROLES = SHAPES.map((s) => s.role)

// ---------- colour helpers ----------
function mix(hex: string, to: number, t: number) {
  const n = parseInt(hex.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * t))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

type Pt = { rx: number; ry: number; ox: number; oy: number; vx: number; vy: number }
type Part = { pts: Pt[]; color: string; rcx: number; rcy: number }

export type PieceInfo = { id: number; role: string; color: string }

class Body {
  vx = 0
  vy = 0
  scale = 0.15
  dying = false
  grabbed = false
  parts: Part[] = []
  tilt = 0
  constructor(
    public x: number,
    public y: number,
    public r: number,
    public shapeIndex: number, // -1 = the main jelly
    public id: number,
    public home: { x: number; y: number } | null,
  ) {
    const rest = shapeIndex < 0 ? [MAIN_REST] : REST[shapeIndex]
    rest.forEach((pts, pi) => {
      const color = shapeIndex < 0 ? MAIN_COLOR : SHAPES[shapeIndex].parts[pi].color
      let sx = 0
      let sy = 0
      const points = pts.map(([rx, ry]) => {
        sx += rx
        sy += ry
        return { rx, ry, ox: rx * r * 0.2, oy: ry * r * 0.2, vx: 0, vy: 0 }
      })
      this.parts.push({ pts: points, color, rcx: sx / pts.length, rcy: sy / pts.length })
    })
  }
  get role() {
    return this.shapeIndex < 0 ? null : SHAPES[this.shapeIndex].role
  }
}

type Neck = { ax: number; ay: number; body: Body; life: number; color: string }
type Bead = { x: number; y: number; vx: number; vy: number; r: number; life: number; color: string }

export class JellySim {
  private ctx: CanvasRenderingContext2D
  private w = 0
  private h = 0
  private dpr = 1
  private raf = 0
  private main!: Body
  private pieces: Body[] = []
  private necks: Neck[] = []
  private beads: Bead[] = []
  private nextId = 1
  private roleCursor = 0
  private pointer = { x: -999, y: -999, px: -999, py: -999, speed: 0, inside: false }
  private pull: { angle: number; sx: number; sy: number; dx: number; dy: number; soft: number } | null = null
  private drag: { body: Body; ox: number; oy: number } | null = null
  private time = 0
  private fontFamily = 'sans-serif'

  constructor(
    private canvas: HTMLCanvasElement,
    private onChange: (p: PieceInfo[]) => void,
    private onPullState: (pulling: boolean) => void,
  ) {
    this.ctx = canvas.getContext('2d')!
    this.fontFamily = getComputedStyle(canvas).fontFamily || 'sans-serif'
    this.resize()
    canvas.addEventListener('pointerdown', this.down)
    canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerleave', this.leave)
    window.addEventListener('pointerup', this.up)
    window.addEventListener('pointercancel', this.up)
    this.loop = this.loop.bind(this)
    this.raf = requestAnimationFrame(this.loop)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.canvas.removeEventListener('pointerdown', this.down)
    this.canvas.removeEventListener('pointermove', this.move)
    this.canvas.removeEventListener('pointerleave', this.leave)
    window.removeEventListener('pointerup', this.up)
    window.removeEventListener('pointercancel', this.up)
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect()
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.w = rect.width
    this.h = rect.height
    this.canvas.width = Math.round(this.w * this.dpr)
    this.canvas.height = Math.round(this.h * this.dpr)
    const r = Math.min(this.w * 0.22, this.h * 0.24, 160)
    const home = { x: this.w / 2, y: this.h / 2 }
    if (!this.main) {
      this.main = new Body(home.x, home.y, r, -1, 0, home)
    } else {
      const k = r / this.main.r
      this.main.r = r
      this.main.home = home
      this.pieces.forEach((p) => (p.r *= k))
    }
  }

  private emit() {
    this.onChange(
      this.pieces
        .filter((p) => !p.dying)
        .map((p) => ({ id: p.id, role: p.role!, color: SHAPES[p.shapeIndex].parts[0].color })),
    )
  }

  spawnPiece(fromX?: number, fromY?: number, impulseX = 0, impulseY = -6) {
    const alive = this.pieces.filter((p) => !p.dying)
    if (alive.length >= MAX_PIECES) alive[0].dying = true
    const used = new Set(alive.map((p) => p.shapeIndex))
    let idx = this.roleCursor % SHAPES.length
    for (let i = 0; i < SHAPES.length && used.has(idx); i++) idx = (idx + 1) % SHAPES.length
    this.roleCursor = idx + 1
    const x = fromX ?? this.main.x + (Math.random() - 0.5) * this.main.r
    const y = fromY ?? this.main.y - this.main.r
    const b = new Body(x, y, this.main.r * 0.38, idx, this.nextId++, null)
    b.vx = impulseX + (Math.random() - 0.5) * 2
    b.vy = impulseY
    this.pieces.push(b)
    this.main.parts[0].pts.forEach((p) => {
      p.vx += (Math.random() - 0.5) * 6
      p.vy += (Math.random() - 0.5) * 6
    })
    this.burst(x, y, SHAPES[idx].parts[0].color, 6)
    this.emit()
    return b
  }

  meltAll() {
    this.pieces.forEach((p) => {
      p.dying = true
      this.burst(p.x, p.y, SHAPES[p.shapeIndex].parts[0].color, 5)
    })
    this.emit()
  }

  private burst(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const s = 1.5 + Math.random() * 4
      this.beads.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: 2.5 + Math.random() * 4,
        life: 1,
        color,
      })
    }
  }

  // ---------- input ----------
  private local(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  private down = (e: PointerEvent) => {
    const { x, y } = this.local(e)
    try {
      this.canvas.setPointerCapture(e.pointerId)
    } catch {
      // synthetic pointers can't be captured; window-level listeners still end the drag
    }
    this.pointer.x = x
    this.pointer.y = y
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const b = this.pieces[i]
      if (b.dying) continue
      if (Math.hypot(x - b.x, y - b.y) < b.r * 1.05) {
        b.grabbed = true
        this.drag = { body: b, ox: b.x - x, oy: b.y - y }
        return
      }
    }
    const m = this.main
    if (Math.hypot(x - m.x, y - m.y) < m.r * 1.4) {
      this.pull = { angle: Math.atan2(y - m.y, x - m.x), sx: x, sy: y, dx: 0, dy: 0, soft: 0 }
      this.onPullState(true)
    }
  }

  private move = (e: PointerEvent) => {
    const { x, y } = this.local(e)
    this.pointer.x = x
    this.pointer.y = y
    this.pointer.inside = true
  }

  private leave = () => {
    if (!this.pull && !this.drag) {
      this.pointer.inside = false
      this.pointer.x = -999
      this.pointer.y = -999
    }
  }

  private up = () => {
    if (this.drag) {
      this.drag.body.grabbed = false
      this.drag = null
    }
    if (this.pull) this.releasePull()
  }

  private releasePull() {
    const p = this.pull!
    const len = Math.hypot(p.dx, p.dy)
    const m = this.main
    this.pull = null
    this.onPullState(false)
    const ux = Math.cos(p.angle)
    const uy = Math.sin(p.angle)
    // the stretched rubber snaps back with an overshoot
    m.parts[0].pts.forEach((pt) => {
      const d = Math.hypot(pt.rx - ux, pt.ry - uy)
      const w = Math.exp(-(d * d) / 0.5)
      pt.vx -= ux * p.soft * 0.35 * w
      pt.vy -= uy * p.soft * 0.35 * w
    })
    m.vx -= ux * p.soft * 0.08
    m.vy -= uy * p.soft * 0.08
    if (len > m.r * 0.9) {
      const tipX = m.x + ux * (m.r + p.soft * 0.6)
      const tipY = m.y + uy * (m.r + p.soft * 0.6)
      const b = this.spawnPiece(tipX, tipY, ux * Math.min(len * 0.05, 9), uy * Math.min(len * 0.05, 9) - 1)
      this.necks.push({
        ax: m.x + ux * m.r * 0.95,
        ay: m.y + uy * m.r * 0.95,
        body: b,
        life: 1,
        color: MAIN_COLOR,
      })
    }
  }

  // ---------- simulation ----------
  private loop(t: number) {
    this.time = t
    this.step()
    this.draw()
    this.raf = requestAnimationFrame(this.loop)
  }

  private bodies() {
    return [this.main, ...this.pieces]
  }

  private step() {
    const ptr = this.pointer
    ptr.speed = Math.min(Math.hypot(ptr.x - ptr.px, ptr.y - ptr.py), 40)
    ptr.px = ptr.x
    ptr.py = ptr.y

    if (this.pull) {
      const p = this.pull
      p.dx = ptr.x - p.sx
      p.dy = ptr.y - p.sy
      const len = Math.hypot(p.dx, p.dy)
      const lim = this.main.r * 1.15
      const target = lim * Math.tanh(len / (this.main.r * 1.1))
      p.soft += (target - p.soft) * 0.35
      if (len > 0.12) p.angle += (Math.atan2(p.dy, p.dx) - p.angle) * 0 // direction fixed at grab, like a rubber anchor
      if (len > this.main.r * 1.9) this.releasePull()
    }

    for (const b of this.pieces) {
      if (b.dying) b.scale -= 0.06
      else b.scale += (1 - b.scale) * 0.14
    }
    this.pieces = this.pieces.filter((b) => b.scale > 0.05)
    this.main.scale += (1 - this.main.scale) * 0.08

    for (const b of this.bodies()) this.stepBody(b)
    this.collide()

    for (const n of this.necks) n.life -= 0.05
    this.necks = this.necks.filter((n) => {
      if (n.life <= 0 && !n.body.dying) {
        this.burst((n.ax + n.body.x) / 2, (n.ay + n.body.y) / 2, n.color, 4)
      }
      return n.life > 0
    })
    for (const bd of this.beads) {
      bd.x += bd.vx
      bd.y += bd.vy
      bd.vx *= 0.94
      bd.vy *= 0.94
      bd.life -= 0.018
    }
    this.beads = this.beads.filter((b) => b.life > 0)
  }

  private stepBody(b: Body) {
    const pvx = b.vx
    const pvy = b.vy
    const ptr = this.pointer
    const isMain = b === this.main
    const m = this.main

    if (b.grabbed && this.drag) {
      b.vx = (ptr.x + this.drag.ox - b.x) * 0.3
      b.vy = (ptr.y + this.drag.oy - b.y) * 0.3
    } else if (b.home) {
      const hx = b.home.x + Math.cos(this.time / 1300) * 8
      const hy = b.home.y + Math.sin(this.time / 900) * 12
      b.vx += (hx - b.x) * 0.03
      b.vy += (hy - b.y) * 0.03
      if (this.pull) {
        b.vx += this.pull.dx * 0.01
        b.vy += this.pull.dy * 0.01
      }
      b.vx *= 0.86
      b.vy *= 0.86
    } else {
      const pr = b.r * b.scale
      const ang = b.id * ((Math.PI * 2) / Math.max(this.pieces.length, 3)) + this.time * 0.00012
      const ox = Math.min(m.r * 1.55, Math.max(0, this.w / 2 - pr - 18))
      const oy = Math.min(m.r * 1.55, Math.max(0, this.h / 2 - pr - 42))
      b.vx += (m.x + Math.cos(ang) * ox - b.x) * 0.0022 + Math.sin(this.time * 0.0011 + b.id * 2) * 0.035
      b.vy += (m.y + Math.sin(ang) * oy - b.y) * 0.0022 + Math.cos(this.time * 0.0009 + b.id) * 0.035
      b.vx *= 0.985
      b.vy *= 0.985
    }
    b.x += b.vx
    b.y += b.vy

    const rr = b.r * b.scale
    if (!isMain) {
      const mg = 8
      const lim = rr * 1.5
      if (b.x - lim < mg) { b.x = lim + mg; b.vx *= -0.7 }
      if (b.x + lim > this.w - mg) { b.x = this.w - mg - lim; b.vx *= -0.7 }
      if (b.y - lim < mg + 30) { b.y = lim + mg + 30; b.vy *= -0.7 }
      if (b.y + lim > this.h - 28) { b.y = this.h - 28 - lim; b.vy *= -0.7 }
      b.tilt = Math.sin(this.time * 0.0012 + b.id * 1.7) * 0.12 + b.vx * 0.02
    }

    const ax = b.vx - pvx
    const ay = b.vy - pvy
    const ct = Math.cos(b.tilt)
    const st = Math.sin(b.tilt)
    const hoverR = rr * 0.9 + 55
    const fast = 1 + ptr.speed * 0.08
    const pull = isMain ? this.pull : null
    const axis = pull ? { x: Math.cos(pull.angle), y: Math.sin(pull.angle) } : null

    for (const part of b.parts) {
      const pts = part.pts
      const n = pts.length
      for (let i = 0; i < n; i++) {
        const p = pts[i]
        p.vx -= ax * 0.55
        p.vy -= ay * 0.55

        let rx = (p.rx * ct - p.ry * st) * rr
        let ry = (p.rx * st + p.ry * ct) * rr
        let k = isMain ? 0.1 : 0.2

        if (pull && axis) {
          // rubber tip: narrow gaussian bulge plus a pinched neck and a flattened back
          const dot = p.rx * axis.x + p.ry * axis.y
          const perp = -p.rx * axis.y + p.ry * axis.x
          const stretch = pull.soft / (rr * 1.15)
          const sigma = 0.62 - stretch * 0.28
          const da = Math.acos(Math.max(-1, Math.min(1, dot)))
          const w = Math.exp(-(da * da) / (2 * sigma * sigma))
          rx += axis.x * pull.soft * 1.15 * w
          ry += axis.y * pull.soft * 1.15 * w
          const neck = w * (1 - w) * 4
          rx -= -axis.y * perp * rr * 0.5 * neck * stretch
          ry -= axis.x * perp * rr * 0.5 * neck * stretch
          const back = Math.max(0, -dot)
          rx += axis.x * back * rr * 0.12 * stretch
          ry += axis.y * back * rr * 0.12 * stretch
          k = 0.1 + w * 0.32
        }

        const prev = pts[(i + n - 1) % n]
        const next = pts[(i + 1) % n]
        const sm = isMain ? 0.09 : 0.025
        p.vx += (rx - p.ox) * k + ((prev.ox + next.ox) / 2 - p.ox) * sm
        p.vy += (ry - p.oy) * k + ((prev.oy + next.oy) / 2 - p.oy) * sm

        if (!pull && ptr.inside && !this.drag) {
          const dx = b.x + p.ox - ptr.x
          const dy = b.y + p.oy - ptr.y
          const d = Math.hypot(dx, dy) || 1
          if (d < hoverR) {
            const f = (1 - d / hoverR) ** 2 * 3.2 * fast
            p.vx += (dx / d) * f
            p.vy += (dy / d) * f
          }
        }

        p.vx *= isMain ? 0.9 : 0.87
        p.vy *= isMain ? 0.9 : 0.87
        p.ox += p.vx
        p.oy += p.vy
      }
    }
  }

  private collide() {
    const all = this.bodies().filter((b) => b.scale > 0.6)
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i]
        const b = all[j]
        const min = (a.r + b.r) * (a === this.main || b === this.main ? 0.92 : 0.78)
        const dx = b.x - a.x
        const dy = b.y - a.y
        const d = Math.hypot(dx, dy) || 0.01
        if (d < min) {
          const push = (min - d) / d
          const aHeavy = a === this.main || a.grabbed
          const bHeavy = b === this.main || b.grabbed
          const wa = aHeavy ? 0 : bHeavy ? 1 : 0.5
          const wb = bHeavy ? 0 : aHeavy ? 1 : 0.5
          a.x -= dx * push * wa
          a.y -= dy * push * wa
          b.x += dx * push * wb
          b.y += dy * push * wb
          const nx = dx / d
          const ny = dy / d
          const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
          if (rel < 0) {
            const imp = -rel * 0.6
            if (!aHeavy) { a.vx -= nx * imp * (bHeavy ? 2 : 1); a.vy -= ny * imp * (bHeavy ? 2 : 1) }
            if (!bHeavy) { b.vx += nx * imp * (aHeavy ? 2 : 1); b.vy += ny * imp * (aHeavy ? 2 : 1) }
            const s = Math.min(-rel, 8) * 0.5
            for (const body of [a, b]) {
              for (const part of body.parts) {
                for (const p of part.pts) {
                  p.vx += (Math.random() - 0.5) * s
                  p.vy += (Math.random() - 0.5) * s
                }
              }
            }
          }
        }
      }
    }
  }

  // ---------- rendering ----------
  private draw() {
    const { ctx, dpr } = this
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, this.w, this.h)

    const sorted = this.bodies().sort((a, b) => a.y - b.y)
    for (const b of sorted) this.drawGlow(b)
    for (const n of this.necks) this.drawNeck(n)
    for (const b of sorted) this.drawBody(b)
    for (const b of sorted) if (b.role) this.drawLabel(b)
    for (const bd of this.beads) this.drawBead(bd.x, bd.y, bd.r * bd.life, bd.color, bd.life)
  }

  private drawGlow(b: Body) {
    const { ctx } = this
    const r = b.r * b.scale
    const color = b.shapeIndex < 0 ? MAIN_COLOR : SHAPES[b.shapeIndex].parts[0].color
    const g = ctx.createRadialGradient(b.x, b.y, r * 0.3, b.x, b.y, r * 1.5)
    g.addColorStop(0, color + '33')
    g.addColorStop(1, color + '00')
    ctx.fillStyle = g
    ctx.fillRect(b.x - r * 2, b.y - r * 2, r * 4, r * 4)
  }

  private drawBead(x: number, y: number, r: number, color: string, alpha = 1) {
    const { ctx } = this
    ctx.save()
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r)
    g.addColorStop(0, mix(color, 255, 0.55))
    g.addColorStop(1, mix(color, 0, 0.15))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, Math.max(r, 0.5), 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    ctx.beginPath()
    ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.22, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // the thinning strand of jelly left between the parent and the piece it just shed
  private drawNeck(n: Neck) {
    const { ctx } = this
    const b = n.body
    const dx = b.x - n.ax
    const dy = b.y - n.ay
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const wBase = this.main.r * 0.34 * n.life * n.life
    const wMid = wBase * 0.28
    const mx = (n.ax + b.x) / 2 + Math.sin(this.time * 0.02) * 3 * n.life
    const my = (n.ay + b.y) / 2
    ctx.save()
    ctx.globalAlpha = Math.min(1, n.life * 1.5)
    ctx.fillStyle = mix(n.color, 0, 0.05)
    ctx.beginPath()
    ctx.moveTo(n.ax + nx * wBase, n.ay + ny * wBase)
    ctx.quadraticCurveTo(mx + nx * wMid, my + ny * wMid, b.x + nx * wMid * 0.8, b.y + ny * wMid * 0.8)
    ctx.lineTo(b.x - nx * wMid * 0.8, b.y - ny * wMid * 0.8)
    ctx.quadraticCurveTo(mx - nx * wMid, my - ny * wMid, n.ax - nx * wBase, n.ay - ny * wBase)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.restore()
  }

  private partPath(b: Body, part: Part) {
    const { ctx } = this
    const pts = part.pts
    const n = pts.length
    const at = (i: number) => ({ x: b.x + pts[i % n].ox, y: b.y + pts[i % n].oy })
    ctx.beginPath()
    const s0 = at(n - 1)
    const s1 = at(0)
    ctx.moveTo((s0.x + s1.x) / 2, (s0.y + s1.y) / 2)
    for (let i = 0; i < n; i++) {
      const c = at(i)
      const d = at(i + 1)
      ctx.quadraticCurveTo(c.x, c.y, (c.x + d.x) / 2, (c.y + d.y) / 2)
    }
    ctx.closePath()
  }

  private drawBody(b: Body) {
    const { ctx } = this
    const rr = b.r * b.scale

    for (const part of b.parts) {
      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity
      for (const p of part.pts) {
        minX = Math.min(minX, p.ox)
        maxX = Math.max(maxX, p.ox)
        minY = Math.min(minY, p.oy)
        maxY = Math.max(maxY, p.oy)
      }
      const cx = b.x + (minX + maxX) / 2
      const cy = b.y + (minY + maxY) / 2
      const hw = (maxX - minX) / 2
      const hh = (maxY - minY) / 2
      const rad = Math.max(hw, hh, 1)

      this.partPath(b, part)
      const g = ctx.createRadialGradient(cx - hw * 0.35, cy - hh * 0.45, rad * 0.05, cx, cy, rad * 1.35)
      g.addColorStop(0, mix(part.color, 255, 0.5))
      g.addColorStop(0.5, part.color)
      g.addColorStop(1, mix(part.color, 0, 0.28))
      ctx.fillStyle = g
      ctx.fill()

      ctx.save()
      this.partPath(b, part)
      ctx.clip()
      const under = ctx.createRadialGradient(cx, cy + hh * 1.05, rad * 0.05, cx, cy + hh * 0.9, rad * 0.95)
      under.addColorStop(0, 'rgba(255,255,255,0.4)')
      under.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = under
      ctx.fillRect(cx - rad * 2, cy - rad * 2, rad * 4, rad * 4)
      ctx.fillStyle = 'rgba(255,255,255,0.55)'
      ctx.beginPath()
      ctx.ellipse(cx - hw * 0.4, cy - hh * 0.55, hw * 0.3, Math.max(hh * 0.13, 1.5), -0.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      this.partPath(b, part)
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'
      ctx.lineWidth = b.shapeIndex < 0 ? 2 : 1.5
      ctx.stroke()
    }

    // glossy beads orbiting each piece, like droplets of jelly
    if (b.shapeIndex >= 0) {
      const c = SHAPES[b.shapeIndex].parts[0].color
      for (let k = 0; k < 2; k++) {
        const a = this.time * 0.0007 * (k ? 1 : -1) + b.id * 2 + k * 3.2
        this.drawBead(b.x + Math.cos(a) * rr * 1.2, b.y + Math.sin(a) * rr * 0.95, rr * (k ? 0.06 : 0.09), c, b.scale)
      }
    }

    this.drawFace(b, rr)
  }

  private drawFace(b: Body, rr: number) {
    const { ctx, pointer } = this
    const isMain = b.shapeIndex < 0
    let fx: number
    let fy: number
    let s: number
    if (isMain) {
      const part = b.parts[0]
      let cx = 0
      let cy = 0
      for (const p of part.pts) {
        cx += p.ox
        cy += p.oy
      }
      fx = b.x + cx / part.pts.length
      fy = b.y + cy / part.pts.length - rr * 0.05
      s = rr
    } else {
      const face = SHAPES[b.shapeIndex].face
      const part = b.parts[face.part]
      let cx = 0
      let cy = 0
      for (const p of part.pts) {
        cx += p.ox
        cy += p.oy
      }
      const n = part.pts.length
      const ct = Math.cos(b.tilt)
      const st = Math.sin(b.tilt)
      // face follows how far its part has been pushed from its resting centre
      const restX = (part.rcx * ct - part.rcy * st) * rr
      const restY = (part.rcx * st + part.rcy * ct) * rr
      fx = b.x + (face.x * ct - face.y * st) * rr + (cx / n - restX)
      fy = b.y + (face.x * st + face.y * ct) * rr + (cy / n - restY)
      s = face.s * rr
    }

    const gap = isMain ? s * 0.3 : s * 0.85
    const eyeR = isMain ? s * 0.12 : s * 0.42
    const look = Math.atan2(pointer.y - fy, pointer.x - fx)
    const dist = pointer.inside ? Math.min(1, Math.hypot(pointer.x - fx, pointer.y - fy) / 200) : 0
    const blinking = Math.sin(this.time / 1000 + b.id * 3) > 0.985
    const surprised = isMain && !!this.pull

    for (const sgn of [-1, 1]) {
      const ex = fx + sgn * gap
      const ey = fy
      if (isMain) {
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.ellipse(ex, ey, eyeR, blinking ? eyeR * 0.15 : eyeR * 1.25, 0, 0, Math.PI * 2)
        ctx.fill()
        if (!blinking) {
          ctx.fillStyle = INK
          ctx.beginPath()
          ctx.arc(ex + Math.cos(look) * eyeR * 0.45 * dist, ey + Math.sin(look) * eyeR * 0.55 * dist, eyeR * 0.6, 0, Math.PI * 2)
          ctx.fill()
        }
      } else {
        ctx.fillStyle = '#2a1208'
        ctx.beginPath()
        ctx.ellipse(
          ex + Math.cos(look) * eyeR * 0.2 * dist,
          ey + Math.sin(look) * eyeR * 0.2 * dist,
          eyeR * 0.8,
          blinking ? eyeR * 0.12 : eyeR * 1.05,
          0,
          0,
          Math.PI * 2,
        )
        ctx.fill()
        if (!blinking) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)'
          ctx.beginPath()
          ctx.arc(ex - eyeR * 0.25, ey - eyeR * 0.4, eyeR * 0.25, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
    if (isMain) {
      ctx.strokeStyle = INK
      ctx.lineWidth = Math.max(2, s * 0.03)
      ctx.lineCap = 'round'
      ctx.beginPath()
      if (surprised) ctx.ellipse(fx, fy + s * 0.3, s * 0.07, s * 0.1, 0, 0, Math.PI * 2)
      else ctx.arc(fx, fy + s * 0.16, s * 0.17, 0.2 * Math.PI, 0.8 * Math.PI)
      ctx.stroke()
    }
  }

  private drawLabel(b: Body) {
    const { ctx } = this
    const rr = b.r * b.scale
    ctx.save()
    ctx.globalAlpha = Math.min(1, b.scale)
    ctx.font = `800 ${Math.max(14, rr * 0.2)}px ${this.fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const text = b.role!
    const y = b.y + rr * 1.2
    ctx.lineJoin = 'round'
    ctx.lineWidth = 5
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.strokeText(text, b.x, y)
    ctx.fillStyle = mix(SHAPES[b.shapeIndex].parts[0].color, 0, 0.65)
    ctx.fillText(text, b.x, y)
    ctx.restore()
  }
}
