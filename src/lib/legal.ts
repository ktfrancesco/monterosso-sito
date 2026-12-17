import type { Company, Lang } from './types'

/* Testi BASE di informativa privacy e cookie: una traccia ragionevole per un sito B2B con registrazione e ordini,
   da far verificare al titolare / a un consulente prima della pubblicazione definitiva. Il cliente può sostituirli
   dall'area admin (Testi del sito). Righe "## " = titoli. */
export function privacyDefault(lang: Lang, c: Company): string {
  const owner = c.legalName || c.name
  const contact = `${c.email}${c.phone ? ' · ' + c.phone : ''}`
  if (lang === 'en') return `## Data controller
${owner}, ${c.address}. Contact: ${contact}.
## Data we collect
When you register: company name, VAT number, email, phone number and password (stored encrypted). When you send an order: the items, quantities and notes you enter. Technical data needed to run the site (see the cookie notice).
## Why and on what legal basis
To check your business details and activate your account, to manage and fulfil your orders and to meet legal and accounting obligations (performance of a contract / pre-contractual steps, legal obligation). We do not use your data for profiling and we do not sell it.
## Who receives the data
Our service providers, acting on our behalf: database and authentication hosting (Supabase, EU region), static site hosting (GitHub Pages) and, if enabled, email delivery. Data is not transferred to third parties for their own purposes.
## How long we keep it
Account data until the account is closed; order data for the period required by tax and accounting law.
## Your rights
You can ask for access, correction, deletion, restriction or portability of your data, and object to processing, by writing to ${c.email}. You can also lodge a complaint with the Italian data protection authority (Garante per la protezione dei dati personali).`
  return `## Titolare del trattamento
${owner}, ${c.address}. Contatti: ${contact}.
## Quali dati raccogliamo
In fase di registrazione: ragione sociale, partita IVA, email, telefono e password (conservata in forma cifrata). Quando invii un ordine: articoli, quantità e note che inserisci. Dati tecnici necessari al funzionamento del sito (vedi informativa cookie).
## Perché e su quale base giuridica
Per verificare i dati della tua attività e attivare l'account, per gestire ed evadere gli ordini e per adempiere agli obblighi di legge e contabili (esecuzione di un contratto o di misure precontrattuali, obbligo legale). Non facciamo profilazione e non vendiamo i tuoi dati.
## A chi vengono comunicati
Ai fornitori di servizi che operano per nostro conto: hosting del database e dell'autenticazione (Supabase, regione UE), hosting del sito statico (GitHub Pages) e, se attivo, l'invio delle email. I dati non vengono ceduti a terzi per scopi propri.
## Per quanto tempo li conserviamo
I dati dell'account fino alla chiusura dell'account; i dati degli ordini per il tempo previsto dalla normativa fiscale e contabile.
## I tuoi diritti
Puoi chiedere accesso, rettifica, cancellazione, limitazione o portabilità dei dati e opporti al trattamento scrivendo a ${c.email}. Puoi inoltre proporre reclamo al Garante per la protezione dei dati personali.`
}

export function cookiesDefault(lang: Lang): string {
  if (lang === 'en') return `## No tracking
This site does not use advertising, analytics or profiling cookies, and does not load third-party scripts or fonts.
## Technical storage we use
Your browser's local storage is used only for features you ask for: the chosen language, the order list you are building, and the sign-in session once you log in. These are strictly necessary, so no consent banner is required. You can clear them at any time from your browser settings.`
  return `## Nessun tracciamento
Questo sito non usa cookie pubblicitari, di analisi o di profilazione e non carica script o font di terze parti.
## Memorizzazione tecnica
La memoria locale del browser serve solo a funzioni che richiedi: la lingua scelta, la lista ordine che stai preparando e la sessione di accesso dopo il login. Sono strettamente necessarie, quindi non serve alcun banner di consenso. Puoi cancellarle in qualsiasi momento dalle impostazioni del browser.`
}
