# Monterosso Distribuzioni — sito (tappe 2 e 3)

Sito statico (Vite + React + TypeScript) che parla direttamente con Supabase.
Si pubblica gratis su GitHub Pages e si può spostare altrove (Vercel, Netlify, un dominio proprio) senza riscriverlo.

- **Modalità demo**: senza chiavi Supabase il sito funziona da solo con i dati della demo (368 articoli, prezzi inventati,
  account e ordini salvati nel browser). Cliente di prova: `cliente@demo.it` / `demo`.
- **Modalità reale**: con `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` usa il database (`supabase/`): catalogo, registrazione,
  accesso, prezzi riservati e ordini passano dalle regole di sicurezza (RLS) già collaudate (`npm run test:db`).

## Provarlo sul proprio PC
```bash
npm install
npm run dev          # http://localhost:5173  (modalità demo)
npm run build        # controllo tipi + build in dist/
```
Test end-to-end (serve Playwright): `npm run build && npx vite preview --port 4173 &` poi `node tests/e2e.cjs`.

## Stato attuale: collegato a Supabase
Il sito pubblicato usa il progetto Supabase `monterosso` (regione eu-central-1): schema e dati iniziali già caricati, regole RLS attive.
URL e chiave publishable stanno in `.env.production` (pubblici per progetto). Per tornare alla modalità demo: svuota quel file.
**I prezzi presenti sono quelli inventati della demo**: vanno sostituiti con i veri da Supabase (Table editor → `product_prices`) o dall'area admin.

## Area amministrazione (`#/admin`)
Visibile solo agli account con `role = 'admin'` (e nel database le regole RLS permettono le modifiche solo all'admin: nascondere la pagina non basta, e non è la protezione).
- **Articoli**: ricerca, filtri (marchio, categoria, nascosti, senza prezzo, in promozione), paginazione, creazione/modifica (anagrafica, prezzo di listino, prezzo promo con scadenza), nascondi/mostra, eliminazione.
- **Marchi** e **Categorie** (con nome inglese): crea, rinomina, nascondi (gli articoli spariscono dal sito), elimina solo se vuoti.
- **Clienti**: richieste in attesa, approvazione/rifiuto, sconto % per cliente.
- **Ordini**: elenco, dettaglio righe e note, "evaso/riapri".
In demo: `admin@demo.it` / `demo`; le modifiche restano nel browser (link "Ripristina i dati iniziali" in fondo). Test: `node tests/e2e-admin.cjs`.
- **Foto**: nella scheda articolo si carica una foto (jpg/png/webp): viene ridimensionata a 900 px e convertita in WebP nel browser, poi salvata nel bucket Supabase `product-images` (solo l'admin può scrivere, la lettura è pubblica).
- **Testi del sito**: slogan, chi siamo, contatti, orari, partner, ciascuno in italiano e inglese (se l'inglese è vuoto si usa l'italiano).

## Repository PUBBLICO — cosa NON committare
Il codice e i file del repo sono visibili a chiunque. Quindi:
- **Mai** prezzi veri, listini, elenchi clienti o ordini nel repo (`supabase/seed.sql` e `public/data/` contengono solo prezzi **inventati**).
- **Mai** la chiave `service_role` di Supabase né password. La chiave `anon` invece è pubblica per progetto: va bene
  (la protezione dei prezzi sta nel database, non nel sito).
- I prezzi veri si caricano **direttamente in Supabase** (Studio → Table editor → `product_prices`, o l'area admin della tappa 3).
- Le foto e i testi presi dai cataloghi dei fornitori sono pubblici come il resto del repo: verificare che i fornitori siano d'accordo.
- Quando si userà il database vero, cancellare `public/data/prices.json` e togliere i prezzi inventati da `supabase/seed.sql`.

## Messa online, passo per passo
1. **GitHub**: crea il repository (pubblico) e carica il contenuto di questa cartella (ramo `main`).
2. **Pages**: Settings → Pages → Source: *GitHub Actions*. Al primo push parte `.github/workflows/pages.yml`; il sito esce su
   `https://<utente>.github.io/<repo>/` (gli indirizzi sono relativi e il router usa `#/`, quindi funziona in qualsiasi sottocartella).
3. **Supabase** (quando vuoi passare dai dati demo a quelli veri):
   1. crea un progetto su supabase.com (piano gratuito: va in pausa dopo ~1 settimana senza visite);
   2. SQL editor: esegui `supabase/migrations/20261209000000_schema.sql`, poi `supabase/seed.sql`;
   3. Authentication → URL Configuration: *Site URL* = indirizzo del sito; Providers → Email: decidi se chiedere la conferma email;
   4. Project Settings → API: copia *Project URL* e la chiave *anon/publishable*;
   5. su GitHub: Settings → Secrets and variables → Actions → **Variables**: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`;
   6. rilancia il workflow (Actions → *Pubblica il sito* → Run workflow).
4. **Primo amministratore**: registrati dal sito, poi in Supabase SQL editor:
   `update public.profiles set role='admin', status='approved' where email='tuo@indirizzo.it';`
   Per approvare i clienti (finché non c'è l'area admin): `update public.profiles set status='approved', discount_pct=5 where email='...';`
5. **Dominio proprio** (dopo): Settings → Pages → Custom domain, oppure spostare il sito su Vercel/Netlify. Il repo si può trasferire all'account dell'azienda.

Nota sui termini di GitHub Pages: vanno bene per una bozza/vetrina; per il sito definitivo di un'attività commerciale conviene
un hosting dedicato (Vercel, Netlify, Cloudflare Pages), con lo stesso codice.

## Struttura
```
src/lib/data.ts    unico punto di accesso ai dati (demo + Supabase)
src/lib/app.tsx    stato: lingua, catalogo, utente, prezzi, lista ordine
src/lib/i18n.ts    testi italiano/inglese
src/pages/         Home, Catalogo, Promozioni, Le Coquers, Contatti, Dove siamo, Condizioni, Accedi, Lista ordine
supabase/          schema, regole RLS, dati iniziali    tests/  RLS (PGlite) ed end-to-end (Playwright)
tools/             generatori dei dati dalla demo
```

## Cosa è stato e cosa non è stato provato
- Provato: build, tipi, 33 + 22 controlli end-to-end (sito e area admin) in modalità demo (desktop, tablet, telefono), 24 scenari RLS su Postgres in memoria.
- **Non ancora provato dal vivo**: il collegamento a un progetto Supabase reale (nomi di colonne e RPC sono coerenti con lo schema,
  ma serve un progetto vero per collaudarlo: è il primo controllo da fare con le chiavi).

## Prossime tappe
3. ✔ Area amministrazione.
4. ✔ Foto, testi e condizioni di vendita dall'admin; ✔ email all'admin (vedi sotto). Da fare: Email di notifica, PDF catalogo/locandina, traduzioni dei nomi prodotto. 5. Testi legali, collaudo, pubblicazione.

## Testi legali, consenso, storico ordini
- Pagine **Privacy** e **Cookie** con testo base (da far verificare al titolare/consulente) sostituibile dall'admin; link nel footer. Il sito non usa cookie di tracciamento né script/font di terzi: serve solo memoria locale tecnica (lingua, lista ordine, sessione).
- La registrazione richiede di confermare la lettura dell'informativa privacy.
- I clienti vedono i propri ordini in **I miei ordini**; l'admin può scaricare gli ordini in **CSV** (apribile in Excel).

## PDF
- **Catalogo PDF** (pulsante nel Catalogo, per tutti): copertina, indice per marchio con numeri di pagina, schede a 3 colonne raggruppate per marchio (con barra "segue" quando un marchio continua sulla pagina dopo). I prezzi compaiono solo se l'utente li può vedere; i prezzi promo mostrano il vecchio prezzo barrato.
- **Locandina PDF** (admin → Articoli): usa gli articoli filtrati (es. "In promozione"), 6 per pagina, con titolo e sottotitolo a scelta.
- Generati nel browser con jsPDF (caricato solo al clic). Test: `node tests/e2e-pdf.cjs`.

## Email all'amministratore (nuovo ordine / nuova registrazione)
Trigger del database → funzione Edge `supabase/functions/notify` → [Resend](https://resend.com) → email all'admin.
- Migrazione: `supabase/migrations/20261217020000_notifications.sql`. URL e segreto condiviso stanno in `private.config` (non nel repo, non esposti dall'API).
- Secrets della funzione (Supabase → Edge Functions → Secrets): `RESEND_API_KEY`, `ADMIN_EMAIL` (obbligatori); `SITE_URL` (per i link nelle email) e `MAIL_FROM` (facoltativi).
- Senza un dominio verificato su Resend, la mail parte da `onboarding@resend.dev` e può arrivare **solo all'email dell'account Resend**. Per scrivere ai clienti o usare un mittente aziendale serve verificare il dominio dell'azienda.
- Una notifica fallita non blocca mai l'ordine o la registrazione.

## Aspetto del sito e dei PDF (Admin → "Aspetto e PDF")
Colori principale e secondario (quattro combinazioni pronte o colori liberi), chiaro/scuro automatico o forzato; per i PDF colori (come il sito / verde-rame / bianco e nero), carattere dei titoli, copertina a fascia colorata o su fondo bianco, cornici, formato, contatti, indice dei marchi. Si salva in `settings` (`theme` e `pdf`, pubbliche). Il tema si vede subito in anteprima e diventa definitivo solo con "Salva". Il tema scuro viene calcolato dai colori scelti (`src/lib/theme.ts`).

## Account dei clienti: password e anti-spam
- **Password temporanea** (Admin → Clienti → "Password"): funzione Edge `admin-users` (verify_jwt attivo, controlla che chi chiama sia admin). Serve finché non sono configurate le email.
- **"Password dimenticata"**: invia il link con `resetPasswordForEmail`; la pagina `#/reset` salva la nuova password. **Funziona solo con un SMTP personalizzato** (Supabase → Authentication → SMTP, es. Resend con dominio verificato): la posta integrata di Supabase consegna solo agli indirizzi del team del progetto.
- In Supabase → Authentication → URL Configuration, "Site URL" e "Redirect URLs" devono contenere l'indirizzo del sito.
- **Anti-spam**: campo-trappola nascosto e tempo minimo di compilazione (sito); nel database la registrazione richiede ragione sociale e P.IVA di 11 cifre e non accetta più di 30 nuove registrazioni all'ora (`handle_new_user`). Per un captcha vero (Turnstile/hCaptcha) servono le chiavi del servizio: da aggiungere se arrivano registrazioni false.
- Per creare un altro amministratore: registrarlo dal sito e poi `update profiles set role='admin', status='approved' where email='…';`

## Email ai clienti
La funzione `notify` invia anche: richiesta ricevuta, account approvato / non approvato (trigger su `profiles.status`), copia dell'ordine. Restano **spente finché il segreto `MAIL_FROM` non è un indirizzo di un dominio verificato su Resend** (es. `Monterosso <ordini@tuodominio.it>`); senza, partono solo le email all'amministratore.

## Lancio e indicizzazione
Finché il sito è su un indirizzo provvisorio, `index.html` contiene `<meta name="robots" content="noindex, nofollow">`: **va tolto al lancio**, quando ci sono dominio definitivo, dati veri e ok dei clienti. Per essere trovati su Google servono poi indirizzi senza `#`, una pagina per marchio/categoria con titolo e descrizione propri, `sitemap.xml`, `robots.txt`, dati strutturati dell'azienda e Google Search Console (da fare dopo la scelta di dominio e hosting).
