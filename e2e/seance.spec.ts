import { expect, test, type Page } from '@playwright/test'

const card = (page: Page, id: string) => page.getByTestId(`ex-${id}`)
const check = (page: Page, id: string, n: number) => card(page, id).getByRole('checkbox', { name: `Valider la série ${n}` })

async function type(page: Page, keys: string) {
  for (const k of keys) await page.getByRole('button', { name: k === ',' ? 'Virgule' : k, exact: true }).click()
}

test('démarrer, cocher, recharger, reprendre, terminer', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Séance A' })).toBeVisible()
  await page.getByRole('button', { name: 'Démarrer' }).click()

  // Première fois : aucun poids suggéré, cocher ouvre le pavé.
  await check(page, 'presse-cuisses', 1).click()
  await type(page, '82,5')
  await expect(page.getByTestId('pad-value')).toContainText('82,5')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  // Le poids est recopié sur la série suivante.
  await expect(card(page, 'presse-cuisses').getByRole('button', { name: 'Poids, série 2 : 82,5' })).toBeVisible()

  await check(page, 'presse-cuisses', 1).click()
  await expect(check(page, 'presse-cuisses', 1)).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('timer')).toHaveText(/1:(30|2\d)/)

  // Appuis rapides sur + sans rien perdre
  const plus = card(page, 'presse-cuisses').getByRole('button', { name: 'Plus de reps' })
  await plus.click(); await plus.click()
  await expect(card(page, 'presse-cuisses').getByRole('button', { name: 'Reps, série 2 : 12' })).toBeVisible()

  await page.reload()
  await expect(check(page, 'presse-cuisses', 1)).toHaveAttribute('aria-checked', 'true')
  await expect(card(page, 'presse-cuisses').getByRole('button', { name: 'Reps, série 2 : 12' })).toBeVisible()
  await expect(page.getByTestId('timer')).toBeVisible()

  // Reprise depuis l'accueil, comme après avoir fermé l'app
  await page.goto('/#/')
  await page.getByRole('button', { name: 'Reprendre la séance' }).click()
  await check(page, 'presse-cuisses', 2).click()

  // Exercice suivant ouvert automatiquement
  await expect(check(page, 'developpe-couche-halteres', 1)).toBeVisible()
  await page.getByRole('button', { name: 'Terminer la séance' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Terminer la séance' }).click()

  await expect(page.getByRole('heading', { name: 'Séance A terminée' })).toBeVisible()
  // 82,5 × 10 + 82,5 × 12
  await expect(page.getByText(/1\s815/)).toBeVisible()
  await page.getByRole('button', { name: 'Terminé', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Séance B' })).toBeVisible()
})

test('une série se valide en un tap quand la charge est proposée, et le chrono suit l’horloge', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-04T18:00:00') })
  await page.goto('/')
  await page.getByRole('button', { name: 'Démarrer' }).click()
  await check(page, 'presse-cuisses', 1).click()
  await type(page, '80')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await check(page, 'presse-cuisses', 1).click()
  await expect(page.getByTestId('timer')).toHaveText('1:30')
  await page.getByRole('button', { name: '+15 s' }).click()
  await expect(page.getByTestId('timer')).toHaveText(/1:4\d/)
  // Écran verrouillé 60 s : aucun tick, puis retour
  await page.clock.fastForward(60_000)
  await expect(page.getByTestId('timer')).toHaveText(/0:4\d/)
  await page.clock.fastForward(60_000)
  await expect(page.getByText('Repos terminé')).toBeVisible()
})

test('douleur : exercice arrêté, enregistré et remplacé', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Démarrer' }).click()
  await card(page, 'presse-cuisses').getByRole('button', { name: 'Douleur' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Goblet squat/ }).click()
  await expect(card(page, 'presse-cuisses')).toContainText('Arrêté : douleur')
  await expect(check(page, 'goblet-squat', 1)).toBeVisible()
  await page.reload()
  await expect(card(page, 'presse-cuisses')).toContainText('Arrêté : douleur')
  await expect(check(page, 'goblet-squat', 1)).toBeVisible()
})

test('repère de départ : rien de prérempli, repris en un tap', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Démarrer' }).click()
  const press = card(page, 'presse-cuisses')
  await expect(press).toContainText('Repère : 60-90 kg.')
  await expect(press.getByRole('button', { name: 'Poids, série 1 : vide' })).toBeVisible()
  await check(page, 'presse-cuisses', 1).click()
  await page.getByRole('button', { name: /Essayer 60 kg/ }).click()
  await expect(press.getByRole('button', { name: 'Poids, série 2 : 60' })).toBeVisible()
  await press.getByRole('button', { name: 'Aide : Presse à cuisses' }).click()
  await expect(page.getByRole('heading', { name: 'Bien faire' })).toBeVisible()
})
