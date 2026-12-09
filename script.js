'use strict'

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

/* ---------- page-load intro: start once fonts are in (inline fallback at 1.6 s) ---------- */
;(() => {
	const ready = () => document.documentElement.classList.add('is-ready')
	if (document.fonts && document.fonts.ready) {
		Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 900))]).then(ready)
	} else ready()
})()

/* ---------- section transitions: write scroll progress into --p ----------
   data-scroll="start end": p = 0 when the section top is at start × viewport
   height, 1 when it reaches end × viewport height. Pure function of scroll,
   so scrolling back reverses it. Reduced motion pins --p at 1. */
;(() => {
	const els = [...document.querySelectorAll('[data-scroll]')]
	if (!els.length) return
	const conf = els.map(el => el.dataset.scroll.split(' ').map(Number))
	let raf = 0
	const update = () => {
		raf = 0
		const vh = window.innerHeight
		els.forEach((el, i) => {
			if (reduceMotion.matches) return el.style.setProperty('--p', '1')
			const [start, end] = conf[i]
			const top = el.getBoundingClientRect().top
			const p = Math.min(1, Math.max(0, (start * vh - top) / ((start - end) * vh)))
			el.style.setProperty('--p', p.toFixed(4))
		})
	}
	const queue = () => {
		if (!raf) raf = requestAnimationFrame(update)
	}
	window.addEventListener('scroll', queue, { passive: true })
	window.addEventListener('resize', queue)
	reduceMotion.addEventListener?.('change', queue)
	update()
})()

/* ---------- page turns between sections ----------
   For each incoming [data-sheet], p runs 0 → 1 while its top travels from the
   bottom of the viewport to 15% from the top. The sheet is hinged at its top
   edge and bent back (rotateX), slightly twisted, then laid flat; the page
   before it ([data-leaf]) tilts away and dims. Transforms are written only
   while 0 < p < 1 and removed at rest, so sticky/fixed children are untouched
   and nothing stays transformed. Reduced motion: no turns at all. */
;(() => {
	const sheets = [...document.querySelectorAll('[data-sheet]')]
	if (!sheets.length) return
	const leaves = sheets.map(s => {
		const prev = s.previousElementSibling
		return prev && prev.hasAttribute('data-leaf') ? prev : null
	})
	const ease = t => 1 - Math.pow(1 - t, 3)
	let raf = 0
	const clear = (el, props) => {
		if (!el) return
		el.style.transform = ''
		el.classList.remove('is-turning')
		props.forEach(p => el.style.removeProperty(p))
	}
	const update = () => {
		raf = 0
		const vh = window.innerHeight
		const phone = window.innerWidth < 700
		const maxTilt = phone ? 38 : 62
		sheets.forEach((sheet, i) => {
			const leaf = leaves[i]
			if (reduceMotion.matches) {
				clear(sheet, ['--shade', '--curl'])
				clear(leaf, ['--dim'])
				return
			}
			const top = sheet.getBoundingClientRect().top
			const p = Math.min(1, Math.max(0, (vh * 0.93 - top) / (vh * 0.8)))
			if (p <= 0 || p >= 1) {
				clear(sheet, ['--shade', '--curl'])
				clear(leaf, ['--dim'])
				return
			}
			const e = ease(p)
			const k = 1 - e
			// the sheet: bent back from its top hinge, a slight twist and lift, then flat
			sheet.classList.add('is-turning')
			sheet.style.transform =
				`perspective(${phone ? 1100 : 1600}px) rotateX(${-maxTilt * k}deg) ` +
				`rotateZ(${-2.2 * k}deg) translateY(${-18 * k}px) scale(${0.9 + 0.1 * e})`
			sheet.style.setProperty('--shade', (k * 0.95).toFixed(3))
			sheet.style.setProperty('--curl', `${(k * 70).toFixed(1)}px`)
			// the page under it is turned away: tilts back from its foot and dims
			if (leaf) {
				leaf.style.transform = `perspective(1600px) rotateX(${8 * e}deg) scale(${1 - 0.05 * e})`
				leaf.style.setProperty('--dim', (e * 0.55).toFixed(3))
			}
		})
	}
	const queue = () => {
		if (!raf) raf = requestAnimationFrame(update)
	}
	window.addEventListener('scroll', queue, { passive: true })
	window.addEventListener('resize', queue)
	reduceMotion.addEventListener?.('change', queue)
	update()
})()

/* ---------- footer year ---------- */
const yearEl = document.getElementById('year')
if (yearEl) yearEl.textContent = String(new Date().getFullYear())

/* ---------- header border on scroll ---------- */
const header = document.querySelector('.site-header')
const onScroll = () => header?.classList.toggle('is-scrolled', window.scrollY > 8)
onScroll()
window.addEventListener('scroll', onScroll, { passive: true })

/* ---------- mobile menu ---------- */
const navToggle = document.querySelector('.nav-toggle')
const navLinks = document.getElementById('navLinks')
const setMenu = open => {
	navToggle?.setAttribute('aria-expanded', String(open))
	navToggle?.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
	navLinks?.classList.toggle('is-open', open)
}
navToggle?.addEventListener('click', () => setMenu(navToggle.getAttribute('aria-expanded') !== 'true'))
navLinks?.addEventListener('click', e => {
	if (e.target.closest('a')) setMenu(false)
})
document.addEventListener('keydown', e => {
	if (e.key === 'Escape' && navToggle?.getAttribute('aria-expanded') === 'true') {
		setMenu(false)
		navToggle.focus()
	}
})

/* ---------- hero avatar: muted, continuous loop ---------- */
;(() => {
	const video = document.getElementById('avatarVideo')
	if (!video) return
	video.muted = true
	video.loop = true
	const play = () => video.play().catch(() => {})
	play()
	// resume if the browser pauses it (tab switch, power saving)
	video.addEventListener('pause', () => {
		if (!document.hidden) play()
	})
	document.addEventListener('visibilitychange', () => {
		if (!document.hidden) play()
	})
})()

/* ---------- signature: build stepper ---------- */
;(() => {
	const root = document.getElementById('stepper')
	if (!root) return
	const tabs = [...root.querySelectorAll('[role="tab"]')]
	const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')))
	const playBtn = document.getElementById('stepperPlay')
	const label = playBtn?.querySelector('.stepper-play-label')
	const icon = playBtn?.querySelector('span')
	const ms = Number(root.dataset.interval) || 6500
	root.style.setProperty('--step-ms', `${ms}ms`)
	let current = 0
	let playing = false
	let visible = false
	let userStopped = false

	const select = (i, { focus = false, animate = true } = {}) => {
		current = (i + tabs.length) % tabs.length
		tabs.forEach((tab, n) => {
			const on = n === current
			tab.setAttribute('aria-selected', String(on))
			tab.tabIndex = on ? 0 : -1
			panels[n].hidden = !on
		})
		const panel = panels[current]
		panel.classList.remove('is-entering')
		if (animate && !reduceMotion.matches) {
			void panel.offsetWidth
			panel.classList.add('is-entering')
		}
		// restart the progress bar on the newly selected tab
		const bar = tabs[current].querySelector('.step-bar')
		if (bar) {
			bar.style.animation = 'none'
			void bar.offsetWidth
			bar.style.animation = ''
		}
		if (focus) tabs[current].focus()
	}

	const setPlaying = on => {
		playing = on
		root.classList.toggle('is-playing', on)
		root.classList.toggle('is-paused', on && !visible)
		playBtn?.setAttribute('aria-pressed', String(on))
		if (label) label.textContent = on ? 'Pause' : 'Play'
		if (icon) icon.className = on ? 'icon-pause' : 'icon-play'
		if (on) select(current, { animate: false })
	}

	// advance when the active tab's progress bar finishes
	tabs.forEach(tab =>
		tab.querySelector('.step-bar')?.addEventListener('animationend', () => {
			if (playing && tab.getAttribute('aria-selected') === 'true') select(current + 1)
		})
	)

	tabs.forEach((tab, i) => {
		tab.addEventListener('click', () => {
			userStopped = true
			setPlaying(false)
			select(i)
		})
		tab.addEventListener('keydown', e => {
			const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }
			if (e.key in keys) {
				e.preventDefault()
				userStopped = true
				setPlaying(false)
				select(current + keys[e.key], { focus: true })
			} else if (e.key === 'Home' || e.key === 'End') {
				e.preventDefault()
				userStopped = true
				setPlaying(false)
				select(e.key === 'Home' ? 0 : tabs.length - 1, { focus: true })
			}
		})
	})

	if (playBtn) {
		playBtn.hidden = false
		playBtn.addEventListener('click', () => {
			userStopped = playing
			setPlaying(!playing)
		})
	}

	// stop when the user is reading inside a panel
	panels.forEach(p =>
		p.addEventListener('pointerdown', () => {
			if (playing) {
				userStopped = true
				setPlaying(false)
			}
		})
	)

	// autoplay only while on screen, never under reduced motion
	if ('IntersectionObserver' in window) {
		new IntersectionObserver(
			([entry]) => {
				visible = entry.isIntersecting
				root.classList.toggle('is-paused', playing && !visible)
				if (visible && !playing && !userStopped && !reduceMotion.matches) setPlaying(true)
			},
			{ threshold: 0.35 }
		).observe(root)
	}

	select(0, { animate: false })
})()

/* ---------- invoice: input ↔ output highlight ---------- */
;(() => {
	const chips = [...document.querySelectorAll('.compare-bar .chip')]
	if (!chips.length) return
	const show = region => {
		chips.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.region === region)))
		document.querySelectorAll('[data-inv-region]').forEach(el => {
			el.classList.toggle('is-on', el.dataset.invRegion === region)
		})
	}
	chips.forEach(c => c.addEventListener('click', () => show(c.dataset.region)))
	show('items')
})()

/* ---------- featured projects: cinematic scroll handoffs ----------
   Desktop: the four visuals move into one sticky stage. Each .handoff spacer
   drives a transition from its progress p (0 → 1). Everything is computed from
   scroll position, so scrolling back reverses it exactly.
   Phone: visuals stay in flow with a short reveal. Reduced motion: plain flow. */
;(() => {
	const root = document.querySelector('.featured')
	const stage = document.getElementById('stage')
	if (!root || !stage) return

	const bands = [...root.querySelectorAll('.band')]
	const figs = bands.map(b => b.querySelector('.case-visual'))
	const heads = bands.map(b => b.querySelector('.case-head-in'))
	const handoffs = [...root.querySelectorAll('.handoff')]
	const paints = handoffs.map(h => h.querySelector('.handoff-paint'))
	const homes = figs.map(f => ({ parent: f.parentNode, next: f.nextSibling }))
	const line = stage.querySelector('.wipe-line')
	const wave = document.getElementById('wave')
	const wavePath = wave?.querySelector('path')
	const desk = window.matchMedia('(min-width: 1081px)')

	const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
	const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
	const seg = (p, a, b) => ease(clamp((p - a) / (b - a)))
	const lerp = (a, b, t) => a + (b - a) * t

	let mode = null
	let io = null

	const resetFig = f => {
		f.style.transform = ''
		f.style.clipPath = ''
		f.style.opacity = ''
		f.style.removeProperty('--in')
		f.classList.remove('is-off')
		f.inert = false
	}

	const setMode = () => {
		const next = reduceMotion.matches ? 'flow' : desk.matches ? 'cine' : 'mobile'
		if (next === mode) return
		mode = next
		root.dataset.mode = mode
		io?.disconnect()
		heads.forEach(h => {
			h.style.opacity = ''
			h.style.transform = ''
		})
		paints.forEach(p => (p.style.clipPath = ''))
		if (mode === 'cine') {
			figs.forEach(f => stage.appendChild(f))
		} else {
			figs.forEach((f, i) => {
				resetFig(f)
				homes[i].parent.insertBefore(f, homes[i].next)
			})
			if (line) line.style.opacity = '0'
			if (wave) wave.style.opacity = '0'
		}
		if (mode === 'mobile') {
			// watch the title block above each visual: a fully clipped element
			// never counts as intersecting, so the visual can't observe itself
			io = new IntersectionObserver(
				entries =>
					entries.forEach(e => {
						const fig = figs[heads.indexOf(e.target)]
						// reversible: hide again once the title is back below the viewport
						if (e.isIntersecting || e.boundingClientRect.top < 0) fig.classList.add('is-in')
						else fig.classList.remove('is-in')
					}),
				{ rootMargin: '0px 0px -10% 0px', threshold: 0 }
			)
			heads.forEach(h => io.observe(h))
		}
		render()
	}

	// the visual's resting box inside the sticky stage (offsets ignore transforms)
	const baseBox = (f, s) => {
		const left = s.left + f.offsetLeft
		const top = s.top + f.offsetTop
		return { left, top, w: f.offsetWidth, h: f.offsetHeight, cx: left + f.offsetWidth / 2, cy: top + f.offsetHeight / 2 }
	}

	// transform that grows a box towards the full-width mask region (k: 0 → 1)
	const grow = (b, region, k, maxScale = 1.7) => {
		const sc = Math.min(maxScale, region.w / b.w, region.h / b.h)
		const dx = (region.cx - b.cx) * k
		const dy = (region.cy - b.cy) * k
		const scale = 1 + (sc - 1) * k
		return { css: `translate(${dx}px, ${dy}px) scale(${scale})`, scale, cx: b.cx + dx, cy: b.cy + dy }
	}

	const drawWave = (x, y, w, amp, phase) => {
		if (!wave || !wavePath) return
		const n = 96
		let d = ''
		for (let i = 0; i <= n; i++) {
			const u = i / n
			const env = Math.sin(Math.PI * u) // taper to the ends
			const yy = amp * env * (Math.sin(u * 22 + phase) * 0.65 + Math.sin(u * 51 + phase * 1.7) * 0.35)
			d += `${i ? 'L' : 'M'}${(u * w).toFixed(1)},${yy.toFixed(1)}`
		}
		wavePath.setAttribute('d', d)
		wave.setAttribute('width', String(w))
		wave.setAttribute('height', '2')
		wave.style.transform = `translate(${x}px, ${y}px)`
	}

	const render = () => {
		if (mode !== 'cine') return
		const vh = window.innerHeight
		const vw = document.documentElement.clientWidth
		const s = stage.getBoundingClientRect()
		const gutter = parseFloat(getComputedStyle(stage.parentElement).paddingLeft) || 40
		const states = handoffs.map(h => {
			const r = h.getBoundingClientRect()
			return { r, p: clamp((0.62 * vh - r.top) / r.height) }
		})

		// mask paint: grows from the stage columns to the full width
		states.forEach(({ p }, j) => {
			const e = seg(p, 0.06, 0.4)
			const L = s.left * (1 - e)
			const R = (vw - s.right) * (1 - e)
			paints[j].style.clipPath = e <= 0 ? 'inset(0 100% 0 0)' : `inset(0px ${R}px 0px ${L}px)`
		})

		// titles of the incoming projects come in near the end of each handoff
		heads.forEach((h, i) => {
			if (i === 0) return
			const t = clamp((states[i - 1].p - 0.62) / 0.3)
			h.style.opacity = String(t)
			h.style.transform = `translateY(${(1 - t) * 28}px)`
		})

		figs.forEach(f => {
			f.style.transform = ''
			f.style.clipPath = ''
			f.style.opacity = ''
			f.style.removeProperty('--in')
		})
		if (line) line.style.opacity = '0'
		if (wave) wave.style.opacity = '0'

		const j = states.findIndex(st => st.p > 0 && st.p < 1)
		const settled = states.filter(st => st.p >= 1).length
		let show = [settled]
		let active = settled

		if (j >= 0) {
			const { r, p } = states[j]
			const out = figs[j]
			const inn = figs[j + 1]
			const beat = handoffs[j].dataset.beat
			show = [j, j + 1]
			active = p < 0.5 ? j : j + 1

			// the mask region: the visible part of the spacer, full width
			const top = Math.max(r.top, 88)
			const bottom = Math.min(r.bottom, vh - 16)
			const h = Math.max(bottom - top, 160)
			const region = { w: vw - gutter * 2, h, cx: vw / 2, cy: top + h / 2 }
			const bo = baseBox(out, s)
			const bi = baseBox(inn, s)

			const e = seg(p, 0.06, 0.4) // frame expands into the mask
			const v = seg(p, 0.3, 0.58) // next visual revealed inside it
			const st = seg(p, 0.56, 0.9) // next visual settles into its slot
			const gi = grow(bi, region, 1 - st)

			if (beat === 'expand' || beat === 'wipe') {
				const go = grow(bo, region, e)
				out.style.transform = go.css
				inn.style.transform = gi.css
				if (beat === 'expand') {
					// opens from the centre line of the mask
					inn.style.clipPath = `inset(${(1 - v) * 50}% 0 ${(1 - v) * 50}% 0)`
					out.style.opacity = String(1 - seg(p, 0.5, 0.62))
				} else {
					// horizontal wipe across the dashboard reveals the invoice
					inn.style.clipPath = `inset(0 ${(1 - v) * 100}% 0 0)`
					out.style.clipPath = `inset(0 0 0 ${v * 100}%)`
					inn.style.setProperty('--in', String(st))
					if (line && v > 0 && v < 1) {
						const wI = bi.w * gi.scale
						const hI = bi.h * gi.scale
						const x = gi.cx - wI / 2 + v * wI
						line.style.opacity = '1'
						line.style.height = `${hI}px`
						line.style.transform = `translate(${x - 1.5}px, ${gi.cy - hI / 2}px)`
					}
				}
			} else if (beat === 'wave') {
				// the invoice frame contracts into a thin line …
				const a = seg(p, 0.06, 0.3)
				const sy = Math.max(0.006, 1 - a)
				const w = clamp((p - 0.26) / 0.34)
				out.style.transform = `scaleY(${sy})`
				out.style.opacity = w > 0 ? '0' : '1'
				// … the line briefly forms a waveform (a visual beat, not audio) …
				if (wave && w > 0 && w < 1) {
					// starts exactly where the contracted line is, then spreads to the mask
					const k = seg(p, 0.26, 0.44)
					const lw = lerp(bo.w, region.w, k)
					const cy = lerp(bo.cy, region.cy, k)
					const amp = Math.sin(Math.PI * w) * Math.min(90, region.h * 0.28)
					const cx = lerp(bo.cx, region.cx, k)
					drawWave(cx - lw / 2, cy, lw, amp, p * 18)
					wave.style.opacity = '1'
				}
				// … then opens into the video poster and settles
				const o = seg(p, 0.52, 0.66)
				inn.style.transform = `${gi.css} scaleY(${Math.max(0.006, o)})`
				inn.style.opacity = o > 0 ? '1' : '0'
			}
		}

		figs.forEach((f, i) => {
			const on = show.includes(i)
			f.classList.toggle('is-off', !on)
			f.inert = i !== active
		})
	}

	let ticking = false
	const onScroll = () => {
		if (ticking) return
		ticking = true
		requestAnimationFrame(() => {
			ticking = false
			render()
		})
	}
	window.addEventListener('scroll', onScroll, { passive: true })
	window.addEventListener('resize', () => {
		setMode()
		onScroll()
	})
	desk.addEventListener?.('change', setMode)
	reduceMotion.addEventListener?.('change', setMode)
	setMode()
})()

/* ---------- lightbox ---------- */
;(() => {
	const box = document.getElementById('lightbox')
	const img = document.getElementById('lightboxImg')
	const cap = document.getElementById('lightboxCap')
	const close = document.getElementById('lightboxClose')
	if (!box || typeof box.showModal !== 'function') return
	let opener = null
	document.querySelectorAll('.zoom[data-full]').forEach(btn => {
		const inner = btn.querySelector('img')
		if (inner && !btn.hasAttribute('aria-label')) {
			btn.setAttribute('aria-label', `Open full size: ${inner.alt}`)
		}
		btn.addEventListener('click', () => {
			opener = btn
			img.src = btn.dataset.full
			img.alt = inner?.alt || ''
			cap.textContent = btn.dataset.caption || ''
			box.showModal()
			close.focus()
		})
	})
	close.addEventListener('click', () => box.close())
	box.addEventListener('click', e => {
		if (e.target === box) box.close()
	})
	box.addEventListener('close', () => {
		img.removeAttribute('src')
		opener?.focus()
	})
})()
