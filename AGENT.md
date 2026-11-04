# AGENT.md — Het Wielerspel Admin v2

Gids voor (AI-)agents en ontwikkelaars die aan het beheerportaal werken. v2 is een herbouw. v1 (Angular 15, Ionic 6) staat als
naslag in `legacy/`. Die map staat niet in git, maar wel in de historie vóór v2.

Design: canvas [Het Wielerspel Admin – Ronde klaarzetten](https://claude.ai/artifact/816BX5cao4xzr21j6yjfQ3).
De publieksapp staat in `../wielrenapp`, de API in `../wielrenapi`. Elke repo is zelfstandig: er is geen gedeelde library.

---

## 1. Wat is de app

Het **admin-portaal** van Het Wielerspel. Het doel is **een ronde zo snel mogelijk klaarzetten** en tijdens de ronde de
uitslagen verwerken. Het draait alleen als website, voor de laptop, via Firebase Hosting (project `hetwielerspeladmin`).

**Klaarzetten** gaat in vijf stappen. `SetupStore` berekent per stap of hij klaar is en wat er nog ontbreekt.

| Stap | Route | Snelheidswinst |
|---|---|---|
| 1. Ronde | `/ronde` | Aanmaken of bewerken, deadline zetten, inschrijving openen (`PATCH /tours/:id`) |
| 2. Ploegen | `/ploegen` | Kaartenraster, zoeken en filter, "Zelfde als vorige ronde" |
| 3. Renners en waardes | `/renners` | Startlijst plakken, waarde met één toets, selecties en waardes overnemen |
| 4. Etappes | `/etappes` | Generator (start, aantal, rustdagen), namen plakken als kolom, type per etappe |
| 5. Inschrijving | `/ronde` | Ronde actief zetten (zet de andere uit), headline via `/headlines` |

**Tijdens de ronde:**
- `/uitslag/:etappeId`: top 20 met het toetsenbord. **Publiceren** doet in één keer: opslaan, wachten tot alles is
  weggeschreven, punten berekenen, cache legen en (optioneel) een notificatie sturen.
- `/klassementen`: de vier eindklassementen.
- `/deelnemers`: compleet of incompleet.
- `/headlines`
- `/beheer`: losse acties.

---

## 2. Techstack

| Onderdeel | Versie |
|---|---|
| Angular | 22.2: standalone, zoneless, signals, `rxResource`, `linkedSignal`, `input()`/`model()`, `@if`/`@for` |
| UI | **Geen Ionic.** Gewone Angular, `@angular/cdk` drag-drop |
| Data | REST-API (`environment.apiBaseUrl`) + Firebase Auth (JS SDK 13, alleen auth) |
| Fonts | Barlow en Barlow Condensed via `@fontsource` |
| Tests en lint | Vitest (`ng test`), angular-eslint |
| Node | 24 (zie `.nvmrc`) |

De versies staan exact vastgepind (`.npmrc` met `save-exact=true`) en volgen `../wielrenapp`.

---

## 3. Structuur

```
src/
  styles.scss            # tokens + ui (uit wielrenapp) + admin
  theme/
    tokens.scss, ui.scss # GEKOPIEERD uit wielrenapp: --hws-* tokens en .hws-* klassen
    admin.scss           # desktop: .adm-page, .adm-card, .adm-btn, .adm-table, .adm-pills, .adm-split, ...
  environments/          # apiBaseUrl + Firebase-config (prod via fileReplacements)
  app/
    app.ts               # router-outlet + toasts
    app.routes.ts        # /login, daarna alles onder Shell met adminGuard
    core/                # api.service (ALLE endpoints), models, auth.service (+isAdmin), auth.interceptor,
                         # admin.guard, firebase, toast.service (+errorMessage)
    data/                # tour.store (gekozen ronde, ploegen+renners, etappes, headlines), setup.store (stappen)
    lib/                 # pure logica + specs: batch, rider-match, startlist-parser, stage-generator, publish
    shared/              # shell (zijmenu), ranking-editor (top-N invoer), ui/ (icon, flag, logo: gekopieerd)
    pages/<scherm>/      # één map per scherm, lazy geladen
public/                  # flags/ (uit wielrenapp), favicon
legacy/                  # v1, alleen naslag (gitignored)
```

---

## 4. Conventies

- **State**: een `@Injectable({ providedIn: 'root' })` store met `rxResource`, reactief op `tourId`. Na een wijziging
  `store.x.reload()`. Een optimistische update gaat via `resource.value.update()` (zie `RennersPage.setValue`).
- **Formulieren**: de app is zoneless. Een formulier dat in code gevuld wordt, is daarom een `signal`/`linkedSignal`
  met `[(ngModel)]="form().veld"`. Een gewone property ververst de view niet.
- **API**: alle endpoints staan in `core/api.service.ts`. Het token komt er via `authInterceptor` bij. Bulkacties lopen
  via `runLimited` (max. 5 tegelijk), zodat Render niet overspoeld wordt.
- **Spelregels**: `RIDER_VALUES` (200…10), `RIDERS_PER_TEAM` (8) en `STAGES_PER_TOUR` (21) staan in
  `data/setup.store.ts`. De regels voor een compleet team staan in `pages/deelnemers` (`isComplete`).
- **Componenten**: `OnPush`, `inject()`, `input()`. Bestandsnamen zonder `.component`. Pagina's hebben het prefix `app-`,
  de gekopieerde UI-bouwstenen `hws-`.
- **Styling**: gebruik eerst `.adm-*` (admin.scss) en `.hws-*` (ui.scss) met de tokens. Geen hardcoded kleuren als er een
  token voor bestaat. Wijzigingen aan `tokens.scss`/`ui.scss` neem je over uit wielrenapp, niet andersom.
- **Toetsenbord**: renners `/` (zoeken), `J`/`K` (ploeg), `1–9 0 -` (waarde), `↓`. In de uitslag Enter (toevoegen),
  Alt + `↑`/`↓` (verplaatsen) en Delete. Globale sneltoetsen negeren getypte tekst in velden (`isTyping`).
- **Teksten** zijn Nederlands. Een joker heet in de API `linkebal`.

---

## 5. Commando's

```bash
nvm use                 # Node 24
npm install
npm start               # ng serve → http://localhost:4200
npm test                # Vitest
npm run lint
npm run build           # → www/
npm run deploy          # build + firebase deploy --only hosting
```

**Omgevingen:** `ng serve` (en `npm start`, de development-build) gebruikt `environment.ts`: de **lokale API**
(`http://localhost:3000`, `../wielrenapi` met `.env.local`) en het **Firebase-testproject** `wielerspel-test`. Alleen
`ng build` (production), `cap:sync` en de deploy gebruiken `environment.prod.ts` en dus productie.
**Acc** (online testen): `npm run deploy:acc` bouwt met `environment.acc.ts` (acc-API `https://wielrenapi.onrender.com`
en `wielerspel-test`) naar `www-acc`, controleert met `scripts/check-acc-build.mjs` dat er geen productie in zit, en
zet het op `https://wielerspel-test-admin.web.app` (`firebase.acc.json`). Zie `wielrenapi/docs/acc.md`.
Testaccounts: zie `../wielrenapi/README.md`. `--configuration test` bestaat nog als alias van development.

---

## 6. API-afhankelijkheden (`../wielrenapi`, branch `v2-admin`)

Nodig voor v2, niet aanwezig in de oude API:
- `PATCH /etappes/:id` en een optioneel `type` bij `POST /etappes`. Zonder dat verwijdert de whitelist van de
  ValidationPipe `type` en `id`.
- `PATCH /tours/:id` (deadline, isActive, hasEnded). `isActive: true` zet de andere tours uit.
- `AdminMiddleware` (custom claim `admin`) op alle beheer-schrijfroutes.

Eigenaardigheden waar de admin omheen werkt:
- `POST /stageclassifications` antwoordt voordat alle regels zijn weggeschreven (`forEach(async…)`).
  `lib/publish.ts` pollt daarom tot het aantal klopt, en pas dan worden de punten berekend.
- `POST /tourriders` vraagt een `waarde`. Een renner zonder waarde krijgt `0` en telt als "zonder waarde".
- `GET /teams/tour/:id` levert de renners per ploeg, maar zonder `latestEtappe`. Uitgevallen renners worden daarom voor de
  hele ronde getoond.

---

## 7. Bekende open punten

- De flows zijn nog niet end-to-end getest tegen een lokale API met database. De pure logica heeft unit tests.
- "Alle WorldTeams aan" uit het design kan niet: `Team` heeft geen categorie.
- `AddFireBaseUserToRequest` in de API roept bij een ontbrekend token geen `next()` aan, waardoor zo'n request blijft hangen.
- Etappetype wordt alleen opgeslagen; de app gebruikt het (nog) niet.
