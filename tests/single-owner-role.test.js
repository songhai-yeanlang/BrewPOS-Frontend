import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')

const readText = (relPath) => fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8')
const readJson = (relPath) => JSON.parse(readText(relPath))

const collectLeafKeys = (obj, prefix = '') => {
  const keys = []
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v, next))
    } else {
      keys.push(next)
    }
  }
  return keys.sort()
}

test('UsersPage.vue locks OWNER role assignment for new accounts and existing STAFF accounts while preserving self-OWNER profile editing', () => {
  const usersSrc = readText('src/views/users/UsersPage.vue')

  // Tracks original role separately from mutable form state so new/STAFF users cannot switch to OWNER
  assert.equal(usersSrc.includes('const editingOriginalRole = ref('), true)
  assert.equal(
    /const isEditingOwner = computed\(\s*\(\)\s*=>\s*Boolean\(editingUserId\.value\)\s*&&\s*editingOriginalRole\.value\s*===\s*'OWNER'/.test(
      usersSrc,
    ),
    true,
  )

  // Save payload forces role to STAFF unless editing the existing OWNER account
  assert.equal(
    usersSrc.includes("const effectiveRole = isEditingOwner.value ? 'OWNER' : 'STAFF'"),
    true,
  )
  assert.equal(
    usersSrc.includes('is_active: isEditingOwner.value ? true : Boolean(form.is_active)'),
    true,
  )

  // Modal role toggle locks OWNER button when !isEditingOwner and displays singleOwnerHint
  assert.equal(usersSrc.includes(':disabled="!isEditingOwner || isSelf(editingUserId)"'), true)
  assert.equal(usersSrc.includes("$t('users.singleOwnerHint')"), true)

  // Delete button and handler block deleting the OWNER account
  assert.equal(usersSrc.includes(':disabled="isSelf(u.id) || u.role === \'OWNER\'"'), true)
  assert.equal(usersSrc.includes("if (u.role === 'OWNER')"), true)
})

test('Single-OWNER i18n keys and Khmer toast mappings are defined and synchronized', () => {
  const en = readJson('src/locales/en.json')
  const km = readJson('src/locales/km.json')
  const i18nSrc = readText('src/i18n/index.js')

  assert.ok(en.users.singleOwnerHint)
  assert.ok(km.users.singleOwnerHint)
  assert.ok(en.users.cannotDeleteOwner)
  assert.ok(km.users.cannotDeleteOwner)

  assert.deepEqual(
    collectLeafKeys(en.users),
    collectLeafKeys(km.users),
    'en.json and km.json "users" keys must stay 100% in sync',
  )

  assert.equal(
    i18nSrc.includes(
      "'only one owner account is allowed in the system': 'ប្រព័ន្ធអនុញ្ញាតឱ្យមានគណនីម្ចាស់ហាង (OWNER) តែមួយគត់'",
    ),
    true,
  )
  assert.equal(
    i18nSrc.includes(
      "'cannot deactivate or demote the only remaining active owner in the system':",
    ),
    true,
  )
  assert.equal(
    i18nSrc.includes("'you cannot demote your own account from owner to staff':"),
    true,
  )
})
