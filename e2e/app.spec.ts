import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

async function quickSession(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Démarrer' }).click()
  await page.getByRole('button', { name: 'Valider la série 1' }).click()
  for (const k of '60') await page.getByRole('button', { name: k, exact: true }).click()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await page.getByRole('button', { name: 'Valider la série 1' }).click()
  await page.getByRole('button', { name: 'Réduire' }).click()
  await page.getByRole('button', { name: 'Toute la séance' }).click()
  await page.getByRole('button', { name: 'Terminer la séance' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Terminer la séance' }).click()
  await page.getByRole('button', { name: 'Terminé', exact: true }).click()
}

test('fonctionne entièrement hors ligne, rechargement compris', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Démarrer' }).click()
  await page.waitForURL(/seance/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Presse à cuisses' })).toBeVisible()
  // Lève une erreur si la police n'est pas servie par le cache hors ligne
  expect(await page.evaluate(async () => (await document.fonts.load('16px "Archivo Variable"', 'Aé')).length)).toBeGreaterThan(0)
  expect(await page.evaluate(async () => (await document.fonts.load('16px "Anybody Variable"', 'Aé')).length)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Aide : Presse à cuisses' }).click()
  await expect(page.getByText('Quadriceps', { exact: true })).toBeVisible()
  // Croquis réellement chargés sans réseau
  await expect.poll(() => page.locator('dialog img').evaluateAll((l) => l.map((i) => (i as HTMLImageElement).naturalWidth > 0))).toEqual([true, true])
})

test('historique : corriger puis supprimer une séance', async ({ page }) => {
  await quickSession(page)
  await page.getByRole('button', { name: 'Historique' }).click()
  await page.getByRole('button', { name: /Semaine 1/ }).click()
  await page.getByRole('button', { name: /Presse à cuisses/ }).click()
  await page.getByRole('button', { name: 'Reps, série 1 : 10' }).click()
  await page.getByRole('button', { name: 'Plus 1' }).click()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await page.reload()
  await expect(page.getByText('660')).toBeVisible()
  await page.getByRole('button', { name: 'Supprimer cette séance' }).click()
  await page.getByRole('button', { name: 'Supprimer la séance' }).click()
  await expect(page.getByText('Aucune séance ce mois-ci.')).toBeVisible()
  await page.getByRole('button', { name: "Aujourd'hui" }).click()
  await expect(page.getByRole('heading', { name: 'Séance A' })).toBeVisible()
})

test('quotidien : virgule décimale et ajouts rapides conservés', async ({ page }) => {
  await page.goto('/#/quotidien')
  await page.getByRole('button', { name: /Poids du corps/ }).click()
  for (const k of ['1', '0', '9', 'Virgule', '4']) await page.getByRole('button', { name: k, exact: true }).click()
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await page.getByRole('button', { name: '+30 g' }).click()
  await expect(page.getByRole('button', { name: 'Protéines : 30 g' })).toBeVisible()
  await page.getByRole('button', { name: '+40 g' }).click()
  await expect(page.getByRole('button', { name: 'Protéines : 70 g' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Poids du corps : 109,4 kg' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Protéines : 70 g' })).toBeVisible()
})

test('export, réinitialisation à double confirmation, import', async ({ page }) => {
  // Le partage natif ouvrirait une fenêtre système : on teste le téléchargement.
  await page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  await quickSession(page)
  await page.getByRole('button', { name: 'Réglages' }).click()
  const [json] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exporter tout (JSON)' }).click()])
  const path = await json.path()
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exporter les séances (CSV)' }).click()])
  expect(readFileSync(await csv.path(), 'utf8')).toContain('Presse à cuisses')

  await page.getByRole('button', { name: 'Tout effacer…' }).click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('button', { name: 'Garder mes données' }).click()
  await page.getByRole('button', { name: 'Tout effacer…' }).click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('button', { name: 'Effacer définitivement' }).click()
  await expect(page.getByRole('heading', { name: 'Séance A' })).toBeVisible()

  await page.getByRole('button', { name: 'Réglages' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"autre"}') })
  await expect(page.getByText('Import refusé.')).toBeVisible()
  await page.locator('input[type=file]').setInputFiles(path)
  await page.getByRole('button', { name: 'Remplacer par la sauvegarde' }).click()
  await expect(page.getByText('Sauvegarde restaurée.')).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { name: 'Séance B' })).toBeVisible()
})

test('390 x 844 : pas de débordement, boutons de 48 px minimum', async ({ page }) => {
  const audit = async () => {
    await page.waitForTimeout(250)
    return page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      small: [...document.querySelectorAll('button, summary, label')].map((b) => ({ t: b.getAttribute('aria-label') ?? b.textContent, r: b.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && (r.width < 47.5 || r.height < 47.5)).map(({ t, r }) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`),
    }))
  }
  const clean = { overflow: 0, small: [] }
  await quickSession(page)
  for (const path of ['/', '/progres', '/historique', '/historique/1', '/quotidien', '/reglages', '/fin/1']) {
    await page.goto(`/#${path}`)
    expect(await audit(), path).toEqual(clean)
  }
  await page.goto('/#/')
  await page.getByRole('button', { name: 'Démarrer' }).click()
  expect(await audit(), 'séance').toEqual(clean)
  await page.getByRole('button', { name: /^Poids, série 1/ }).click()
  expect(await audit(), 'pavé').toEqual(clean)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Toute la séance' }).click()
  expect(await audit(), 'liste').toEqual(clean)
  await page.getByRole('button', { name: 'Continuer', exact: true }).click()
  await page.getByRole('button', { name: 'Plus de reps' }).click()
  await page.getByRole('button', { name: 'Plus de poids' }).click()
  await page.getByRole('button', { name: 'Valider la série 1' }).click()
  await expect(page.getByTestId('timer')).toBeVisible()
  expect(await audit(), 'repos').toEqual(clean)
  await page.getByRole('button', { name: 'Réduire' }).click()
  expect(await audit(), 'repos réduit').toEqual(clean)
})
