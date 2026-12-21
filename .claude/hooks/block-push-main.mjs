// PreToolUse (Bash): block direct pushes to main.
// Exit code 2 blocks the command. Exit code 1 would only show a warning.
//
// This catches mistakes, not every possible shell trick. Branch protection on
// the remote is the real guarantee.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const PROTECTED = 'main'
const WRAPPERS = new Set([
  'sudo',
  'command',
  'env',
  'time',
  'exec',
  'then',
  'do',
  'else',
  'if',
  '!',
])
const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace'])
const PUSH_OPTIONS_WITH_VALUE = new Set([
  '-o',
  '--push-option',
  '--repo',
  '--receive-pack',
  '--exec',
])

// Split a command line into simple commands, each a list of words. Quoted text
// stays in one word, so a commit message that mentions a push is not a push.
function parse(source) {
  const commands = [[]]
  let word = null
  let quote = null
  const endWord = () => {
    if (word !== null) commands[commands.length - 1].push(word)
    word = null
  }
  const text = source.replace(/\\\r?\n/g, ' ')
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quote) {
      if (char === quote) quote = null
      else if (char === '\\' && quote === '"') word += text[++i] ?? ''
      else word += char
    } else if (char === '"' || char === "'") {
      quote = char
      word ??= ''
    } else if (char === '\\') {
      word = (word ?? '') + (text[++i] ?? '')
    } else if (/[;&|(){}`\n]/.test(char)) {
      endWord()
      commands.push([])
    } else if (/\s/.test(char)) {
      endWord()
    } else {
      word = (word ?? '') + char
    }
  }
  endWord()
  return commands.filter((words) => words.length > 0)
}

function git(cwd, ...args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' })
  return result.status === 0 ? result.stdout.trim() : ''
}

const isProtected = (ref) => ref.replace(/^refs\/heads\//, '') === PROTECTED

function pushesToMain(args, cwd, branches) {
  const positional = []
  for (let i = 0; i < args.length; i++) {
    if (/^\d*[<>]/.test(args[i])) continue
    if (args[i] === '--all' || args[i] === '--branches' || args[i] === '--mirror') return true
    if (PUSH_OPTIONS_WITH_VALUE.has(args[i])) i++
    else if (!args[i].startsWith('-')) positional.push(args[i])
  }

  const refspecs = positional.slice(1)
  if (refspecs.length === 0) {
    const target = git(cwd, 'rev-parse', '--abbrev-ref', '@{push}')
    return branches.has(PROTECTED) || target.endsWith(`/${PROTECTED}`)
  }
  return refspecs.some((refspec) => {
    const target = refspec.replace(/^\+/, '').split(':').pop()
    if (target === '' || target.includes('*')) return true
    if (target === 'HEAD' || target === '@') return branches.has(PROTECTED)
    return isProtected(target)
  })
}

function isBlocked(source, startDir) {
  let cwd = startDir
  let branches = null // Branches that may be checked out when the push runs.

  for (const words of parse(source)) {
    let i = 0
    while (i < words.length && (WRAPPERS.has(words[i]) || /^\w+=/.test(words[i]))) i++
    const program = path.basename(words[i] ?? '')
    const args = words.slice(i + 1)

    if (program === 'cd' && args[0]) {
      cwd = path.resolve(cwd, args[0])
      branches = null
      continue
    }
    if (/^(ba|z)?sh$/.test(program)) {
      const flag = args.findIndex((arg) => /^-\w*c$/.test(arg))
      if (flag !== -1 && isBlocked(args[flag + 1] ?? '', cwd)) return true
      continue
    }
    if (program !== 'git') continue

    let dir = cwd
    let j = 0
    while (j < args.length && args[j].startsWith('-')) {
      if (args[j] === '-C') dir = path.resolve(dir, args[j + 1] ?? '')
      j += GIT_OPTIONS_WITH_VALUE.has(args[j]) ? 2 : 1
    }
    const subcommand = args[j]
    const rest = args.slice(j + 1)
    const current =
      dir === cwd && branches ? branches : new Set([git(dir, 'branch', '--show-current')])

    if (subcommand === 'switch' || subcommand === 'checkout') {
      const create = rest.findIndex((arg) => /^-[cCbB]$/.test(arg))
      const target = create !== -1 ? rest[create + 1] : rest.find((arg) => !arg.startsWith('-'))
      // `git checkout <name>` may restore a file, so keep the current branch too.
      const isCertain = create !== -1 || subcommand === 'switch'
      if (target) branches = new Set(isCertain ? [target] : [...current, target])
    } else if (subcommand === 'push' && pushesToMain(rest, dir, current)) {
      return true
    }
  }
  return false
}

const input = JSON.parse(readFileSync(0, 'utf8'))
if (isBlocked(input.tool_input?.command ?? '', input.cwd || process.cwd())) {
  console.error(
    'Direct push to main is forbidden. Push a wh-<number>-<description> branch and open a PR.'
  )
  process.exit(2)
}
