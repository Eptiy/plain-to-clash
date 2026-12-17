import { readFileSync as read, writeFileSync as write, mkdirSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { isIP } from 'node:net'
import assert from 'node:assert/strict'

const lists = [
  ['general', 'list-general.txt', 'domain'],
  ['google', 'list-google.txt', 'domain'],
  ['exclude', 'list-exclude.txt', 'domain'],
  ['ipset-all', 'ipset-all.txt.backup', 'ipcidr'],
  ['ipset-exclude', 'ipset-exclude.txt', 'ipcidr']
]
const upstream = 'Flowseal/zapret-discord-youtube'
const dir = '.build'
mkdirSync(dir, {recursive:true})
const fetchFile = url => execFileSync('curl', ['-fsSL','--retry','3','--max-time','90',url], {maxBuffer:32*1024*1024})
if (process.argv[2] !== '--offline') {
  const sha = execFileSync('git', ['ls-remote','--exit-code','https://github.com/'+upstream+'.git','refs/heads/main'],
    {encoding:'utf8',timeout:60000}).split(/\s/)[0]
  assert.match(sha, /^[a-f0-9]{40}$/)
  console.log('Flowseal', sha)
  for (const path of [...lists.map(([,file])=>'lists/'+file), 'LICENSE.txt']) {
    write(dir+'/'+path.split('/').pop(), fetchFile('https://raw.githubusercontent.com/'+upstream+'/'+sha+'/'+path))
  }
}

function normalize(entry, type) {
  if (type === 'domain') {
    const exact = entry.startsWith('^')
    const name = entry.slice(exact ? 1 : 0).toLowerCase()
    assert(name.length <= 253 && name.includes('.') && !isIP(name) &&
      name.split('.').every(label => /^[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?$/.test(label)), entry)
    return (exact ? '' : '+.') + name
  }
  const [addr, bits, ...extra] = entry.split('/')
  const version = isIP(addr)
  const max = version === 4 ? 32 : 128
  assert(version && !addr.includes('%') && !extra.length, entry)
  const prefix = bits ?? String(max)
  assert(/^[1-9]\d*$/.test(prefix) && Number(prefix) <= max, entry)
  return addr+'/'+prefix
}
assert.equal(normalize('^dns.google','domain'),'dns.google')
assert.equal(normalize('Example.org','domain'),'+.example.org')
assert.equal(normalize('::1','ipcidr'),'::1/128')
assert.throws(()=>normalize('0.0.0.0/0','ipcidr'))
assert.throws(()=>normalize('*.com','domain'))

// Mihomo merges adjacent CIDRs. Compare the union of half-open intervals.
function coverage(entries) {
  const ranges = entries.map(entry => {
    const [addr, bits] = entry.split('/')
    const v4 = isIP(addr) === 4
    let value
    if (v4) value = addr.split('.').reduce((n,b)=>n*256n+BigInt(b),0n)
    else {
      const canonical = new URL('http://['+addr+']/').hostname.slice(1,-1)
      const [left,right] = canonical.split('::').map(part=>part ? part.split(':') : [])
      const words = right ? [...left,...Array(8-left.length-right.length).fill('0'),...right] : left
      value = BigInt('0x'+words.map(word=>word.padStart(4,'0')).join(''))
    }
    const width = 1n << BigInt((v4 ? 32 : 128)-Number(bits))
    assert(value % width === 0n, 'Host bits set: '+entry)
    const start = value + (v4 ? 0n : 1n << 33n)
    return [start,start+width]
  }).sort(([a],[b])=>a<b ? -1 : a>b ? 1 : 0)
  const result = []
  for (const [start,end] of ranges) {
    const last = result.at(-1)
    if (!last || start > last[1]) result.push([start,end])
    else if (end > last[1]) last[1] = end
  }
  return result
}
assert.deepEqual(coverage(['::/128','::1/128']),coverage(['::/127']))
assert.notDeepEqual(coverage(['::/128']),coverage(['::/127']))
const rows = [], providers = ['rule-providers:']
const root = 'https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/'
for (const ext of ['txt','yaml','mrs']) mkdirSync('rules/'+ext,{recursive:true})
for (const [suffix, file, type] of lists) {
  const name = 'flowseal-'+suffix
  const lines = read(dir+'/'+file,'utf8').split(/\r?\n/).map(s=>s.split('#')[0].trim()).filter(Boolean)
  const entries = [...new Set(lines.map(s=>normalize(s,type)))].sort()
  const [txt,yaml,mrs] = ['txt','yaml','mrs'].map(ext=>'rules/'+ext+'/'+name+'.'+ext)
  assert(entries.length && !(entries.length === 1 && entries[0] === '203.0.113.113/32'), file)
  if (existsSync(txt) && process.env.ALLOW_SHRINK !== 'true') {
    const previous = read(txt,'utf8').trim().split('\n').length
    assert(entries.length >= previous * 0.7, file+' lost over 30% of entries')
  }
  write(txt,entries.join('\n')+'\n')
  write(yaml,"payload:\n"+entries.map(s=>"  - '"+s+"'\n").join(''))
  const convert = (format,from,to) => execFileSync(process.env.MIHOMO || 'mihomo',
    ['convert-ruleset',type,format,from,to], {stdio:'inherit'})
  convert('text',txt,mrs)
  convert('yaml',yaml,dir+'/yaml.mrs')
  assert(read(mrs).equals(read(dir+'/yaml.mrs')), 'TXT/YAML mismatch '+name)
  convert('mrs',mrs,dir+'/roundtrip.txt')
  const decoded = read(dir+'/roundtrip.txt','utf8').trim().split(/\r?\n/).sort()
  const compare = type === 'domain' ? data=>data : coverage
  assert.deepEqual(compare(decoded),compare(entries),name+' MRS roundtrip failed')
  const size = path=>read(path).length
  const link = path=>'['+size(path)+']('+root+path+')'
  const saved = (100*(1-size(mrs)/size(yaml))).toFixed(1)
  rows.push(['['+name+'](https://github.com/'+upstream+'/blob/main/lists/'+file+')',type,entries.length,link(txt),link(yaml),link(mrs),saved+'%'].join(' | '))
  providers.push('  '+name+':','    type: http','    behavior: '+type,'    format: mrs',
    '    url: '+root+mrs,'    path: ./ruleset/'+name+'.mrs','    interval: 21600')
}
const license = read(dir+'/LICENSE.txt','utf8').replaceAll('\r\n','\n')
assert(license.includes('MIT License') && license.includes('Flowseal'))
write('LICENSE-Flowseal.txt',license.replace(/[ \t]+$/gm,''))
write('providers.yaml',providers.join('\n')+'\n')
write('README.md',read('README.template.md','utf8').replace('<!-- rows -->',rows.join('\n')))
console.log(rows.join('\n'))
