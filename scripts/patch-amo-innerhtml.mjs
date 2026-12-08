import fs from 'node:fs'
import path from 'node:path'

const roots = ['dist', 'dist-firefox'].filter((dir) => fs.existsSync(dir))

// This app never uses dangerouslySetInnerHTML. React DOM's production bundle
// includes innerHTML assignments for that feature and for a script-element
// creation workaround; AMO flags them. Replace them with safe DOM APIs.
const replacements = [
  {
    // React script-element creation workaround.
    from: 'n.innerHTML="<script><\\/script>"',
    to: 'n.appendChild(f.createElement("script"))',
  },
  {
    // React dangerouslySetInnerHTML assignment (two code paths).
    // No app code uses dangerouslySetInnerHTML; clear content safely.
    from: 'n?.__html!==u&&(l.innerHTML=u)',
    to: 'n?.__html!==u&&(l.textContent="")',
  },
]

let total = 0
for (const root of roots) {
  for (const file of fs.readdirSync(path.join(root, 'assets'))) {
    if (!file.endsWith('.js')) continue
    const full = path.join(root, 'assets', file)
    let source = fs.readFileSync(full, 'utf8')
    let changed = 0
    for (const { from, to } of replacements) {
      const parts = source.split(from)
      if (parts.length > 1) {
        changed += parts.length - 1
        source = parts.join(to)
      }
    }
    if (changed) {
      fs.writeFileSync(full, source)
      console.log(`${full}: ${changed} replacements`)
      total += changed
    }
  }
}

if (total === 0) {
  console.error('No innerHTML patterns patched. Build output may have changed.')
  process.exit(1)
}
