# swimline-data

Fabrique chaque jour le fichier de données de l'application SwimLine.

- `scripts/parse.mjs` lit la page Wikipédia des records du monde (licence CC BY-SA : l'application doit afficher « Source : Wikipédia »).
- `scripts/build.mjs` écrit `docs/v1/bundle`, le fichier lu par l'application. Il refuse tout résultat suspect.
- `.github/workflows/update.yml` le lance chaque jour et ouvre une « pull request » : rien n'est publié sans ton clic sur « Merge ».
- `data/base.json` : nageurs et calendrier, écrits à la main.
- `news` et `results` restent vides tant qu'aucun accord de média ou source de résultats n'est en place.

Test : `npm install && npm test`.
Limite connue : le programme n'a pas pu être essayé sur la vraie page Wikipédia depuis l'environnement où il a été écrit, seulement sur un faux tableau. Le premier lancement sur GitHub le vérifie.
