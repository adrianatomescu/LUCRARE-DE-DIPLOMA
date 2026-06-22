# CoreShield – Security Automation Engine

CoreShield este un prototip de platformă **SOAR** (Security Orchestration, Automation and Response) realizat pentru o lucrare de licență. Aplicația simulează activitatea unei echipe SOC din domeniul bancar: primește și clasifică alerte, le atribuie automat persoanelor potrivite, oferă fluxuri de investigare și remediere, păstrează istoricul operațional și actualizează dashboard-urile tuturor rolurilor.

Platforma combină o interfață React, un backend FastAPI, un model Random Forest, PostgreSQL și Redis. Acțiunile asupra infrastructurii – blocare IP, izolare, patch, reguli firewall sau hardening – sunt **simulate**. Ele modifică starea aplicației și sunt înregistrate în baza de date, dar nu operează asupra unui firewall, EDR sau Active Directory real.

## Cuprins

- [Funcționalități principale](#funcționalități-principale)
- [Arhitectură](#arhitectură)
- [Pornire rapidă](#pornire-rapidă)
- [Autentificare și securitate](#autentificare-și-securitate)
- [Roluri și permisiuni](#roluri-și-permisiuni)
- [Fluxul alertelor](#fluxul-alertelor)
- [Clasificare ML și automatizare SOAR](#clasificare-ml-și-automatizare-soar)
- [Fluxuri interactive de rezolvare](#fluxuri-interactive-de-rezolvare)
- [Dashboard-uri și sincronizare](#dashboard-uri-și-sincronizare)
- [Redis și notificări](#redis-și-notificări)
- [Baza de date](#baza-de-date)
- [API](#api)
- [Configurare](#configurare)
- [Dezvoltare și testare](#dezvoltare-și-testare)
- [Limitările prototipului](#limitările-prototipului)

## Funcționalități principale

- autentificare cu **username sau email**;
- validarea adreselor de email și respingerea domeniilor invalide;
- autentificare în doi pași prin **Google Authenticator/TOTP**;
- configurare TOTP la prima autentificare prin QR sau cheie manuală;
- control al accesului pentru cinci roluri;
- dashboard-uri separate pentru administrator, analist și manager;
- clasificarea alertelor printr-un model Random Forest;
- scor de risc și nivel `LOW`, `MEDIUM`, `HIGH` sau `CRITICAL`;
- automatizarea atribuirii către analist sau inginer;
- cozi personale de lucru și prioritizare a alertelor critice;
- clopoțel animat și contor pentru alertele noi ale analistului;
- flux SOC: investigare, acțiuni de răspuns, categorie de rezoluție și notițe finale;
- flux tehnic pentru Security Engineer;
- istoric comun al alertelor rezolvate;
- audit trail pentru toate acțiunile importante;
- notificări pentru manager și pentru conturile bancare afectate;
- rapoarte persistente, grafice și exporturi CSV/Markdown;
- vizualizarea read-only a tabelelor bazei de date de către administrator;
- actualizare automată a listelor și dashboard-urilor;
- monitorizarea stării Backend, PostgreSQL, Redis și ML API;
- pornire completă prin Docker Compose.

## Arhitectură

```text
┌─────────────────────────────────────────────────────────────────┐
│ React + TypeScript + Vite                                      │
│ interfață pe roluri, dashboard-uri, cozi, grafice, workflow    │
└──────────────────────────────┬──────────────────────────────────┘
                               │ REST / JSON
┌──────────────────────────────▼──────────────────────────────────┐
│ FastAPI + SQLAlchemy                                           │
│ autentificare, RBAC, orchestration, workflow, audit, rapoarte  │
└───────────────┬──────────────────┬──────────────────┬───────────┘
                │                  │                  │
       ┌────────▼────────┐ ┌───────▼──────┐ ┌────────▼─────────┐
       │ PostgreSQL      │ │ Redis        │ │ ML API           │
       │ date persistente│ │ cache/pub-sub│ │ Random Forest    │
       └─────────────────┘ └──────────────┘ └──────────────────┘
```

### Structura proiectului

```text
coreshield/
├── backend/                 API FastAPI, modele, scheme și servicii
│   ├── app/api/routes/      endpoint-uri REST
│   ├── app/core/            securitate, Redis, automatizare, email
│   ├── app/db/              conexiune, inițializare și seed
│   ├── app/models/          modele SQLAlchemy
│   ├── app/schemas/         validare Pydantic
│   └── tests/               teste API și workflow
├── frontend/                aplicația React
│   └── src/
│       ├── api/             clientul API
│       ├── components/      layout, grafice și componente UI
│       └── pages/           pagini grupate pe roluri
├── ml/                      dataset, model, predicție și evaluare
├── docker-compose.yml       orchestrarea serviciilor
├── start.sh                 pornire și deschidere automată
├── stop.sh                  oprirea serviciilor
└── .env                     configurarea mediului
```

### Tehnologii

| Zonă | Tehnologii |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Recharts, Framer Motion, Lucide |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy |
| Securitate | JWT, bcrypt, Google Authenticator/TOTP, Fernet |
| ML | scikit-learn, pandas, NumPy, joblib |
| Persistență | PostgreSQL 16; fallback local SQLite |
| Mesagerie | Redis 7 Pub/Sub |
| Infrastructură | Docker, Docker Compose, nginx, pgAdmin |

### Servicii și porturi

| Serviciu | Port | Rol |
|---|---:|---|
| Frontend | `3000` | interfața web servită prin nginx |
| Backend API | `8000` | API-ul CoreShield și Swagger UI |
| ML API | `8001` | predicție și informații despre model |
| PostgreSQL | `5432` | baza de date principală |
| Redis | `6379` | blacklist, rate limiting și Pub/Sub |
| pgAdmin | `5050` | administrarea vizuală a PostgreSQL |

## Pornire rapidă

### Cerințe

- Docker Desktop pornit;
- porturile `3000`, `8000`, `8001`, `5432`, `5050` și `6379` libere;
- Google Authenticator sau altă aplicație TOTP instalată pe telefon.

### Pornire recomandată

```bash
cd coreshield
./start.sh
```

Scriptul construiește toate imaginile, pornește serviciile, așteaptă frontend-ul și deschide `http://localhost:3000`.

Pornire manuală:

```bash
docker compose up --build -d
```

Oprire:

```bash
./stop.sh
```

Loguri:

```bash
docker compose logs -f
docker compose logs -f backend
docker compose logs -f ml
```

### Adrese utile

- aplicație: [http://localhost:3000](http://localhost:3000)
- documentație Backend API: [http://localhost:8000/docs](http://localhost:8000/docs)
- documentație ML API: [http://localhost:8001/docs](http://localhost:8001/docs)
- pgAdmin: [http://localhost:5050](http://localhost:5050)

### Conturi demo

| Rol | Username | Parolă |
|---|---|---|
| Administrator | `admin` | `Admin1234!` |
| Security Analyst | `analyst` | `Analyst1234!` |
| Security Engineer | `engineer` | `Engineer1234!` |
| Manager | `manager` | `Manager1234!` |
| Auditor | `auditor` | `Auditor1234!` |

Autentificarea poate folosi și emailul individual din tabela `users`. La prima conectare a fiecărui cont apare configurarea Google Authenticator. În configurația demo, câmpul `two_factor_email` poate fi suprascris pentru toate conturile prin `TWO_FACTOR_OVERRIDE_EMAIL`.

Seed-ul inițial mai conține:

- 25 de conturi bancare cu IBAN românesc;
- profiluri de risc și tipuri diferite de cont;
- alerte din toate clasele de risc;
- praguri și reguli de clasificare;
- notificări cu status `PENDING`, `SENT` și `FAILED`.

## Autentificare și securitate

### Username sau email

Endpoint-ul de login acceptă username-ul sau emailul individual. Emailurile sunt normalizate și validate cu Pydantic. Sunt acceptate doar adrese cu domeniu public și TLD valid, de exemplu `utilizator@domeniu.ro` sau `utilizator@domeniu.com`.

Coloana `email` rămâne unică și poate fi folosită pentru login. Coloana `two_factor_email` este separată și poate avea aceeași valoare pentru mai multe conturi.

### Google Authenticator/TOTP

Fluxul de autentificare are două etape:

1. utilizatorul introduce username/email, parola și rolul;
2. backend-ul validează credențialele și creează o provocare temporară;
3. la prima autentificare se generează un secret TOTP;
4. frontend-ul afișează un QR generat local, fără a trimite secretul unui serviciu extern;
5. utilizatorul scanează QR-ul în Google Authenticator;
6. codul curent de șase cifre confirmă asocierea;
7. JWT-ul este emis doar după verificarea codului.

Secretul TOTP este criptat în baza de date cu Fernet, folosind o cheie derivată din `SECRET_KEY`. Codul se schimbă la fiecare 30 de secunde. Backend-ul acceptă o fereastră redusă de timp pentru diferențe mici între ceasul telefonului și cel al serverului.

Provocările de login:

- expiră după 10 minute implicit;
- sunt utilizabile o singură dată;
- sunt identificate prin hash, nu prin tokenul în clar;
- sunt blocate după cinci coduri incorecte.

### JWT și logout

După TOTP, backend-ul emite un JWT cu ID-ul și rolul utilizatorului. La logout, tokenul este introdus în blacklist-ul Redis cu un TTL egal cu timpul rămas până la expirare. Orice request autentificat verifică blacklist-ul.

### Rate limiting

Redis numără încercările de login pentru fiecare IP:

- maximum cinci încercări în 60 de secunde;
- depășirea limitei returnează HTTP `429`;
- se creează automat o alertă `failed_login` cu severitate ridicată;
- un login reușit resetează contorul.

### Crearea conturilor

Crearea unui utilizator nou este confirmată de un administrator. Administratorul trece prin același flux TOTP înainte ca noul cont să fie adăugat. Doar administratorul poate crea, modifica, activa, dezactiva sau șterge utilizatori din aplicație.

## Roluri și permisiuni

### Matrice de acces

| Funcționalitate | Admin | Analist | Inginer | Manager | Auditor |
|---|:---:|:---:|:---:|:---:|:---:|
| Dashboard general | ✓ |  |  |  |  |
| Dashboard SOC personal |  | ✓ |  |  |  |
| Dashboard managerial | ✓ |  |  | ✓ |  |
| Creare manuală alertă | ✓ |  |  |  |  |
| Investigare/rezolvare SOC | ✓ | ✓ | ✓ |  |  |
| Remediere tehnică | ✓ |  | ✓ |  |  |
| Istoric alerte rezolvate | ✓ | propriu | ✓ |  | read-only |
| Gestionare praguri/reguli | ✓ |  | ✓ |  |  |
| Conturi bancare | ✓ | context alertă | context alertă | statistici | read-only indirect |
| Utilizatori | ✓ |  |  |  |  |
| Rapoarte persistente | ✓ |  |  | ✓ | ✓ |
| Audit și export CSV | ✓ |  |  |  | ✓ |
| Stare servicii/DB viewer | ✓ |  |  |  |  |

### Administrator

Administratorul are vedere globală asupra platformei:

- dashboard general cu KPI, distribuții și gauge de postură;
- tabel cu cele mai recent modificate alerte;
- creare manuală de alerte;
- acces la istoricul alertelor rezolvate;
- gestionarea utilizatorilor, rolurilor, parolelor, statusului activ și emailurilor;
- vizualizarea emailului individual și a adresei `two_factor_email`;
- gestionarea conturilor bancare;
- generarea unei alerte demo direct pentru un cont bancar;
- vizualizarea și retrimiterea notificărilor eșuate;
- monitorizarea serviciilor Backend, ML, Redis și PostgreSQL;
- vizualizator read-only pentru tabelele bazei de date;
- acces la pragurile și regulile tehnice prin rutele comune;

### Security Analyst

Analistul lucrează într-o coadă personală:

- vede doar alertele atribuite lui;
- alertele `CRITICAL` și `HIGH` sunt afișate primele;
- alertele noi apar cu fundal roșu și etichetă „Nouă”;
- clopoțelul din Sidebar verifică alertele noi la fiecare trei secunde;
- deschiderea unei alerte o marchează drept văzută;
- lista separă „Alerte active” de „Istoric rezolvări”;
- o alertă rezolvată dispare automat din coada activă;
- poate vedea detaliile, scorul ML, recomandarea, contul bancar și audit trail-ul;
- folosește fluxul SOC de investigare și rezolvare;
- nu poate crea manual alerte și nu poate modifica alerta altui analist;
- are dashboard-ul „Analiză SOC” cu indicatori personali;
- primește alerte simulate rapid după autentificare pentru demonstrația live.

Dashboard-ul analistului afișează:

- totalul alertelor atribuite;
- numărul alertelor active;
- rata de rezolvare;
- numărul alertelor nevăzute;
- evoluția alertelor primite și rezolvate în ultimele șapte zile;
- distribuția după nivelul de risc.

### Security Engineer

Inginerul gestionează alertele tehnice, în special:

- `system_misconfiguration`;
- `port_scan`;
- `policy_violation`.

Funcțiile disponibile includ:

- coadă personală de alerte tehnice;
- separare între active și rezolvate;
- detalii tehnice evidențiate;
- investigare și documentare;
- acțiuni tehnice simulate;
- rezoluție și audit trail;
- istoric comun, inclusiv rezoluțiile realizate de analiști;
- modificarea pragurilor de risc;
- activarea/dezactivarea și editarea regulilor de clasificare;
- statistici privind influența regulilor asupra alertelor;
- simulator de clasificare bazat pe caracteristici introduse manual.

### Manager

Managerul are o perspectivă agregată:

- KPI pentru total, risc critic, risc ridicat și rata de rezolvare;
- gauge pentru postura de securitate;
- distribuții după risc și status;
- trend pe șapte zile pentru toate nivelurile de risc;
- statistici despre conturile bancare;
- lista alertelor recente;
- alerte `HIGH` și `CRITICAL` prioritizate;
- notificări interne când o alertă este atribuită unui analist;
- marcare individuală sau globală a notificărilor ca citite;
- creare, editare, ștergere și descărcare de rapoarte Markdown;
- rezumat executiv și grafice pentru rapoarte.

### Auditor

Auditorul are acces read-only la datele operaționale:

- listă de alerte cu filtre după risc, status, categorie și interval;
- detalii și istoric fără posibilitatea modificării;
- notificări trimise către conturile bancare;
- statistici pentru ultima lună;
- număr de alerte rezolvate;
- timp mediu de rezolvare;
- distribuție după categoria de eveniment;
- jurnal de audit consolidat;
- filtrare temporală și export CSV;
- creare și administrare de rapoarte împreună cu managerul și administratorul.

## Fluxul alertelor

### Surse disponibile în prototip

O alertă poate fi creată prin:

- formularul administratorului;
- generarea demo pornită dintr-un cont bancar;
- simulatorul live al analistului;
- depășirea limitei de autentificare;
- seed-ul inițial.

### Tipuri de alertă

- `failed_login`;
- `malware_detection`;
- `suspicious_ip`;
- `data_exfiltration`;
- `privilege_escalation`;
- `port_scan`;
- `policy_violation`;
- `system_misconfiguration`.

### Stări și categorii

Stările workflow-ului sunt:

- `NEW` – alerta nu a fost preluată;
- `IN_PROGRESS` – investigarea a început;
- `RESOLVED` – fluxul a fost finalizat.

Categoriile operaționale sunt:

- `EVENT` – activitate cu risc scăzut, păstrată pentru evidență;
- `ALERT` – eveniment care necesită analiză;
- `INCIDENT` – alertă critică sau rezultat al corelării.

O alertă devine automat incident dacă este `CRITICAL`. Corelarea o poate transforma în `INCIDENT` și atunci când același cont bancar acumulează cel puțin trei alerte `HIGH`/`CRITICAL` într-un interval de 24 de ore.

## Clasificare ML și automatizare SOAR

### Date de intrare

Modelul folosește opt caracteristici:

1. tipul alertei;
2. severitatea;
3. reputația IP-ului;
4. activul afectat;
5. numărul autentificărilor eșuate;
6. ora evenimentului;
7. indicatorul IP intern/extern;
8. numărul alertelor anterioare.

### Model

Modelul este un `RandomForestClassifier` într-un pipeline scikit-learn:

- `OneHotEncoder` pentru caracteristicile categoriale;
- valori numerice transmise direct;
- 100 de arbori;
- `class_weight="balanced"`;
- `random_state=42`.

Datasetul sintetic conține cel puțin 50.000 de înregistrări și este împărțit în train/validation/test în proporție 70/15/15. Evaluarea produce:

- accuracy pe train, validation și test;
- precision, recall și F1-score;
- matrice de confuzie;
- curbe ROC/AUC one-vs-rest;
- feature importance;
- learning curve;
- distribuția claselor;
- raport text în `ml/evaluation/`.

ML API expune:

- `POST /predict` – returnează nivelul și scorul de risc;
- `GET /health` – confirmă încărcarea modelului;
- `GET /model-info` – model, estimatori, feature-uri, clase și accuracy.

### Automatizare după predicție

| Nivel | Comportament |
|---|---|
| `LOW` | fără atribuire; `EVENT` dacă scorul este sub 15 |
| `MEDIUM` | atribuire analistului sau inginerului cu cea mai mică încărcare |
| `HIGH` | atribuire, task de investigare și badge `PRIORITY` |
| `CRITICAL` | `INCIDENT`, prioritate, notificare manager și containment/blocare simulate |

Tipurile tehnice sunt direcționate către Security Engineer. Restul alertelor relevante sunt atribuite Security Analyst. Se folosește un mecanism least-loaded: utilizatorul activ cu cele mai puține alerte nerezolvate primește alerta nouă.

Pentru fiecare clasificare se salvează:

- nivelul și scorul de risc;
- rolul și utilizatorul atribuit;
- acțiunea automată;
- recomandarea;
- categoria evenimentului;
- istoricul deciziilor.

## Fluxuri interactive de rezolvare

### Workflow SOC pentru analist

1. deschiderea alertei și marcarea ei ca văzută;
2. documentarea investigației;
3. trecerea automată în `IN_PROGRESS`;
4. executarea uneia sau mai multor acțiuni simulate;
5. completarea pașilor manuali suplimentari;
6. alegerea categoriei de rezoluție;
7. completarea notițelor finale;
8. trecerea în `RESOLVED`;
9. mutarea în istoricul rezolvărilor;
10. notificarea sistemelor dependente.

Categorii de rezoluție:

- `FALSE_POSITIVE`;
- `TRUE_POSITIVE_RESOLVED`;
- `ESCALATED`.

Acțiuni pentru analist:

- blocarea IP-ului sursă;
- izolarea activului afectat;
- invalidarea și resetarea credențialelor.

### Workflow tehnic pentru inginer

Inginerul folosește aceleași etape de investigare și rezoluție, plus:

- aplicarea unei reguli firewall;
- aplicarea unui patch de securitate;
- hardening-ul configurației;
- blocare IP, izolare și resetare de credențiale, dacă situația o cere.

Fiecare acțiune:

- actualizează alerta în baza de date;
- completează `action_taken`;
- adaugă o intrare în `alert_history`;
- devine vizibilă celorlalte roluri cu acces;
- declanșează actualizarea automată a listelor și dashboard-urilor.

Backend-ul nu permite rezolvarea înaintea investigării și nu permite analistului să ocolească workflow-ul printr-o simplă schimbare de status.

## Dashboard-uri și sincronizare

Datele sunt persistate în PostgreSQL și sunt citite de toate rolurile din aceeași sursă. O rezoluție făcută de analist este vizibilă ulterior inginerului, administratorului și auditorului, în limitele permisiunilor.

Actualizarea interfeței se face prin:

- evenimente frontend după operațiile `POST`, `PUT`, `PATCH` și `DELETE`;
- polling la maximum cinci secunde pentru liste, dashboard-uri și DB viewer;
- polling la trei secunde pentru clopoțelul analistului;
- actualizare la revenirea în fereastră;
- actualizare imediată după investigare, acțiune sau rezoluție.

Dashboard-ul administratorului afișează totalurile, distribuțiile, alertele nerezolvate, gauge-ul de postură și tabelul alertelor recent modificate. Dashboard-ul managerului adaugă trend temporal și statistici bancare. Dashboard-ul analistului folosește exclusiv alertele atribuite utilizatorului curent.

## Redis și notificări

Redis are trei responsabilități:

### 1. Blacklist JWT

Tokenul de logout este invalidat până la expirarea naturală.

### 2. Rate limiting

Contorizează încercările de login per IP și poate genera o alertă SOAR.

### 3. Pub/Sub pentru notificări

La rezolvarea unei alerte asociate unui cont bancar:

```text
alertă RESOLVED
  → notificare PENDING în PostgreSQL
  → publish pe canalul Redis "notifications"
  → worker asincron
  → notificare SENT + sent_at în PostgreSQL
```

Worker-ul procesează actualizarea bazei de date într-un thread separat, astfel încât bucla async de mesaje să nu fie blocată de SQLAlchemy sincron. Dacă se deconectează, încearcă reconectarea după trei secunde.

Dacă Redis nu este disponibil, aplicația de bază și persistența alertelor continuă să funcționeze. Nu mai sunt disponibile temporar blacklist-ul, rate limiting-ul și livrarea Pub/Sub, iar notificările pot rămâne `PENDING`.

### Notificări interne și bancare

- managerul primește o notificare internă când o alertă este atribuită unui analist;
- notificările au stare citit/necitit;
- notificările bancare au stare `PENDING`, `SENT` sau `FAILED`;
- administratorul poate retrimite notificările eșuate;
- auditorul poate consulta notificările în mod read-only.

## Baza de date

### Tabele principale

| Tabel | Conținut |
|---|---|
| `users` | conturi, roluri, email, adresă comună 2FA/contact, secret TOTP criptat |
| `login_challenges` | provocări temporare și one-time pentru autentificare |
| `alerts` | datele complete ale alertelor și workflow-ul de rezoluție |
| `alert_history` | audit trail pentru fiecare alertă |
| `bank_accounts` | conturi bancare demo și profiluri de risc |
| `notifications` | notificări către conturile bancare |
| `manager_alerts` | notificări interne pentru manager |
| `risk_thresholds` | intervalele LOW/MEDIUM/HIGH/CRITICAL |
| `classification_rules` | reguli editabile de clasificare |
| `reports` | rapoarte persistente și autorul lor |

SQLAlchemy creează automat tabelele lipsă. Pentru coloanele introduse în versiunile ulterioare există actualizări idempotente de schemă pentru workflow și TOTP, astfel încât volumul PostgreSQL nu trebuie șters la fiecare modificare.

Dacă PostgreSQL nu este disponibil la rularea locală, backend-ul folosește `coreshield_local.db` prin SQLite. În Docker, PostgreSQL rămâne sursa principală.

Administratorul poate inspecta read-only tabelele din pagina „Baza de Date”, cu paginare și actualizare automată.

## API

Toate rutele backend sunt prefixate cu `/api`, cu excepția `/health`.

### Autentificare

| Metodă | Rută | Descriere |
|---|---|---|
| POST | `/api/auth/login` | verifică username/email, parolă și rol; inițiază TOTP |
| POST | `/api/auth/verify-2fa` | verifică codul Authenticator și emite JWT |
| POST | `/api/auth/logout` | introduce JWT-ul în blacklist |
| GET | `/api/auth/me` | utilizatorul autentificat |

### Alerte

| Metodă | Rută | Descriere |
|---|---|---|
| GET | `/api/alerts` | listare și filtrare |
| POST | `/api/alerts` | creare manuală, doar administrator |
| GET | `/api/alerts/unseen-count` | alerte nevăzute ale analistului |
| POST | `/api/alerts/simulate-incoming` | alertă live pentru analist |
| GET | `/api/alerts/{id}` | detalii și marcarea ca văzută |
| PUT | `/api/alerts/{id}` | note/status pentru rolurile permise |
| POST | `/api/alerts/{id}/classify` | clasificare ML și automatizare |
| POST | `/api/alerts/{id}/investigate` | etapa de investigare |
| POST | `/api/alerts/{id}/actions` | executarea unei acțiuni simulate |
| POST | `/api/alerts/{id}/resolve-workflow` | rezoluție finală |
| POST | `/api/alerts/{id}/notify` | notificare bancară manuală |
| GET | `/api/alerts/{id}/history` | audit trail-ul alertei |

### Alte grupuri

- `/api/dashboard/*` – KPI, trend, overview analist, conturi bancare;
- `/api/users/*` – administrarea utilizatorilor;
- `/api/bank-accounts/*` – conturi și generare alerte;
- `/api/rules/*` – praguri, reguli, statistici și simulator;
- `/api/notifications/*` – notificări bancare și retrimitere;
- `/api/manager-alerts/*` – inboxul intern al managerului;
- `/api/reports/*` – CRUD, date pentru grafice și download Markdown;
- `/api/audit/*` – statistici și export CSV;
- `/api/database/*` – DB viewer read-only;
- `/api/system/status` – starea serviciilor.

## Configurare

Variabilele sunt citite din `.env`.

```env
POSTGRES_USER=coreshield
POSTGRES_PASSWORD=coreshield123
POSTGRES_DB=coreshield_db

DATABASE_URL=postgresql://coreshield:coreshield123@postgres:5432/coreshield_db
REDIS_URL=redis://redis:6379
ML_API_URL=http://ml:8001

SECRET_KEY=schimba-aceasta-cheie-in-productie
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
TWO_FACTOR_EXPIRE_MINUTES=10

# opțional: aceeași adresă de contact/2FA pentru toate conturile demo
TWO_FACTOR_OVERRIDE_EMAIL=adresa@example.com

```

`SECRET_KEY` trebuie păstrat stabil: el protejează JWT-urile și secretul TOTP criptat. Dacă este schimbat după asocierea conturilor cu Authenticator, secretele existente nu mai pot fi decriptate și trebuie reconfigurate.

Nu salva parole reale sau parole de aplicație într-un repository public.

## Dezvoltare și testare

### Backend fără Docker

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend-ul încearcă PostgreSQL, apoi folosește automat SQLite dacă serverul nu este disponibil.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

În modul Vite, aplicația este disponibilă implicit la `http://localhost:5173`.

Build de producție:

```bash
npm run build
```

### ML

```bash
cd ml
pip install -r requirements.txt
python generate_alert_dataset.py
python train_model.py
python evaluate_model.py
uvicorn api:app --reload --port 8001
```

### Teste API

```bash
cd backend
python -m unittest -v tests.test_auth_2fa tests.test_alert_workflow
```

Testele acoperă, printre altele:

- login cu username și email;
- validarea emailurilor;
- TOTP înainte de emiterea JWT;
- challenge one-time;
- separarea permisiunilor de creare și gestionare;
- ownership-ul alertelor analistului;
- seen/unseen count;
- separarea cozii active de istoric;
- workflow-ul de investigare și rezoluție;
- acțiunile operaționale și tehnice;
- vizibilitatea rezoluției între roluri;
- statisticile analistului.

## Scenariu recomandat pentru demonstrație

1. pornește aplicația și autentifică administratorul cu Google Authenticator;
2. prezintă dashboard-ul general și starea serviciilor;
3. generează o alertă pentru un cont bancar;
4. autentifică analistul și urmărește clopoțelul/rândul roșu;
5. investighează alerta, execută o acțiune și finalizează rezoluția;
6. verifică mutarea alertei în istoric;
7. autentifică inginerul și arată audit trail-ul comun;
8. prezintă fluxul tehnic pe o alertă de configurare;
9. verifică actualizarea dashboard-ului administratorului/managerului;
10. prezintă notificarea Redis și raportul de audit.

## Limitările prototipului

CoreShield demonstrează conceptele SOAR și workflow-ul SOC, dar nu este o platformă de producție:

- nu colectează volume mari de loguri ca un SIEM;
- nu are conectori reali pentru firewall, EDR, IAM sau ticketing;
- acțiunile de răspuns sunt simulate;
- datasetul ML este sintetic;
- simulatorul live generează date demo;
- migrarea schemei este simplificată și nu înlocuiește un istoric Alembic complet;
- notificarea către client este simulată prin Redis și schimbarea statusului în DB;
- nu există încă recovery codes pentru pierderea dispozitivului Authenticator;
- setările demo și parolele seed trebuie schimbate înaintea unei utilizări reale.

În forma actuală, descrierea corectă este: **prototip SOAR cu clasificare ML, automatizare operațională, workflow SOC și răspuns tehnic simulat**.
