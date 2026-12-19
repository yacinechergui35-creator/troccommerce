# TrocCommerce

Plateforme d'échange (troc) entre commerces de proximité : épiceries, fleuristes, cafés, boulangeries… Chaque commerce publie son stock, parcourt la vitrine des confrères, propose des échanges et discute en direct.

**Stack** : Next.js 16 (App Router) · Supabase (PostgreSQL, Auth email, Realtime) · Tailwind CSS 4 · prêt pour Vercel.

## Fonctionnalités

- **Connexion par email** : inscription (nom, emoji et type du commerce), connexion, mot de passe oublié.
- **Vitrine** : produits des autres commerces, recherche, filtre par catégorie, « Proposer un échange », bouton pour écrire au commerce.
- **Mon stock** : ajout (emoji, nom, catégorie, quantité + unité, description) et suppression.
- **Échanges** : propositions reçues (Accepter / Refuser) et envoyées (Annuler). L'acceptation met à jour les deux stocks en une seule transaction ; le produit reçu apparaît avec « Reçu en échange ».
- **Messages** : chat en temps réel entre commerces, badge des non-lus, accusé « lu », rappel de l'échange en cours.
- Tout se met à jour en direct (Supabase Realtime) sur tous les écrans connectés.

## Mise en route (≈ 10 min)

### 1. Créer le projet Supabase
1. Créez un projet sur https://supabase.com.
2. **SQL Editor** → collez et exécutez `supabase/migrations/0001_init.sql`.
3. **Authentication → URL Configuration** : mettez l'URL de votre site (ex. `https://troccommerce.vercel.app`) dans *Site URL* et ajoutez `http://localhost:3000` dans *Redirect URLs*.
4. **Project Settings → API** : copiez l'URL du projet, la clé `anon` et la clé `service_role`.

### 2. Lancer en local
```bash
cp .env.example .env.local   # puis remplissez les 3 valeurs
npm install
npm run seed                 # optionnel : crée les 4 commerces de démo
npm run dev
```
Ouvrez http://localhost:3000.

Comptes de démo créés par `npm run seed` (mot de passe `troc-demo-2026`) :
`epicerie@troc.demo`, `fleuriste@troc.demo`, `cafe@troc.demo`, `boulangerie@troc.demo`.

### 3. Déployer sur Vercel
1. Poussez ce dossier sur GitHub, puis importez-le dans Vercel.
2. Ajoutez les variables `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` (pas la clé `service_role`).
3. Déployez, puis reportez l'URL obtenue dans Supabase (*Site URL*).

### Supabase en local (optionnel, nécessite Docker)
```bash
npx supabase start      # applique automatiquement la migration
```
Les emails (confirmation, mot de passe oublié) sont alors visibles sur http://127.0.0.1:54324.

## Sécurité
- Row Level Security activée sur toutes les tables : chacun ne modifie que son commerce et ses produits ; un échange ou un message n'est lisible que par les deux commerces concernés.
- Proposer, accepter, refuser et annuler passent par des fonctions SQL (`propose_exchange`, `accept_exchange`, …) qui vérifient les droits et les stocks côté serveur.

## Structure
```
supabase/migrations/0001_init.sql   schéma, RLS, fonctions d'échange, temps réel
scripts/seed.mjs                    données de démo
src/components/                     App, AuthScreen, Shell, Vitrine, Stock, Exchanges, Messages, ProposeModal
src/lib/                            client Supabase et types
```
