# Vantage — repères pour continuer le développement

- Interface et commentaires en français. TypeScript strict. `npm test` et `npm run build` avant chaque envoi.
- `movement/` et `camera/` ne dépendent ni de React ni de Three.js : garder cette séparation.
- Invariant : aucun effet de caméra ne modifie `aimYaw` / `aimPitch` (sauf le recul). Testé dans `tests/unit/movement.test.ts`.
- Tout lissage passe par `damp` ou `Spring` (`utils/math.ts`), jamais par un facteur fixe par image.
- Un nouveau réglage se déclare dans `settings/schema.ts` (valeur par défaut et `FIELDS`) : l'interface et la validation des imports suivent.
- Les menus importent `environments/catalog`, pas `environments` : sinon Three.js revient dans le chargement initial.
- Tout écran doit rester utilisable à la manette (`hooks/useNavigation.ts`) : `data-first` pour le focus initial, `data-back` pour B, `data-scope` pour une fenêtre au premier plan.
- `?debug` dans l'URL expose `window.__engine` pour les tests.
- Pas de ressource extraite d'un jeu, pas de clé ni de donnée personnelle dans le dépôt (il est public).
