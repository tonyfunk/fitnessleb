# Antraîne

Web app personnelle de suivi de musculation : programme de 12 semaines, 100 % hors ligne, sans compte ni serveur. Les données restent dans le navigateur du téléphone (IndexedDB).

Les séances A et B alternent. Sur l'accueil, glisser le bandeau permet d'en choisir une autre, dont C, une express d'environ 30 min hors alternance. Toute séance terminée compte dans les 36.

L'onglet Journal réunit alimentation, protéines, pas, séance du jour, poids et sommeil. La liste d'aliments est embarquée, et on peut en créer d'après une étiquette.

## Lancer en local

Node 22 ou plus récent.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests unitaires
npx playwright install chromium   # une seule fois
npm run test:e2e   # build + tests de bout en bout
npm run build      # version de production dans dist/
```

Le mode hors ligne ne fonctionne qu'avec la version de production : `npm run build && npm run preview`.

## Déployer gratuitement en HTTPS

HTTPS est obligatoire pour installer l'app et l'utiliser hors ligne.

**Cloudflare Workers** (redéploie à chaque push, accepte un dépôt privé) : dans « Workers & Pages », importe le dépôt GitHub, puis vérifie :

- nom du projet : `fitnessleb`, comme dans `wrangler.jsonc`
- branche de production : celle qui contient le code
- commande de build : vide, `wrangler.jsonc` s'en charge
- commande de déploiement : `npx wrangler deploy` (valeur par défaut)

**Netlify Drop** (sans Git) : lance `npm run build`, puis dépose le dossier `dist` sur <https://app.netlify.com/drop>, en étant connecté pour conserver le site.

> **Garde toujours la même adresse.** Les données sont liées à l'URL : si elle change, exporte d'abord en JSON depuis l'ancienne, puis importe dans la nouvelle.

## Installer sur le téléphone

**iPhone** : ouvre l'adresse dans Safari, Partager, « Sur l'écran d'accueil », puis Ajouter. Fais-le **avant ta première saisie** : l'app installée ne partage pas ses données avec Safari.

**Android** : ouvre l'adresse dans Chrome, menu ⋮, « Ajouter à l'écran d'accueil » ou « Installer l'application ».

Ouvre l'app une première fois avec du réseau ; ensuite elle fonctionne hors ligne.

## Sauvegarder

Réglages, « Exporter tout (JSON) ». Sur iPhone, choisis « Enregistrer dans Fichiers » (iCloud Drive, par exemple). Supprimer l'app ou effacer les données du site supprime tout ce qui n'a pas été exporté.

## Limites sur iPhone

- Pas de vibration : Safari ne la propose pas.
- Pas de sonnerie quand l'écran est verrouillé. Le chrono reste juste au déverrouillage, et l'écran reste allumé pendant la séance si iOS l'autorise.
- Le mode silencieux peut couper le son du chrono.
- L'icône d'une app déjà installée ne change en général pas toute seule. Pour la renouveler : exporte en JSON, supprime l'app, réinstalle-la, puis importe. **La suppression efface les données.**

## Crédits

Les croquis de `public/croquis/` sont de Bryl Lim ([Workout Guide](https://www.npmjs.com/package/@bryllim/workout-guide)), en partie d'après [Everkinetic](https://github.com/everkinetic/data), sous licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr). Ils ont été recolorés et recadrés, et les muscles sollicités ajoutés en rouge. Ces versions modifiées gardent la même licence.

Les polices [Anybody](https://fontsource.org/fonts/anybody) et [Archivo](https://fontsource.org/fonts/archivo) sont sous licence SIL Open Font License.

Les valeurs nutritionnelles (`src/data/ciqual.json`) viennent de la [table Ciqual 2025](https://doi.org/10.5281/zenodo.17550133) de l'Anses, sous licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr). Modifications : valeurs arrondies, 143 aliments sans kcal retirés, certains noms raccourcis et portions usuelles ajoutées.

## Organisation du code

- `src/domain/` : fonctions pures (programme, progression, statistiques, sauvegarde), sans interface
- `src/db/` : base Dexie et écritures
- `src/ui/`, `src/screens/` : composants et écrans
- `tests/`, `e2e/` : tests unitaires et de bout en bout
