// PostToolUse (Write|Edit): format the file Claude just changed.
// Never blocks: a formatting failure must not interrupt the work.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

try {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd
  const file = path.resolve(root, input.tool_input.file_path)
  const relative = path.relative(root, file)
  const isInProject = !relative.startsWith('..') && !path.isAbsolute(relative)

  // Prettier is installed in the workspace packages, not at the repo root.
  const prettier = ['app', 'api']
    .map((pkg) => path.join(root, pkg, 'node_modules/prettier/bin/prettier.cjs'))
    .find((bin) => existsSync(bin))

  if (isInProject && prettier) {
    spawnSync(process.execPath, [prettier, '--write', '--ignore-unknown', file], {
      cwd: root,
      stdio: 'ignore',
    })
  }
} catch {
  // Ignore: see the note at the top.
}
