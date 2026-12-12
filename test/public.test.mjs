import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { checkSeed, secretsIn } from '../check/check-seed.mjs'
import { fetchPublic } from '../fetch/fetch-public.mjs'
import { loadPublic, loadSeed, SEED_ROOT } from '../index.mjs'

// F47 01: the list of the public seed, the fetch of its snapshots and their check. No test calls FlowLeap: a fake call
// gives each answer.
const FAKE_TOKEN = 'fl_pat_FAKE0123456789abcdefFAKE'
const copies = []
after(() => copies.forEach(dir => rmSync(dir, { recursive: true, force: true })))

/** A writable copy of the package. */
function copy() {
  const root = mkdtempSync(join(tmpdir(), 'seed-public-'))
  copies.push(root)
  cpSync(SEED_ROOT, root, { recursive: true, filter: source => !source.includes('/.git') && !source.includes('/node_modules') })
  return root
}
/** A fake FlowLeap call: the same answer for the same tool and input, unless `change` changes it. */
const fakeCall = (change = body => body) => (tool, input) =>
  change({ docId: input.patent_number, tool, status: 'Examination is in progress', events: [{ code: 'RFE', date: '20240101' }] }, tool, input)
const quiet = () => {}
const errorsOf = root => checkSeed(root).errors
const registerFiles = root => readdirSync(join(root, 'public', 'register')).flatMap(a => readdirSync(join(root, 'public', 'register', a)).map(f => `${a}/${f}`))

/** @returns {Error} The error that `run` throws. */
function thrown(run) {
  try {
    run()
  } catch (error) {
    return error
  }
  throw new assert.AssertionError({ message: 'expected an error' })
}

test('the list holds the 7 seed matters, 2 of their EPO family members and 30 more applications, 13 for each client', () => {
  const set = loadPublic()
  assert.equal(set.applications.length, 39)
  for (const client of ['wago', 'phoenix', 'renishaw']) assert.equal(set.applications.filter(a => a.client === client).length, 13, client)
  assert.deepEqual(set.applications.filter(a => a.source === 'seed').map(a => a.application).sort(), loadSeed().matters.map(m => m.application))
  assert.deepEqual(set.applications.filter(a => a.source === 'family').map(a => [a.application, a.familyOf]), [['EP14724725', 'EP22213933'], ['EP22275123', 'EP23771920']])
  assert.deepEqual(set.tools, ['get_register_biblio', 'get_register_events', 'get_legal_status', 'get_bibliography'])
})

test('before the first fetch the check names one open item of the set and no error', () => {
  const { errors, open } = checkSeed()
  assert.deepEqual(errors, [])
  assert.equal(open.filter(item => item.startsWith('public:')).length, 1)
})

test('a fetch writes the four snapshots of each application, and the check then passes with no open item of the set', () => {
  const root = copy()
  assert.deepEqual(fetchPublic({ root, call: fakeCall(), log: quiet }), { written: 156, unchanged: 0 })
  assert.equal(registerFiles(root).length, 156)
  const snapshot = JSON.parse(readFileSync(join(root, 'public', 'register', 'EP19217537', 'get_register_events.json'), 'utf8'))
  assert.deepEqual(Object.keys(snapshot).sort(), ['body', 'fetchedAt', 'input', 'sha256', 'source', 'tool'])
  assert.deepEqual(snapshot.input, { patent_number: 'EP3680908' })
  const { errors, open } = checkSeed(root)
  assert.deepEqual(errors, [])
  assert.equal(open.filter(item => item.startsWith('public:')).length, 0)
})

test('a second fetch on an unchanged register writes nothing; a changed answer rewrites only its own file', () => {
  const root = copy()
  fetchPublic({ root, call: fakeCall(), log: quiet })
  const before = Object.fromEntries(registerFiles(root).map(f => [f, readFileSync(join(root, 'public', 'register', f), 'utf8')]))
  assert.deepEqual(fetchPublic({ root, call: fakeCall(), log: quiet }), { written: 0, unchanged: 156 })
  for (const [f, text] of Object.entries(before)) assert.equal(readFileSync(join(root, 'public', 'register', f), 'utf8'), text, f)
  const granted = fakeCall((body, tool, input) => (input.patent_number === 'EP4402758' && tool === 'get_legal_status' ? { ...body, status: 'The patent has been granted' } : body))
  assert.deepEqual(fetchPublic({ root, call: granted, log: quiet }), { written: 1, unchanged: 155 })
  assert.deepEqual(errorsOf(root), [])
})

test('a refused call writes nothing for its application', () => {
  const root = copy()
  const refuse = (tool, input) => {
    if (input.patent_number === 'EP4037105' && tool === 'get_legal_status') throw new Error('flowleap get_legal_status: HTTP 402 subscription_required')
    return fakeCall()(tool, input)
  }
  assert.throws(() => fetchPublic({ root, only: ['EP22153970'], call: refuse, log: quiet }), /HTTP 402 subscription_required/)
  assert.equal(existsSync(join(root, 'public', 'register', 'EP22153970')), false)
})

test('an answer that holds a credential is refused: nothing is written, and the error names the kind, never the value', () => {
  const root = copy()
  const leaky = fakeCall((body, tool) => (tool === 'get_register_events' ? { ...body, debug: `Bearer ${FAKE_TOKEN}` } : body))
  const error = thrown(() => fetchPublic({ root, only: ['EP24166598'], call: leaky, log: quiet }))
  assert.match(error.message, /EP24166598 get_register_events: the answer holds a FlowLeap API token, a bearer token/)
  assert.equal(error.message.includes(FAKE_TOKEN), false)
  assert.equal(existsSync(join(root, 'public', 'register', 'EP24166598')), false)
})

test('the check fails on a committed snapshot that holds a credential, and finds each kind of credential', () => {
  const root = copy()
  fetchPublic({ root, call: fakeCall(), log: quiet })
  const file = join(root, 'public', 'register', 'EP22731295', 'get_register_biblio.json')
  const snapshot = JSON.parse(readFileSync(file, 'utf8'))
  writeFileSync(file, `${JSON.stringify({ ...snapshot, input: { ...snapshot.input, note: FAKE_TOKEN } }, null, 2)}\n`)
  assert.deepEqual(errorsOf(root), ['public/register/EP22731295/get_register_biblio.json: holds a FlowLeap API token'])
  const kinds = [
    [FAKE_TOKEN, 'a FlowLeap API token'],
    ['Authorization: Bearer abcdefgh12345678', 'a bearer token'],
    ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature', 'a JSON web token'],
    [JSON.stringify({ access_token: 'x' }), 'a credential field'],
    ['account: someone@example.test', 'an e-mail address'],
  ]
  for (const [text, kind] of kinds) assert.deepEqual(secretsIn(text), [kind], kind)
  // Real register data holds none: the committed snapshots of the seed matters.
  for (const m of loadSeed().matters) for (const s of Object.values(m.register)) assert.deepEqual(secretsIn(JSON.stringify(s)), [], m.application)
})

test('after the first fetch the check fails on a missing, changed, extra or misnamed snapshot', () => {
  const root = copy()
  fetchPublic({ root, call: fakeCall(), log: quiet })
  const dir = join(root, 'public', 'register')
  rmSync(join(dir, 'EP23162803', 'get_register_events.json'))
  const changed = join(dir, 'EP23174449', 'get_legal_status.json')
  const snapshot = JSON.parse(readFileSync(changed, 'utf8'))
  writeFileSync(changed, JSON.stringify({ ...snapshot, body: { ...snapshot.body, status: 'Refused' } }))
  const other = join(dir, 'EP22275167', 'get_register_biblio.json')
  writeFileSync(other, JSON.stringify({ ...JSON.parse(readFileSync(other, 'utf8')), input: { patent_number: 'EP4390327' }, account: 'x' }))
  mkdirSync(join(dir, 'EP99999999'))
  assert.deepEqual(errorsOf(root).sort(), [
    'public/register/EP22275167/get_register_biblio.json: the fields must be body, fetchedAt, input, sha256, source, tool',
    'public/register/EP22275167/get_register_biblio.json: the input is not the publication EP4390328',
    'public/register/EP23162803/get_register_events.json is missing',
    'public/register/EP23174449/get_legal_status.json: body differs from its sha256',
    'public/register/EP99999999: not in public/applications.json',
  ])
})

test('the check fails on a list with a duplicate, an unknown client, a wrong number, a family member of no seed matter, or a seed matter left out', () => {
  const root = copy()
  const file = join(root, 'public', 'applications.json')
  const list = JSON.parse(readFileSync(file, 'utf8'))
  const [first, ...rest] = list.applications
  assert.equal(first.application, 'EP20706232')
  const changed = rest.map(a => {
    if (a.application === 'EP14724725') return { ...a, familyOf: 'EP14724725' }
    if (a.application === 'EP20707404') return { ...a, client: 'siemens' }
    if (a.application === 'EP21746089') return { ...a, publication: 'EP4175781B1' }
    return a
  })
  writeFileSync(file, JSON.stringify({ ...list, applications: [...changed, rest[0]] }))
  assert.deepEqual(errorsOf(root).sort(), [
    'public/applications.json EP14724725: familyOf must name a seed matter',
    'public/applications.json EP20707404: unknown client siemens',
    'public/applications.json EP21746089: publication EP4175781B1 is not an EP publication number without a kind code',
    'public/applications.json: EP21755382 is listed twice',
    'public/applications.json: publication EP4189782 is listed twice',
    'public/applications.json: the seed matter EP20706232 is not listed',
  ])
})

test('a fetch of an application outside the list is refused', () => {
  assert.throws(() => fetchPublic({ root: copy(), only: ['EP99999999'], call: fakeCall(), log: quiet }), /not in public\/applications.json: EP99999999/)
})
