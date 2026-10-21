# AGENT.md — Het Wielerspel Admin

Gids voor (AI-)agents en ontwikkelaars die aan het beheerportaal van Het Wielerspel werken. Dit is de stand van de code op de
`v2`-branch. De code zelf is nog v1 (Angular 15, Ionic 6). De publieksapp staat in `../wielrenapp`, de API in `../wielrenapi`.

---

## 1. Wat is de app

Het **admin-portaal** is een Ionic/Angular-webapp waarmee de beheerders (Werner en Tom) een ronde inrichten en bijhouden:

1. Een ronde (tour) kiezen.
2. Ploegen aan de ronde koppelen.
3. Per ploeg renners toevoegen met hun waarde (de tourriders).
4. Etappes aanmaken en per etappe de top 20 invoeren.
5. De eindklassementen invoeren: algemeen, berg, punten en jongeren.
6. Scores herberekenen, de cache legen, een pushnotificatie sturen en de all-time ranking bijwerken.
7. Headlines (nieuwsberichten) beheren en controleren of de inschrijvingen compleet zijn.

De app draait alleen op het web, via Firebase Hosting (project `hetwielerspeladmin`). Capacitor is wel geconfigureerd, maar er zijn
geen native projecten.

---

## 2. Techstack

| Onderdeel | Versie |
|---|---|
| Angular | 15: NgModules, `constructor`-injectie, `*ngIf`/`*ngFor` |
| Ionic | 6 (`@ionic/angular`) |
| Data | REST-API (`environment.apiBaseUrl`) + Firebase Auth via `@angular/fire/compat` 7 |
| State | RxJS 7.5, `BehaviorSubject`s in services; geen NgRx en geen signals |
| Tests en lint | Karma + Jasmine (`ng test`), angular-eslint 14 |
| TypeScript | 4.8, `strict: true`, maar `strictPropertyInitialization: false` |

Er is geen `.nvmrc`. Angular 15 werkt niet met de nieuwste Node-versies: gebruik Node 18 als `ng serve` of `ng build` faalt.

---

## 3. Structuur

```
src/
  environments/          # apiBaseUrl + Firebase-config (prod via fileReplacements)
  theme/variables.scss   # Ionic-kleuren
  global.scss
  app/
    app.module.ts        # registreert services, TokenInterceptor, locale nl-NL en AngularFire
    app-routing.module.ts
    app.component.*      # zijmenu (ion-split-pane) met de geselecteerde tour en <app-login>
    constants/           # klassement-identifiers en Nederlandse labels
    interceptor/         # token (actief), http-error en loader (beide niet geregistreerd)
    models/              # I-interfaces: tour, team, rider, tourrider, etappe (+ classificaties), headline
    services/            # één service per API-resource
    components/          # herbruikbare onderdelen en modals, elk met een eigen NgModule
    pages/<scherm>/      # één map per scherm, lazy geladen
    folder/              # restant van de Ionic-starter, ongebruikt
```

### Schermen en routes

| Route | Pagina | Doel |
|---|---|---|
| `/tour` (standaard) | `TourPage` | Lijst van rondes; `setActive` zet de geselecteerde tour |
| `/teams` | `TeamsListPage` | Ploegen aanvinken en koppelen aan de ronde (`POST /tours/setteams`) |
| `/renners` | `RennersPage` | Per ploeg (`<app-team>`) renners zoeken en toevoegen met een waarde; nieuwe renner aanmaken |
| `/predictions-state` | `PredictionsStatePage` | Overzicht per deelnemer: is het team compleet? |
| `/etappes` | `EtappeListPage` | Etappes van de ronde; nieuwe etappe via de modal `AddEtappeComponent` |
| `/etappe-uitslag/:id` | `EtappeUitslagPage` | Top 20 van een etappe samenstellen (drag & drop), opslaan, score berekenen |
| `/klassementen` | `KlassementenPage` | Keuze van het klassement; `<app-uitslagen-grid>` doet het invoeren en opslaan |
| `/headlines` | `HeadlinesPage` | Headlines toevoegen en bewerken (inline `ion-modal`) |
| `/standen` | `StandenPage` | Beheerknoppen: scores per klassement, cache legen, notificatie, all-time ranking |
| `/login` | (wijst naar `StandenPage`) | Inloggen gebeurt in het zijmenu via `<app-login>` |

### Componenten

- `team`: één ploeg met zijn tourriders. Je kunt een renner zoeken en toevoegen met een waarde uit `valueList`
  (200 … 10), een tourrider verwijderen of bewerken.
- `edit-tourrider`: modal om de renner, de status `isOut` en `latestEtappe` van een tourrider aan te passen.
- `add-etappe`: modal voor een nieuwe etappe.
- `uitslagen-grid`: invoer van een eindklassement, dezelfde opzet als de etappe-uitslag.
- `login`: inloggen met e-mail en wachtwoord via Firebase.

---

## 4. Data en API

- **Geselecteerde ronde**: `UiService.selectedTour` is een `BehaviorSubject<ITour>`. Bij het opstarten krijgt hij de
  actieve tour (`GET /tour/active`), daarna zet `TourPage` hem. Vrijwel elk scherm luistert ernaar met
  `switchMap(tour => tour.id ? service.get…(tour.id) : of([]))`. De beginwaarde is `{ id: '' }`, controleer dus altijd op `tour.id`.
- **Auth**: `TokenInterceptor` voegt `Authorization: Bearer <Firebase ID-token>` toe als de gebruiker is ingelogd. De API
  controleert de adminrechten. Een 403 betekent dus: niet ingelogd of geen admin.
- **Endpoints** staan verspreid over de services in `services/`. De belangrijkste:

| Service | Endpoints |
|---|---|
| `TourService` | `GET /tour/active`, `GET /tours` |
| `TeamService` | `GET /teams/admin/tour/:tourId`, `GET /teams/tour/:tourId`, `POST /tours/setteams` |
| `RiderService` | `GET /riders`, `POST /riders`, `POST /tourriders` (renner aan ploeg) |
| `TourriderService` | `GET /tourriders/tour/:tourId[/team/:teamId]`, `POST`/`PUT /tourriders`, `DELETE /tourriders/:id` |
| `EtappeService` | `GET /etappes/tour/:tourId`, `POST /etappes` |
| `ClassificationsService` | `GET`/`POST /stageclassifications`, `GET`/`POST /{tour,mountain,points,youth}classifications` |
| `PredictionScoreService` | `PUT /prediction-score/{algemeen,berg,punten,jongeren}/:tourId`, `PUT /prediction-score/etappe/:tourId/:etappeId`, `PUT /participants/cache` |
| `PredictionStateService` | `GET /predictions/state/:tourId` |
| `HeadlineService` | `GET /headlines/:tourId`, `POST /headlines` |
| `NotificationService` | `POST /notification` |
| `CareerService` | `GET /prediction-score/career/updateall` |

### Volgorde na een etappe

1. Voer de top 20 in en sla op op `/etappe-uitslag/:id`.
2. Druk daar op de knop voor de score (`updatePredictionScoreEtappe`).
3. Leeg op `/standen` de cache (`PUT /participants/cache`), zodat de publieksapp de nieuwe stand toont.
4. Stuur eventueel een notificatie.

Na de laatste etappe: voer de vier eindklassementen in op `/klassementen`, bereken op `/standen` per klassement de score,
leeg de cache en werk de all-time ranking bij.

### Compleet team (`predictions-state`)

Een team is compleet bij 11 renners, 1 meesterknecht, 1 beschermde renner, 1 waterdrager en 1 joker (15 in totaal), een totale
waarde van maximaal 800, een joker met waarde 10 en een beschermde renner met dezelfde waarde als de meesterknecht.

---

## 5. Conventies

- **Nieuwe pagina**: maak hem met `ionic g page pages/<naam>` (map met `-routing.module`, `.module`, `.page.ts/html/scss/spec`) en
  voeg een lazy route toe in `app-routing.module.ts` en een menu-item in `AppComponent.appPages`.
- **Nieuw component**: elk component heeft een eigen NgModule. Importeer die in de module van de pagina die hem gebruikt.
- **Services**: één per resource, `providedIn: 'root'`, en de URL altijd als `${environment.apiBaseUrl}/…`. Een paar services
  staan ook nog in `providers` van `AppModule`. Dat is overbodig, maar onschuldig.
- **Abonnementen**: gebruik het patroon `unsubscribe = new Subject<void>()` + `takeUntil(this.unsubscribe)` en ruim op in
  `ngOnDestroy`. Herladen na een save gaat via een `fetch$ = new BehaviorSubject(true)` in `combineLatest`.
- **Feedback**: `uiService.presentToast(message, color?)` (bovenaan, standaard `tertiary`). Zoeken op rennernaam gaat
  accent-ongevoelig met `uiService.filterRiders`/`filterTourriders` (minimaal 2 tekens).
- **Modals**: `ModalController.create({ component, componentProps })` en dan `onWillDismiss()` met de rol `'save'`. Inline
  `ion-modal`s (headlines, renners) gebruiken de rol `'confirm'`.
- **Teksten** zijn Nederlands: ronde/tour, ploeg/team, renner/tourrider, etappe, klassement, waarde. Een joker heet in de API
  `linkebal` (`isLinkebal`).
- **Imports**: gebruik `src/app/...` (absolute paden), want dat doet de meeste code al.

---

## 6. Commando's

```bash
npm install
npm start               # ng serve → http://localhost:4200
npm test                # Karma/Jasmine (veel specs zijn nog de gegenereerde standaardversies)
npm run lint
npm run build           # → www/ (production is de standaardconfiguratie)
firebase deploy --only hosting   # project hetwielerspeladmin, serveert www/
```

`environment.ts` wijst nu naar de productie-API (`https://hetwielerspel.onrender.com`). Zet voor lokaal werk tegen
`../wielrenapi` de regel met `http://localhost:3000` terug. Let op: een `ng serve` tegen de productie-API werkt dus op de
echte data.

---

## 7. Bekende open punten

- `/login` laadt de `StandenPage`; inloggen gaat alleen via het zijmenu. Er is geen route-guard, dus elke pagina is open.
  Afscherming gebeurt alleen door de API.
- `HttpErrorInterceptor` en `LoaderInterceptor` zijn niet geregistreerd. `LoaderInterceptor` importeert een `LoaderService`
  die niet bestaat. Fouten van de API geven daardoor geen toast.
- `RennersPage.onWillDismiss` roept `this.setupinitNewRiderObject` aan zonder `()`, dus het formulier wordt na het opslaan niet leeggemaakt.
- `addTourriderToStageClassification` en `addTourriderToClassification` hebben een lege `if (length === 20)`: er is geen
  limiet op 20 plaatsen.
- `StandenPage.updateStand` en `updateRenners` zijn nog `todo`.
- Veel responses zijn `any`. `IPostRider` en `ITourrider` worden los gebruikt in plaats van gedeelde DTO's met de API.
- `folder/` en de starter-test in `app.component.spec.ts` (`/folder/Inbox`) zijn restanten van de Ionic-template.
- `.firebase/hosting.*.cache` staat in git. Dat bestand verandert bij elke deploy.
