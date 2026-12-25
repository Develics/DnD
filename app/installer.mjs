// Друга половина збірки: іконка й назва всередині .exe, потім встановлювач (потрібен NSIS: команда makensis).
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as ResEdit from 'resedit'

const dir = fileURLToPath(new URL('.', import.meta.url))
const { version } = JSON.parse(readFileSync(`${dir}package.json`, 'utf8'))
const exe = `${dir}dist/pack/win-unpacked/GameMaster.exe`

const pe = ResEdit.NtExecutable.from(readFileSync(exe))
const res = ResEdit.NtExecutableResource.from(pe)
const ico = ResEdit.Data.IconFile.from(readFileSync(`${dir}icon.ico`))
for (const g of ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)) {
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, ico.icons.map((i) => i.data))
}
const v = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0]
const lang = v.getAllLanguagesForStringValues()[0]
const [a, b, c] = version.split('.').map(Number)
v.setFileVersion(a, b, c, 0)
v.setProductVersion(a, b, c, 0)
v.setStringValues(lang, { FileDescription: 'Майстер гри', ProductName: 'Майстер гри', CompanyName: 'Develics', LegalCopyright: 'Develics', InternalName: 'GameMaster', OriginalFilename: 'GameMaster.exe', FileVersion: version, ProductVersion: version })
v.outputToResourceEntries(res.entries)
res.outputResource(pe)
writeFileSync(exe, Buffer.from(pe.generate()))

execFileSync('makensis', ['-V2', '-INPUTCHARSET', 'UTF8', `-DVERSION=${version}`, 'installer.nsi'], { cwd: dir, stdio: 'inherit' })
