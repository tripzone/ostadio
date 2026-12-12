# Ostadio

Guitar class lesson library: React + Vite + Tailwind v4 on Firebase (project `ostadio-app`,
region `us-east1`). Live at https://ostadio-app.web.app. Repo: https://github.com/tripzone/ostadio.

## Every deployment is committed and pushed

Whenever you deploy anything (`firebase deploy` of hosting, rules, storage or functions), also
commit the changes that went out and push them to `origin main` in the same step. GitHub must
always match what is live.

- Commit after the deploy succeeds, with a message describing what changed for users.
- If a deploy fails, don't commit it as if it shipped; fix it or tell the user.
- Before committing, check `git status` and don't commit secrets (`.env` is gitignored; keep it so).
- This standing instruction covers commits and pushes that accompany a deploy. Other commits
  still only happen when the user asks.

## Deploying

- The Firebase CLI is a dev dependency: use `npx firebase …`, not a global `firebase`.
- Site: `npm run build && npx firebase deploy --only hosting`.
- Rules: `npx firebase deploy --only firestore:rules,storage`.
- Before deploying: `npx tsc -b`, `npm run build`, `npm run lint` and
  `npx prettier --write` on changed files.

## Things to know

- Access is members-only: Firestore and Storage rules require a `members/{email}` doc to read
  anything. Roles are viewer, editor and owner.
- The user's lessons, videos and files are real data. Never modify or delete them; test with a
  temporary lesson and remove it afterwards.
- `public/sw.js` is the service worker (offline app shell, cached thumbnails, last 7 played
  videos). Bump its `VERSION` when changing what it caches.
