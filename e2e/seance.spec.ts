import { expect, test, type Page } from '@playwright/test'

const card = (page: Page, id: string) => page.getByTestId(`ex-${id}`)
/** Bouton principal de la série active */
const validate = (page: Page, id: string, n: number) => card(page, id).getByRole('button', { name: `Valider la série ${n}` })
const line = (page: Page, id: string, n: number) => card(page, id).getByRole('checkbox', { name: `Valider la série ${n}` })

async function type(page: Page, keys: string) {
  for (const k of keys) await page.getByRole('button', { name: k === ',' ? 'Virgule' : k, exact: true }).click()
}

test('démarrer, cocher, recharger, reprendre, terminer', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Séance A' })).toBeVisible()
  await page.getByRole('button', { name: 'Démarrer' }).click()

  // Première fois : aucun poids suggéré, cocher ouvre le pavé.
  await validate(page, 'presse-cuisses', 1).click()
  await type(page, '82,5')
  await expect(page.getByTestId('pad-value')).toContainText('82,5')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  // Le poids est recopié sur la série suivante.
  await expect(card(page, 'presse-cuisses').getByRole('button', { name: 'Modifier la série 2 : 82,5 × 10' })).toBeVisible()

  await validate(page, 'presse-cuisses', 1).click()
  await expect(page.getByTestId('timer')).toHaveText(/1:(30|2\d)/)
  // La réserve se corrige pendant le repos, puis on réduit le chrono.
  await expect(page.getByRole('button', { name: '3', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '1', exact: true }).click()
  await page.getByRole('button', { name: 'Réduire' }).click()
  await expect(line(page, 'presse-cuisses', 1)).toHaveAttribute('aria-checked', 'true')
  await expect(card(page, 'presse-cuisses')).toContainText('1 en réserve')

  // Appuis rapides sur + sans rien perdre
  const plus = card(page, 'presse-cuisses').getByRole('button', { name: 'Plus de reps' })
  await plus.click(); await plus.click()
  await expect(card(page, 'presse-cuisses').getByRole('button', { name: 'Reps, série 2 : 12' })).toBeVisible()

  await page.reload()
  await expect(page.getByTestId('timer')).toBeVisible()
  await page.getByRole('button', { name: 'Réduire' }).click()
  await expect(line(page, 'presse-cuisses', 1)).toHaveAttribute('aria-checked', 'true')
  await expect(card(page, 'presse-cuisses').getByRole('button', { name: 'Reps, série 2 : 12' })).toBeVisible()
  await expect(page.getByTestId('timer')).toBeVisible()

  // Reprise depuis l'accueil, comme après avoir fermé l'app
  await page.goto('/#/')
  await page.getByRole('button', { name: 'Reprendre la séance' }).click()
  await page.getByRole('button', { name: 'Passer', exact: true }).click()
  await validate(page, 'presse-cuisses', 2).click()

  // Exercice suivant ouvert automatiquement après le repos
  await page.getByRole('button', { name: 'Passer', exact: true }).click()
  await expect(validate(page, 'developpe-couche-halteres', 1)).toBeVisible()
  await page.getByRole('button', { name: 'Toute la séance' }).click()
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
  await validate(page, 'presse-cuisses', 1).click()
  await type(page, '80')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await validate(page, 'presse-cuisses', 1).click()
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
  await expect(validate(page, 'goblet-squat', 1)).toBeVisible()
  await page.reload()
  await expect(validate(page, 'goblet-squat', 1)).toBeVisible()
  await page.getByRole('button', { name: 'Toute la séance' }).click()
  await expect(card(page, 'presse-cuisses')).toContainText('Arrêté : douleur')
})

test('douleur sans remplacement, puis validation annulée depuis le repos', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Démarrer' }).click()
  await card(page, 'presse-cuisses').getByRole('button', { name: 'Douleur' }).click()
  await page.getByRole('button', { name: 'Sans remplacement' }).click()
  const press = 'developpe-couche-halteres'
  await validate(page, press, 1).click()
  await type(page, '14')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await validate(page, press, 1).click()
  await page.getByRole('button', { name: 'Annuler la série' }).click()
  await expect(validate(page, press, 1)).toBeVisible()
  await expect(page.getByTestId('timer')).toHaveCount(0)
})

test('séance entière : dernière réserve demandée, puis fin', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Démarrer' }).click()
  await expect(page.getByTestId(/^ex-/)).toBeVisible()
  for (let i = 0; i < 10; i++) {
    const main = page.getByRole('button', { name: /^Valider la série/ })
    await main.click()
    if (await page.getByTestId('pad-value').isVisible()) {
      await type(page, '20')
      await page.getByRole('button', { name: 'OK', exact: true }).click()
      await main.click()
    }
    if (i < 9) await page.getByRole('button', { name: 'Passer', exact: true }).click()
  }
  await expect(page.getByText(/combien de reps en réserve/)).toBeVisible()
  // Tout est validé : aucune confirmation demandée
  await page.getByRole('button', { name: 'Terminer la séance' }).click()
  await expect(page.getByRole('heading', { name: 'Séance A terminée' })).toBeVisible()
})

test('repère de départ : rien de prérempli, repris en un tap', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Démarrer' }).click()
  const press = card(page, 'presse-cuisses')
  await expect(press).toContainText('Repère : 60-90 kg.')
  await expect(press.getByRole('button', { name: 'Poids, série 1 : vide' })).toBeVisible()
  await validate(page, 'presse-cuisses', 1).click()
  await page.getByRole('button', { name: /Essayer 60 kg/ }).click()
  await expect(press.getByRole('button', { name: 'Modifier la série 2 : 60 × 10' })).toBeVisible()
  await press.getByRole('button', { name: 'Aide : Presse à cuisses' }).click()
  await expect(page.getByRole('heading', { name: 'Bien faire' })).toBeVisible()
})

/** Vrai geste tactile, au milieu de l'écran */
async function swipe(page: Page, from: [number, number], to: [number, number]) {
  const cdp = await page.context().newCDPSession(page)
  const at = (i: number) => [{ x: from[0] + ((to[0] - from[0]) * i) / 8, y: from[1] + ((to[1] - from[1]) * i) / 8 }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test('glisser entre A, B et C, faire une express, puis reprendre l’alternance', async ({ page }) => {
  await page.goto('/')
  const title = (t: string) => page.getByRole('heading', { name: `Séance ${t}` })
  await expect(title('A')).toBeVisible()
  await expect(page.getByText('Prévue', { exact: true })).toBeVisible()
  // Rien avant A
  await swipe(page, [120, 200], [320, 205])
  await expect(title('A')).toBeVisible()
  await swipe(page, [320, 200], [120, 205])
  await expect(title('B')).toBeVisible()
  await expect(page.getByText('À la place de A')).toBeVisible()
  // Glisser en partant d'un exercice n'ouvre pas sa fiche
  await swipe(page, [320, 400], [120, 405])
  await expect(title('C')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Un geste vertical ne change rien
  await swipe(page, [200, 500], [215, 300])
  await expect(title('C')).toBeVisible()
  await page.getByRole('button', { name: 'Séance A, prévue' }).click()
  await expect(title('A')).toBeVisible()
  await page.getByRole('button', { name: 'Séance C express' }).click()
  await expect(page.locator('main li')).toHaveCount(3)

  await page.getByRole('button', { name: 'Démarrer la séance C' }).click()
  await validate(page, 'presse-cuisses', 1).click()
  await type(page, '60')
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await validate(page, 'presse-cuisses', 1).click()
  // Séance en cours : plus de choix possible sur l'accueil
  await page.goto('/#/')
  await expect(page.getByRole('button', { name: 'Reprendre la séance' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Choisir la séance' })).toHaveCount(0)
  await swipe(page, [120, 200], [320, 205])
  await expect(title('C')).toBeVisible()

  await page.getByRole('button', { name: 'Reprendre la séance' }).click()
  await page.getByRole('button', { name: 'Passer', exact: true }).click()
  await page.getByRole('button', { name: 'Toute la séance' }).click()
  await page.getByRole('button', { name: 'Terminer la séance' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Terminer la séance' }).click()
  await expect(page.getByRole('heading', { name: 'Séance C terminée' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Prochaine séance A' })).toBeVisible()
  await page.getByRole('button', { name: 'Terminé', exact: true }).click()
  await expect(title('A')).toBeVisible()
  await expect(page.getByText('Prévue', { exact: true })).toBeVisible()
})
