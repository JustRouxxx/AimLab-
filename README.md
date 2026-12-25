# VANTAGE — Aim Trainer 3D

Un entraîneur de visée à la première personne, dans le navigateur. Déplacements rapides, caméra précise, quatre lieux en 3D, sept modes et des statistiques calculées sur vos vraies sessions. Fonctionne sur PC, **Xbox Series S/X** et mobile, sans installation.

**Jouer : https://justrouxxx.github.io/AimLab-/**

![Accueil](docs/screenshots/accueil.jpg)

| | |
|---|---|
| ![Cibles en ville](docs/screenshots/jeu-cibles.jpg) | ![Visée](docs/screenshots/anim-visee.jpg) |
| ![Glissade](docs/screenshots/anim-glissade.jpg) | ![Armurerie](docs/screenshots/armurerie.jpg) |

Les chiffres visibles sur les captures de menus sont des données de démonstration.

## Jouer sur Xbox

1. Ouvrez **Microsoft Edge** sur la console.
2. Allez sur `https://justrouxxx.github.io/AimLab-/` et ajoutez la page aux favoris.
3. Naviguez à la croix, validez avec **A**, revenez avec **B**, changez d'onglet avec **LB/RB**.

Au démarrage, l'application désactive le curseur émulé par la console et lit directement la manette. La qualité est réglée sur *Medium* avec résolution adaptative ; montez en *High* dans Réglages > Graphismes si l'image reste fluide.

## Commandes

| Action | Clavier et souris | Manette |
|---|---|---|
| Se déplacer / viser | ZQSD ou WASD / souris | Sticks |
| Sprint | Maj | L3 |
| Sprint tactique | Maj, deux appuis | L3, deux appuis |
| S'accroupir, glisser en sprint | C ou Ctrl | B |
| Sauter, annuler la glissade | Espace | A |
| Tirer / viser | Clic gauche / droit | RT / LT |
| Recharger | R | X |
| Marcher | V | Stick à mi-course |
| Pause | Échap | Menu |

ZQSD et WASD fonctionnent sans réglage : l'application lit la position des touches. Évitez Ctrl + Z/W dans un onglet classique (raccourci du navigateur) : utilisez **C** ou le plein écran.

## Modes

| Mode | Ce qui rapporte |
|---|---|
| Flick Shots | 100 par cible, plus vitesse (0–100) et centrage (0–50). Raté : −25 |
| Tracking | 100 par seconde sur la cible, jusqu'au double après 3 s sans la perdre |
| Target Switching | 10 par impact, prime selon le temps de transfert, 150 par vague |
| Micro Adjustments | Comme Flick, centrage doublé. Raté : −50 |
| Reaction Time | 1000 à 150 ms, 100 à 600 ms. Tir anticipé : −200 |
| Movement Tracking | Suivi, bonus par tir au but, trajectoire changée toutes les 5 s |
| Custom Training | Nombre, taille, vitesse, distance, durée, trajectoire, apparition, résistance |

**Exploration libre** permet de tester déplacements et caméra sans entraînement. « Réglages en direct », dans la pause, modifie tout sans relancer.

## Sensibilité

```
rotation (°) = counts de la souris × yaw du jeu × sensibilité
```

L'application utilise le yaw de Call of Duty (0,0066) : recopiez votre sensibilité MW3 PC telle quelle. Un convertisseur gère Overwatch 2, CS2, Apex, VALORANT et Fortnite.

| Jeu | Yaw (°/count) |
|---|---|
| Call of Duty, Overwatch 2 | 0,0066 |
| CS2, Apex Legends | 0,022 |
| VALORANT | 0,07 |
| Fortnite (%) | 0,005555 |

- **cm/360°** = 360 / (sensibilité × yaw) / DPI × 2,54
- **ADS relative** divise la sensibilité par le zoom de l'optique, pour garder le même ressenti.
- La capture demande le mouvement brut, sans accélération système, quand le navigateur le permet.
- Si le ressenti diffère de votre jeu (mise à l'échelle de l'écran, par exemple), corrigez avec « Vitesse du curseur ».
- L'échelle du stick (1–20) est propre à l'application : elle ne reproduit pas à l'identique celle de MW3.

## Mouvement et caméra

Les vitesses, l'accélération et le saut sont **calibrés au ressenti**. L'éditeur ne publie pas les chiffres exacts de MW3 ; tout se règle dans Réglages > Déplacement.

- Physique à pas fixe (120 Hz) puis interpolée : même trajectoire à 30 ou 240 images/s.
- Glissade annulable au saut, sprint tactique avec endurance, mémoire d'appui de saut.
- **Les effets de caméra ne changent jamais la direction visée.** Balancement, inclinaison et flexion déplacent l'œil ou font rouler l'image autour du viseur. Seul le recul, réglable jusqu'à 0, agit sur la visée. Un test automatique le garantit.

## Développement

```bash
npm install
npm run dev        # développement
npm test           # tests unitaires
npm run build      # vérification des types et compilation
npm run e2e        # parcours réels dans Chromium (après un build ; nécessite Playwright)
```

| Dossier | Rôle |
|---|---|
| `movement/` | Physique du joueur et collisions, sans Three.js |
| `camera/` | Caméra première personne, indépendante du déplacement |
| `controls/` | Souris, clavier, manette, tactile, sensibilité |
| `weapons/` | Statistiques, logique et modèles 3D des armes |
| `environments/` | Décors, textures générées, lumière précalculée |
| `targets/`, `game-modes/` | Cibles, règles et scores |
| `scenes/` | Boucle de jeu, effets, qualité graphique |
| `statistics/` | Sessions, comparaisons, progression |
| `settings/`, `stores/`, `services/` | Réglages validés, états persistés, son, sauvegardes |
| `pages/`, `components/`, `hooks/` | Interface React |

**Choix techniques.** Three.js est piloté directement, sans React Three Fiber : la boucle de jeu ne passe jamais par React, ce qui compte sur console. Armes, textures et sons sont générés par le code : aucune ressource tierce, aucun fichier tiré d'un jeu. Les noms d'armes sont originaux.

Ajouter un décor : un fichier dans `environments/`, puis une ligne dans `catalog.ts`. Ajouter un mode : une classe `GameMode` et une entrée dans `game-modes/index.ts`.

## Données

Tout reste dans le navigateur (`localStorage`). Réglages > Données exporte et importe un fichier JSON : c'est la façon de passer d'un appareil à l'autre. Ce format versionné (`services/backup.ts`) est prévu pour une future synchronisation par compte, **qui n'existe pas encore**.

## Déploiement

Chaque envoi sur la branche suivie lance les tests, compile et publie sur GitHub Pages (`.github/workflows/deploy.yml`).

---

Projet personnel, sans lien avec Activision. Call of Duty et Modern Warfare sont des marques de leurs propriétaires.
