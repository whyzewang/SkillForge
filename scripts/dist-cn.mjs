// One-command packaging for networks where GitHub downloads are slow.
// Uses npmmirror for Electron and electron-builder tool binaries.
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

process.env.ELECTRON_BUILDER_BINARIES_MIRROR ??=
  'https://npmmirror.com/mirrors/electron-builder-binaries/'

const cli = resolve('node_modules/electron-builder/cli.js')
const child = spawn(
  process.execPath,
  [cli, '--win', '--config', 'electron-builder.cn.yml'],
  { stdio: 'inherit', env: process.env }
)

child.on('exit', (code) => {
  process.exit(code ?? 1)
})
