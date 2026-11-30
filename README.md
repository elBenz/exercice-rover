# Mars Rover

Des rovers sur une grille martienne, pilotables de trois façons qui partagent le même cœur métier : un scénario en ligne de commande, une scène 3D (Three.js) dans le navigateur, et un serveur MCP pour un agent IA. La scène 3D suit en direct ce que fait l'agent.

## Démarrer en deux minutes

Prérequis : Node.js 24 ou plus (le code TypeScript est exécuté directement par Node).

```bash
npm install
```

```bash
npm start
```

Le serveur écoute sur `http://localhost:3000` (port modifiable avec `PORT`). Il sert la scène 3D, l'endpoint MCP (`/mcp`) et le flux d'événements de la scène, sur un seul port et avec un seul monde en mémoire.

- **Scène 3D** : ouvrir `http://localhost:3000`. Caméra orbitale, panneau des états finaux, et une zone de texte pour coller un scénario et le lancer avec *Run*.
- **Ligne de commande** (n'a pas besoin du serveur) :

```bash
npm run rover -- examples/brief-1.txt
```

```
(4, 4, E)
(0, 4, W) LOST
```

Un scénario invalide n'est pas exécuté du tout : tous les problèmes sont listés d'un coup, avec leur ligne, et le code de sortie est non nul.

- **Vérifications** (type check, Biome, tests, build ; la même commande tourne en CI et dans le hook pre-commit) :

```bash
npm run verify
```

## Brancher un client MCP

Le serveur doit tourner (`npm start`) avant de connecter le client.

**Claude Code**

```bash
claude mcp add --transport http mars-rover http://localhost:3000/mcp
```

**Cursor** : dans `.cursor/mcp.json` (projet) ou `~/.cursor/mcp.json` (global) :

```json
{
  "mcpServers": {
    "mars-rover": { "url": "http://localhost:3000/mcp" }
  }
}
```

**Claude Desktop** : son fichier de configuration ne lance que des commandes stdio, il faut donc un pont comme `mcp-remote` (`npx mcp-remote http://localhost:3000/mcp`). **Non testé.**

**Une demande qui fonctionne** (testée depuis Claude Code, scène 3D ouverte à côté) :

> Crée une grille 4×8, ajoute un rover en (2, 3) orienté E, puis amène-le au coin nord-est sans le perdre.

Résultat : `rover-1 (4, 8, N)`, non perdu.

## Choix techniques

### Pourquoi TypeScript

- **Un seul cœur pour tous les consommateurs** : la ligne de commande, le serveur MCP et la scène 3D importent les mêmes fonctions. Aucune règle n'est réécrite à côté, et une règle Biome interdit au cœur d'importer le serveur ou la scène.
- **Le typage strict comme outil de robustesse** : orientations et commandes sont des unions fermées, coordonnées et identifiants de rover sont des types « brandés », et les erreurs sont des valeurs typées (union discriminée) plutôt que des exceptions. Le compilateur attrape les confusions avant les tests.
- **Natif pour Three.js et le SDK MCP**, tous deux écrits en TypeScript : pas de couche de traduction.

### Les quatre outils MCP

| Outil | Rôle |
|---|---|
| `create_grid(maxX, maxY)` | Crée la grille par son coin nord-est. Remplace tout le monde et le dit. |
| `add_rover(x, y, orientation)` | Pose un rover, renvoie son identifiant (`rover-1`, `rover-2`, …). |
| `send_commands(roverId, commands)` | Envoie une séquence dans la notation du brief (`LFRFF`). |
| `get_world()` | Lit les bornes et tous les rovers avec leur drapeau perdu. |

**Pourquoi ce découpage** : ce sont exactement les quatre verbes du brief (créer une grille, poser des rovers, les déplacer, connaître leur état). `send_commands` prend une chaîne entière plutôt qu'une commande par appel, parce que c'est la notation du brief et que l'agent planifie un trajet, pas un pas. Pas d'outil « lancer un scénario » ni de « dry-run » : ils dupliqueraient ce que les quatre outils font déjà.

**Ce que renvoient les réponses** : tout est pensé pour que l'agent se corrige sans appel supplémentaire.
- Les descriptions d'outils rappellent le repère (`(0, 0)` au sud-ouest, x vers l'est, y vers le nord), les bornes inclusives et ce que veut dire « perdu ».
- Chaque succès contient les bornes de la grille et l'état du rover concerné ; `send_commands` détaille ce qu'a fait chaque commande.
- Une séquence qui perd le rover est un succès : elle montre où il a été perdu et combien de commandes n'ont pas été exécutées.
- Chaque refus est une erreur d'outil qui nomme le problème, son emplacement et l'étape suivante : caractère invalide et sa position (rien n'a bougé, la chaîne est validée entière avant tout déplacement), identifiant inconnu avec la liste des identifiants existants, rover déjà perdu avec le conseil d'en ajouter un nouveau, pas de grille avec le conseil d'en créer une.

Le transport est Streamable HTTP plutôt que stdio, pour que la scène 3D et plusieurs clients partagent un seul monde (voir [ADR 0001](docs/adr/0001-mcp-over-streamable-http.md)).

### L'ambiguïté de la grille

Le brief parle d'une grille « m x n », mais son premier exemple finit en `(4, 4, E)` sur une grille `4 8` sans être perdu. La seule lecture qui reproduit la sortie attendue : `4 8` est le coin nord-est **inclus**, et une position est valide quand `0 ≤ x ≤ 4` et `0 ≤ y ≤ 8`. Les deux exemples du brief sont des tests « golden » comparés au texte exact.

Autres règles que le brief laisse ouvertes, tranchées et testées : plusieurs rovers peuvent partager une case, un rover perdu ignore les commandes restantes et ne laisse pas de trace pour les suivants, les rovers d'un scénario s'exécutent dans l'ordre du fichier, la casse et les espaces sont normalisés.

## Arbitrage

Un seul axe : **qualité et robustesse**. Typage strict et TDD sur le cœur, c'est ma façon de travailler, et cet axe sert directement le minimum demandé : le serveur MCP a besoin d'erreurs claires et explicites pour que l'agent puisse se corriger. Décidé pendant la phase de cadrage : « le minimum + qualité/robustesse, ajouter le reste à la fin s'il reste du temps ».

Volontairement écartés : planète sphérique, rendu réaliste, terrain, collisions, replay, persistance, transport stdio. Chacun ajoute de la modélisation ou du visuel sans rendre le cœur plus fiable. L'axe animation (replay, pause, vitesse) a été repoussé faute de temps, pas rejeté : chaque commande est déjà animée, pas téléportée.

**« En prod demain »** : authentification sur l'endpoint MCP, persistance du monde, logs et monitoring, déploiement.
**« Démo investisseur »** : animation plus poussée, scène 3D plus soignée, scénario scripté qui montre un agent piloter les rovers en direct.
Dans les deux cas, le cœur et ses tests resteraient les mêmes.

## La suite

Dans l'ordre où je les ajouterais : l'axe animation (replay, pause, vitesse), des boutons d'action dans la scène, les collisions entre rovers, la persistance. Rien n'a été coupé du périmètre prévu.

## Workflow IA

**Outils** : Claude Code uniquement, avec les skills de Matt Pocock.

**Découpage** :
1. Setup des skills (tracker d'issues local dans `.scratch/`, glossaire, ADR).
2. `grill-with-docs` : interrogatoire sur le brief, décisions consignées dans le [glossaire](GLOSSARY.md) et l'[ADR sur le transport MCP](docs/adr/0001-mcp-over-streamable-http.md).
3. `to-spec` puis `to-tickets` : une [spec](.scratch/mars-rover/spec.md) et [7 tickets](.scratch/mars-rover/issues/) en tranches verticales.
4. Une session `/implement` par ticket, contexte vidé entre deux, revue du diff commentée, push par ticket.
5. `/retro` sur l'ensemble des logs de session à la fin.

**Ce qui a marché** : le cadrage a tranché l'ambiguïté de la grille et la politique d'erreur (une séquence partiellement fausse est refusée en entier) avant la première ligne de code ; les tickets se sont enchaînés sans retour en arrière.

**Ce qui a mal tourné** :
- Les outils MCP ne pouvaient pas être testés dans la session qui a construit le serveur (Claude Code charge les serveurs MCP au démarrage de la session) : la vérification s'est faite depuis une nouvelle session.
- La revue indépendante a été sautée sur la plupart des tickets. Quand elle a tourné (ticket 04, scène 3D), elle a trouvé 8 problèmes, tous corrigés avant le push.

**Corrigé à la main** : rien. J'ai relu chaque diff avant de pousser.

## Règles données à l'agent

- [`CLAUDE.md`](CLAUDE.md) : où trouver la spec, l'API publique du cœur, le tracker, le glossaire, et les règles de travail ci-dessous.
- [`CODING_STANDARDS.md`](CODING_STANDARDS.md) : les règles de jugement, lues pendant la revue (les règles métier vivent uniquement dans le cœur, les noms suivent le glossaire).
- Ce qui est mécanique est vérifié par un outil plutôt que demandé à l'agent : le cœur n'importe jamais le serveur ni la scène (règle Biome, en CI).

**Erreurs répétées**, trouvées par `/retro` sur les 13 logs de session, et la règle écrite pour chacune :

1. **Erreurs de type découvertes tard, quatre fois.** Vitest ne vérifie pas les types : les tests passaient au vert pendant que `tsc` échouait, et chaque session improvisait sa propre chaîne de commandes. → La règle est devenue une vérification déterministe : un seul script `npm run verify` (type check, Biome, tests, build), appelé par la CI et par un hook pre-commit Husky.
2. **L'agent relisait son propre travail.** Sur 5 tickets sur 6, il a sauté la revue indépendante parce que « le diff est petit ». Le seul ticket relu par des sous-agents indépendants (04) a remonté 8 vrais problèmes. → La revue tourne toujours en deux sous-agents parallèles, quelle que soit la taille du diff.
3. **Modifications de fichiers par remplacement de chaînes en Python via Bash**, qui échouent silencieusement quand rien ne correspond. → Les fichiers se modifient uniquement avec les outils Edit et Write.

## Historique des prompts

Les transcriptions de toutes les sessions sont dans [`docs/transcripts/`](docs/transcripts/), et chaque ticket correspond à un commit.
