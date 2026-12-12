#!/usr/bin/env node
/**
 * Fetches the register snapshots of the public seed (F47) through FlowLeap and writes
 * public/register/<application>/<tool>.json (tool, input, fetchedAt, source, sha256, body) for each application
 * of public/applications.json and each tool of its list.
 *
 * Usage: node fetch/fetch-public.mjs [<application>...]
 * Needs the FlowLeap CLI with an account that has a plan. The CLI reads its own credentials; this script never reads
 * or prints one. It stops at the first refused call, and at an answer that holds a credential, and then writes nothing
 * for that application. A file whose body did not change stays as it is, with its first fetch time, so a second run
 * on an unchanged register writes nothing.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { canonicalJson, secretsIn } from '../check/check-seed.mjs'
import { loadPublic, SEED_ROOT } from '../index.mjs'
import { callTool, snapshot } from './flowleap.mjs'

/**
 * @param {{ root?: string, only?: string[], call?: typeof callTool, log?: (line: string) => void }} [options]
 *   `only` names applications of the list (none: all); `call` runs one FlowLeap tool (a test passes a fake).
 * @returns {{ written: number, unchanged: number }} The counts of the snapshot files.
 */
export function fetchPublic({ root = SEED_ROOT, only = [], call = callTool, log = console.log } = {}) {
  const set = loadPublic(root)
  const unknown = only.filter(a => !set.applications.some(x => x.application === a))
  if (unknown.length > 0) throw new Error(`not in public/applications.json: ${unknown.join(', ')}`)
  let written = 0
  let unchanged = 0
  for (const application of set.applications.filter(a => only.length === 0 || only.includes(a.application))) {
    const snapshots = set.tools.map(tool => {
      const input = { patent_number: application.publication }
      const body = call(tool, input)
      const found = secretsIn(canonicalJson(body))
      if (found.length > 0) throw new Error(`${application.application} ${tool}: the answer holds ${found.join(', ')}; nothing was written for ${application.application}`)
      return snapshot(tool, input, body)
    })
    mkdirSync(application.dir, { recursive: true })
    let changed = 0
    for (const s of snapshots) {
      const file = join(application.dir, `${s.tool}.json`)
      if (existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).sha256 === s.sha256) {
        unchanged += 1
        continue
      }
      writeFileSync(file, `${JSON.stringify(s, null, 2)}\n`)
      written += 1
      changed += 1
    }
    log(`fetch-public: ${application.application}: ${changed} snapshot(s) written, ${snapshots.length - changed} unchanged`)
  }
  return { written, unchanged }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { written, unchanged } = fetchPublic({ only: process.argv.slice(2) })
  console.log(`fetch-public: ${written} written, ${unchanged} unchanged`)
}
