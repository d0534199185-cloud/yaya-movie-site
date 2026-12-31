// One-off (owner approved, 31.12): turns on Email/Password sign-in in Firebase
// Authentication, for phones without Google services. Safe to run again.
import { cert, initializeApp } from 'firebase-admin/app'

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
const app = initializeApp({ credential: cert(sa) })
const { access_token: token } = await app.options.credential.getAccessToken()
const url = `https://identitytoolkit.googleapis.com/admin/v2/projects/${sa.project_id}/config`
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Goog-User-Project': sa.project_id }

const before = await fetch(url, { headers })
const cfg = await before.json()
if (!before.ok) throw new Error(`read config: ${before.status} ${JSON.stringify(cfg.error)}`)
console.log('email sign-in before:', JSON.stringify(cfg.signIn?.email || {}))

if (cfg.signIn?.email?.enabled && cfg.signIn.email.passwordRequired) {
  console.log('already on')
} else {
  const res = await fetch(`${url}?updateMask=signIn.email.enabled,signIn.email.passwordRequired`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ signIn: { email: { enabled: true, passwordRequired: true } } }),
  })
  const out = await res.json()
  if (!res.ok) throw new Error(`update config: ${res.status} ${JSON.stringify(out.error)}`)
  console.log('email sign-in after:', JSON.stringify(out.signIn?.email || {}))
}
