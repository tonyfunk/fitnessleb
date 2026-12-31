import { useRef, type MouseEvent, type PointerEvent } from 'react'

const EDGE = 24
const TRIGGER = 48

/**
 * Glissement horizontal. `onStep(1)` vers la gauche (suivant), `onStep(-1)` vers la droite (précédent).
 * Le contenu `.swipe` suit le doigt grâce à la variable `--dx` ; le défilement vertical reste natif (`touch-pan-y`).
 */
export function useSwipe(onStep: (dir: 1 | -1) => void, can: (dir: 1 | -1) => boolean) {
  const drag = useRef<{ id: number; x: number; y: number; on: boolean } | null>(null)
  const swiped = useRef(false)

  const move = (el: HTMLElement, dx: number) => el.style.setProperty('--dx', `${dx}px`)
  const end = (e: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    move(e.currentTarget, 0)
    const dx = e.clientX - d.x
    const dir = dx < 0 ? 1 : -1
    if (cancelled || !d.on || Math.abs(dx) < TRIGGER || !can(dir)) return
    e.currentTarget.style.setProperty('--from', `${dir * 60}px`)
    onStep(dir)
  }

  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      swiped.current = false
      // Les bords restent au geste « retour » d'iOS.
      if (!e.isPrimary || e.clientX < EDGE || e.clientX > innerWidth - EDGE) return
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false }
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      const dx = e.clientX - d.x
      if (!d.on) {
        if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return
        d.on = true
        swiped.current = true
      }
      // Résistance quand il n'y a rien de ce côté
      move(e.currentTarget, dx * (can(dx < 0 ? 1 : -1) ? 0.6 : 0.15))
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => end(e, false),
    onPointerCancel: (e: PointerEvent<HTMLElement>) => end(e, true),
    // Un glissement qui finit sur un bouton ne doit pas l'activer.
    onClickCapture: (e: MouseEvent) => {
      if (!swiped.current) return
      swiped.current = false
      e.preventDefault()
      e.stopPropagation()
    },
  }
}
