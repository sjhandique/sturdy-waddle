import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
function validate(files,previous=null){
 const fail=m=>{throw Error(m)};
 const m=JSON.parse(files["manifest.json"]),r=JSON.parse(files["used-words.json"]);
 if(!Array.isArray(m.puzzles)||m.puzzles.length<1||m.puzzles.length>5)fail("Retain 1–5 puzzles");
 const paths=m.puzzles.map(x=>x.path);
 if(new Set(paths).size!==paths.length||paths.some(x=>!/^puzzles\/\d{3,}\.json$/.test(x)))fail("Invalid or duplicate paths");
 const ordered=[...paths].sort((a,b)=>Number(a.match(/\d+/)[0])-Number(b.match(/\d+/)[0]));
 if(paths.some((x,i)=>x!==ordered[i])||m.latest!==paths.at(-1))fail("Manifest must be oldest to newest, latest last");
 const actual=Object.keys(files).filter(x=>x.startsWith("puzzles/")&&x.endsWith(".json")).sort();
 if(JSON.stringify(actual)!==JSON.stringify([...paths].sort()))fail("Manifest/file mismatch");
 if(!Array.isArray(r.legacy)||!r.published||typeof r.published!=="object")fail("Invalid registry");
 const used=new Set();for(const w of r.legacy){if(!/^[A-Z]{3,13}$/.test(w)||used.has(w))fail("Invalid or duplicate legacy word: "+w);used.add(w)}
 for(const [path,words] of Object.entries(r.published)){if(!/^puzzles\/\d{3,}\.json$/.test(path)||!Array.isArray(words)||words.length<28||words.length>34)fail("Invalid registry record "+path);for(const w of words){if(!/^[A-Z]{3,13}$/.test(w)||used.has(w))fail("Repeated or invalid word: "+w);used.add(w)}}
 const history=Object.keys(r.published).sort((a,b)=>Number(a.match(/\d+/)[0])-Number(b.match(/\d+/)[0]));
 if(JSON.stringify(paths)!==JSON.stringify(history.slice(-5)))fail("Retained puzzles must be the latest five published");
 if(previous){for(const w of previous.legacy)if(!r.legacy.includes(w))fail("Legacy registry removal: "+w);for(const [path,words] of Object.entries(previous.published))if(JSON.stringify(r.published[path])!==JSON.stringify(words))fail("Registry history changed: "+path)}
 for(const item of m.puzzles){
 const p=JSON.parse(files[item.path]);if(typeof p.title!=="string"||p.title!==item.title)fail("Title mismatch "+item.path);
 if(!Array.isArray(p.rows)||p.rows.length!==13||p.rows.some(x=>typeof x!=="string"||!/^[A-Z#]{13}$/.test(x)))fail("Invalid grid "+item.path);
 const s=p.rows.join(""),open=i=>i>=0&&i<169&&s[i]!=="#",entries=[],white=[];
 for(let i=0;i<169;i++){if(!open(i))continue;white.push(i);for(const d of [1,13]){if(d===1?(i%13!==0&&open(i-1)):(i>=13&&open(i-13)))continue;let cells=[];for(let j=i;open(j);j+=d){cells.push(j);if(d===1&&j%13===12)break}if(cells.length===1)continue;if(cells.length<3)fail("Two-letter run at "+i);entries.push({d,cells,w:cells.map(j=>s[j]).join("")})}}
 const words=entries.map(e=>e.w);if(words.length<28||words.length>34||new Set(words).size!==words.length)fail("Invalid answer count or duplicate");
 if(white.some(i=>!entries.some(e=>e.cells.includes(i))))fail("Orphan square");
 if(entries.some(e=>!entries.some(f=>e.d!==f.d&&e.cells.some(i=>f.cells.includes(i)))))fail("Non-interlocking entry");
 const seen=new Set([0]),q=[0];while(q.length){let i=q.pop();for(let j=0;j<entries.length;j++)if(!seen.has(j)&&entries[i].cells.some(k=>entries[j].cells.includes(k))){seen.add(j);q.push(j)}}if(seen.size!==entries.length)fail("Disconnected entries");
 if(!p.clues||JSON.stringify(Object.keys(p.clues).sort())!==JSON.stringify([...words].sort()))fail("Missing or extra clues");
 for(const w of words){const h=p.clues[w];if(!Array.isArray(h)||h.length!==4||h.some(x=>typeof x!=="string"||!x.trim())||new Set(h.map(x=>x.trim().toLowerCase())).size!==4)fail("Invalid clues for "+w)}
 if(JSON.stringify([...words].sort())!==JSON.stringify(r.published[item.path]))fail("Registry mismatch "+item.path);
 }
 return {puzzles:paths.length,registered:used.size};
}
const files=Object.fromEntries(['manifest.json','used-words.json',...fs.readdirSync('puzzles').filter(x=>x.endsWith('.json')).map(x=>'puzzles/'+x)].map(p=>[p,fs.readFileSync(p,'utf8')]));
let previous=null;
if(process.env.BASE_SHA && !/^0+$/.test(process.env.BASE_SHA)){let old;try{old=execFileSync('git',['show',process.env.BASE_SHA+':used-words.json'],{encoding:'utf8',stdio:['ignore','pipe','ignore']});}catch{}if(old)previous=JSON.parse(old);}
console.log('Validation passed:',validate(files,previous));
