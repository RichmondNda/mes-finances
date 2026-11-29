# Démarrer avec Claude Code sur le VPS

## 1. Préparer le dépôt

```bash
# sur le VPS (ou en local, puis git push)
mkdir mes-finances && cd mes-finances
git init
# décompresser le kit ici : CLAUDE.md, docs/, design-system/, maquettes/ doivent être à la racine
git add . && git commit -m "chore: kit de démarrage (spécification, design system, maquettes)"
```

Claude Code lit automatiquement `CLAUDE.md` à la racine du projet : il connaîtra la stack, les règles et le plan.

## 2. Lancer Claude Code

```bash
cd mes-finances
claude
```

Les trois skills du projet (dans `.claude/skills/`) sont chargées automatiquement. Ajoutez, une fois pour toutes, les skills d'exemple d'Anthropic, pour disposer de `webapp-testing` (tests Playwright) :

```
/plugin marketplace add anthropics/skills
/plugin install example-skills@anthropic-agent-skills
```

## 3. Premier message à lui envoyer

> Lis CLAUDE.md, puis docs/cahier-des-charges.md, docs/etapes.md, design-system/README.md et maquettes/LISEZMOI.md. Résume-moi en dix lignes ce que tu as compris et pose-moi les questions qui te bloquent. Ensuite, réalise uniquement l'étape 1 de docs/etapes.md, lance les tests et arrête-toi pour que je valide.

Puis, à chaque validation :

> Étape validée. Passe à l'étape suivante de docs/etapes.md, en respectant les critères d'acceptation, et arrête-toi à la fin.

## 4. Conseils

- **Une étape à la fois** : c'est plus fiable qu'un « code toute l'application ».
- Pour un écran, donnez-lui la maquette en référence : « Fais l'écran Budget conforme à maquettes/Budget.dc.html ».
- À l'étape 9, déposez votre vrai fichier Excel dans le projet (sans le committer : ajoutez-le à `.gitignore`) pour tester l'import.
- À l'étape 10, Claude Code prépare le `Dockerfile` ; c'est vous qui créez l'application dans Dokploy (dépôt Git, volume `pb_data`, domaine) et qui saisissez les secrets (S3, mot de passe d'administration).
- Si l'interface s'éloigne du design, rappelez-lui la règle : « Utilise uniquement les classes et variables du design system. »
