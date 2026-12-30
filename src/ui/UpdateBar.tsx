import { useRegisterSW } from 'virtual:pwa-register/react'

export function UpdateBar() {
  const { needRefresh: [ready], updateServiceWorker } = useRegisterSW()
  if (!ready) return null
  return (
    <div className="card mt-2 flex items-center gap-3 py-2 text-sm">
      <span className="flex-1">Une mise à jour de l'app est prête.</span>
      <button className="btn-soft" onClick={() => updateServiceWorker(true)}>Mettre à jour</button>
    </div>
  )
}
