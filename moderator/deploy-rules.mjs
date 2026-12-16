// Publishes firestore/firestore.rules.template as the live Firestore rules (owner's approval, 16.12.2026).
// The admin email list is NOT in this public repo: it is copied from the rules that are live
// right now, so it never changes here by accident.
import { readFile } from 'node:fs/promises'
import { cert, initializeApp } from 'firebase-admin/app'
import { getSecurityRules } from 'firebase-admin/security-rules'

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) })
const rules = getSecurityRules()

const live = await rules.getFirestoreRuleset()
const liveSource = live.source[0].content
const m = /request\.auth\.token\.email\.lower\(\) in (\[[^\]]*\])/.exec(liveSource)
if (!m || !m[1].includes('@')) throw new Error('Could not find the admin list in the live rules; nothing published.')
const admins = m[1]

const template = await readFile(new URL('../firestore/firestore.rules.template', import.meta.url), 'utf8')
if (!template.includes('__ADMIN_EMAILS__')) throw new Error('Template has no __ADMIN_EMAILS__ placeholder.')
const source = template.replace('__ADMIN_EMAILS__', admins)

if (source === liveSource) {
  console.log('Rules already up to date.')
  process.exit(0)
}
const res = await rules.releaseFirestoreRulesetFromSource(source)
console.log(`Published Firestore rules: ${res.name} (admins kept: ${admins.split('@').length - 1})`)
