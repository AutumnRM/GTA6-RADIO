import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const winRoot = path.resolve(__dirname, '..')
const nativeDir = path.join(winRoot, 'native')
const binDir = path.join(nativeDir, 'bin')
const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe'

if (!fs.existsSync(csc)) {
  console.error('[build-native] csc.exe not found at', csc)
  process.exit(1)
}

fs.mkdirSync(binDir, { recursive: true })

function needsBuild(src, out) {
  if (!fs.existsSync(out)) return true
  return fs.statSync(src).mtimeMs > fs.statSync(out).mtimeMs
}

function compile(srcName, outName, extraArgs) {
  const src = path.join(nativeDir, srcName)
  const out = path.join(binDir, outName)
  if (!needsBuild(src, out)) {
    console.log(`[build-native] Up to date: ${outName}`)
    return
  }
  console.log(`[build-native] Compiling ${srcName} -> ${outName}...`)
  execFileSync(csc, ['/nologo', '/optimize+', '/target:exe', `/out:${out}`, ...extraArgs, src], {
    stdio: 'inherit'
  })
}

// 1. Hotkey helper
compile('hotkey-helper.cs', 'hotkey-helper.exe', [
  '/r:System.Windows.Forms.dll',
  '/r:System.Web.Extensions.dll'
])

// 2. Windows SMTC + WASAPI + Hardware Bridge
const winmdDir = 'C:\\Windows\\System32\\WinMetadata'
const netDir = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319'
const wpfDir = path.join(netDir, 'WPF')
const winrtRefs = [
  path.join(netDir, 'System.Runtime.WindowsRuntime.dll'),
  path.join(netDir, 'System.Runtime.dll'),
  path.join(winmdDir, 'Windows.Media.winmd'),
  path.join(winmdDir, 'Windows.Foundation.winmd'),
  path.join(winmdDir, 'Windows.Storage.winmd'),
  path.join(wpfDir, 'UIAutomationClient.dll'),
  path.join(wpfDir, 'UIAutomationTypes.dll'),
  'System.Management.dll',
  'System.Drawing.dll',
  'System.Windows.Forms.dll',
  'System.Web.Extensions.dll'
].filter((r) => !path.isAbsolute(r) || fs.existsSync(r))

compile(
  'windows-bridge.cs',
  'windows-bridge.exe',
  winrtRefs.map((r) => `/r:${r}`)
)

console.log('[build-native] Native helpers ready.')
