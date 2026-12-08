import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const winRoot = path.resolve(__dirname, '..')
const repoRoot = path.resolve(winRoot, '..')
const srcRes = path.join(repoRoot, 'Resources')
const dstRes = path.join(winRoot, 'resources')
const pubRes = path.join(winRoot, 'src/renderer/public/assets')

function copyDir(from, to) {
  if (!fs.existsSync(from)) return
  fs.mkdirSync(to, { recursive: true })
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const srcPath = path.join(from, entry.name)
    const dstPath = path.join(to, entry.name)
    if (entry.isDirectory()) {
      copyDir(srcPath, dstPath)
    } else {
      fs.copyFileSync(srcPath, dstPath)
    }
  }
}

fs.mkdirSync(dstRes, { recursive: true })
fs.mkdirSync(pubRes, { recursive: true })

// Shared fonts, sound, Self Radio logo
const sharedFiles = [
  'Barlow-Regular.ttf',
  'BarlowCondensed-Regular.ttf',
  'BarlowCondensed-SemiBold.ttf',
  'Punctum-Regular.ttf',
  'VI-radio-selection.wav',
  'SelfRadio.png'
]

for (const file of sharedFiles) {
  const from = path.join(srcRes, file)
  if (fs.existsSync(from)) {
    fs.copyFileSync(from, path.join(dstRes, file))
    fs.copyFileSync(from, path.join(pubRes, file))
  }
}

// Copy Windows app icon assets (PNG + multi-size ICO)
const appAssetsDir = path.join(winRoot, 'assets')
for (const iconFile of ['icon.png', 'icon.ico']) {
  const from = path.join(appAssetsDir, iconFile)
  if (fs.existsSync(from)) {
    fs.copyFileSync(from, path.join(dstRes, iconFile))
  }
}

// Copy GTARadio JSONs and optional Logos directory
const dstLogosDir = path.join(dstRes, 'GTARadio', 'Logos')
const pubLogosDir = path.join(pubRes, 'logos')
fs.rmSync(dstLogosDir, { recursive: true, force: true })
fs.rmSync(pubLogosDir, { recursive: true, force: true })

copyDir(path.join(srcRes, 'GTARadio'), path.join(dstRes, 'GTARadio'))

const skipLogos = process.env.RADIO_DIAL_SKIP_LOGOS === '1'
if (!skipLogos) {
  copyDir(path.join(srcRes, 'GTARadio', 'Logos'), pubLogosDir)

  // Also support RADIO_DIAL_GTA_LOGO_DIR env var or local windows/logos folder
  const extraLogoDirs = [
    process.env.RADIO_DIAL_GTA_LOGO_DIR,
    path.join(winRoot, 'logos')
  ].filter(Boolean)

  for (const dir of extraLogoDirs) {
    if (fs.existsSync(dir)) {
      copyDir(dir, dstLogosDir)
      copyDir(dir, pubLogosDir)
    }
  }
}

const logoCount = fs.existsSync(dstLogosDir)
  ? fs.readdirSync(dstLogosDir).filter((f) => /\.(png|webp|jpg|jpeg|svg)$/i.test(f)).length
  : 0

console.log(
  `[sync-assets] Synced shared resources and ${logoCount} station logo(s)${skipLogos ? ' (clean public build, logos excluded)' : ''}.`
)
