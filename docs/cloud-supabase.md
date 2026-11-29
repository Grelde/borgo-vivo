# Cloud (v133): account e salvataggi su Supabase

Il progetto Supabase `borgo-vivo` (piano gratuito, regione `eu-west-1`, Irlanda) tiene una sola tabella, `saves`, con una riga per utente e posto (`auto`, `1`, `2`, `3`).
Il codice è in `src/render.js` (blocco «salvataggi nel cloud (v133)») e l'interfaccia nel pannello `#saves` di `src/head.html`. Test: `tests/cloud-render.js` (client finto).

## Impostazioni nel pannello Supabase
- **Authentication → Providers:** Email (link di accesso, nessuna password) e, dalla v144, Google.
- **Authentication → URL Configuration:** Site URL `https://grelde.github.io/borgo-vivo/` e lo stesso indirizzo tra i Redirect URLs, altrimenti il link dell'email non riporta al gioco.
- **Chiavi:** nel codice c'è solo la chiave pubblica (`sb_publishable_…`), fatta per stare nella pagina. Le chiavi `secret` / `service_role` e la password del database non vanno mai nel repository.

## Accesso con Google (v144)
- **Google Cloud**, progetto `borgo-vivo` (ID `borgo-vivo`), Google Auth Platform: Branding «Borgo Vivo»; Pubblico **Esterno**, stato **Test**; Accesso ai dati: solo `openid`, `userinfo.email`, `userinfo.profile` (non sensibili); Client «Borgo Vivo web» di tipo Applicazione web con origine `https://grelde.github.io` e URI di reindirizzamento `https://ltswvimiiureqfcaacvz.supabase.co/auth/v1/callback`.
- **Supabase**, provider Google: Client ID del client sopra e il suo segreto (il segreto sta solo in Supabase, mai nel repository).
- **Nel gioco:** `cloudGoogle()` salva la partita nel posto automatico, lascia `bv_cloud_resume` in `sessionStorage` e chiama `signInWithOAuth`; al ritorno `cloudResume()` ricarica quel salvataggio se la partita non è avviata.
- **Per aprirlo a tutti:** in stato «Test» Google limita l'accesso; per la pubblicazione («Pubblica app») servono i link a home page, informativa sulla privacy e termini nel Branding, con i domini autorizzati. Con i soli permessi base non dovrebbe servire la verifica dei permessi; la verifica del marchio (nome e logo) è facoltativa.

## Tabella e regole di accesso (da eseguire una volta nell'editor SQL)
```sql
create table public.saves (
  user_id uuid not null references auth.users(id) on delete cascade,
  slot text not null check (slot in ('auto','1','2','3')),
  at_ms bigint not null,
  ver text,
  fmt int,
  map_size int,
  meta jsonb not null default '{}'::jsonb,
  data text not null check (length(data) <= 3000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);

alter table public.saves enable row level security;

create policy "saves_select_own" on public.saves
  for select to authenticated using (user_id = (select auth.uid()));
create policy "saves_insert_own" on public.saves
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "saves_update_own" on public.saves
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "saves_delete_own" on public.saves
  for delete to authenticated using (user_id = (select auth.uid()));

-- indispensabile: nei progetti Supabase recenti le tabelle nuove non danno permessi ai ruoli dell'API.
-- Senza questa riga ogni lettura risponde «permission denied for table saves» (42501). Solo agli utenti autenticati, non ad anon.
grant select, insert, update, delete on public.saves to authenticated;
```
Il `grant` è stato aggiunto il 2026-11-30 (v172.3): mancava nello script originale e il gioco mostrava «Cloud non raggiungibile» pur con l'accesso riuscito. Controllo: `select grantee, privilege_type from information_schema.role_table_grants where table_name = 'saves';` deve mostrare SELECT, INSERT, UPDATE, DELETE per `authenticated` e nessun SELECT per `anon`.
Colonne: `at_ms` = data del salvataggio (millisecondi, è anche la «versione» per il controllo dei conflitti), `fmt` = `SAVE_FMT` del file, `map_size` = lato della mappa in tile, `meta` = anteprima per l'elenco (data di gioco, abitanti, titolo), `data` = il file di `makeSave()` compresso con gzip in base64.

## Come funziona la sincronizzazione
- Salvando nei posti 1-3 con l'account attivo, la partita va anche nel cloud. Il posto `auto` ci va al massimo ogni 5 minuti, solo se la partita è avanzata, e subito quando la scheda va in secondo piano o si chiude (in chiusura l'invio può non finire: resta il salvataggio sul dispositivo).
- Ogni scrittura è condizionata: la riga si aggiorna solo se `at_ms` è ancora quello che il dispositivo ha visto per ultimo (`borgovivo.cloud.<utente>.<posto>` in `localStorage`). Altrimenti c'è un conflitto: per i salvataggi voluti si mostrano le due partite e si chiede; per l'automatico l'invio si ferma e il pannello avvisa.
- Un salvataggio con `fmt` più recente del gioco non si sovrascrive e non si carica (serve ricaricare la pagina).
- Il caricamento passa da `applySave`, quindi vale anche l'avviso sulla dimensione della mappa.

## Limiti e da fare
- **Email:** il servizio incluso in Supabase invia solo 2 email all'ora per tutto il progetto (e blocca 60 s le richieste ripetute dello stesso utente). Prima di aprire il gioco a più persone: SMTP proprio, oppure accesso con Google.
- **Pausa:** i progetti gratuiti si mettono in pausa dopo una settimana senza attività (si riattivano dal pannello, per ora fino a un anno). Alcune richieste al giorno la evitano.
- **Spazio:** 500 MB di database. Una città giovane pesa circa 15 KB nel cloud; le città grandi non sono state misurate. Il tetto per riga è di 3 MB.
- **Eliminazione dell'account:** oggi si possono eliminare i salvataggi dal cloud, non l'account. Serve una piccola funzione lato server (da fare, con informativa sulla privacy).
- **Libreria:** `supabase-js` 2.119.2 da jsdelivr, senza controllo di integrità (SRI). Se non si carica, il cloud si spegne e il gioco funziona come prima.
