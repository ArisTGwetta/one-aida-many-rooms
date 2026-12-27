import {open} from './sync.mjs'

const cases={
 home:['Coordinate the two projects.','Use a cedar tray for project notes.','Sort the project notes.','Check both lists.'],
 garden:['Grow a red rose gift garden.','Use copper labels for each variety.','Sketch a bed for 42 roses.','Revise the sketch for 48 roses.'],
 watch:['Compare lightweight cameras.','Check the linen carry strap.','Compare two cameras.','Check the return window.']
}
const check=(ok,text)=>{if(!ok)throw Error('Trace failed · '+text)}
const contains=(x,text)=>JSON.stringify(x).includes(text)
export async function run(drive,progress=()=>{}){
 const channel='trace-'+crypto.randomUUID()
 const report={channel,rooms:{},nights:[]}
 for(const [k,[goal,marker]] of Object.entries(cases))report.rooms[k]={goal,marker,turns:[]}
 for(let n=1;n<=3;n++){
  progress('Night '+n+' of 3 · reading Drive')
  const session=await open(drive,channel),{c}=session
  const night={night:n,rooms:{}}
  for(const [k,[goal,marker,next,revision]] of Object.entries(cases)){
   if(c.k!==k)c.enter(k)
   const row=report.rooms[k]
   const turns=[
    n===1?[goal,'goal']:['Review our plan for day '+n],
    ['Check available time on day '+n],
    [n===1?marker:'Keep the work area clear on day '+n],
    ['Allow time for a second look.'],
    ['Compare the alternatives.'],
    ['Keep the plan simple.'],
    [n===1?next:revision,'next'],['Goodnight']]
   for(const [i,[text,kind]] of turns.entries()){
    if(k==='garden'&&n===1&&i===5)await c.invoke('calculator_add@1',{a:37,b:5},true)
    const t=await c.send(text,kind)
    if(t.user===marker)row.source=t.id
    const r=c.current,num=r.ids.length
    const entry={num,id:t.id,text,recent:r.ids.slice(-4).includes(row.source),short:r.short.includes(marker),long:r.long.includes(marker)}
    row.turns.push(entry)
    check(entry.recent===(num>=3&&num<7)&&entry.short===(num>=7&&num<11)&&entry.long===(num>=11&&num<21),k+' turn '+num)
   }
  }
  const manifest=c.stage()
  check(!contains(manifest,'Goodnight'),'reference-only stage')
  progress('Night '+n+' · saving staged evidence')
  await session.save()
  const sleeper=await open(drive,channel,false)
  check(sleeper.c.data.stage===manifest.id,'stage readback')
  sleeper.c.finish()
  await sleeper.save()
  progress('Night '+n+' · verifying cold wake')
  const {c:fresh}=await open(drive,channel,false)
  check(fresh.data.night===n+1&&!fresh.data.stage,'published night')
  for(const [k,[goal,marker,next,revision]] of Object.entries(cases)){
   if(fresh.k!==k)fresh.enter(k)
   const r=fresh.current,p=r.provenance,source=report.rooms[k].source
   check(r.covered.length===n*8&&p.committed.length===8&&fresh.packet().recent.length===0,'coverage')
   check(r.long.includes(goal)&&r.continuation===(n===1?next:revision),'goal and next')
   check(fresh.read(r.position.exchange).user==='Goodnight','literal bookmark')
   check(fresh.scope.search(marker).length===1&&fresh.read(source).user===marker,'archive')
   check(p.journal.short===r.short&&p.journal.long===r.long&&p.stewardInput.long===r.long,'journal')
   if(k!=='home')check(fresh.data.cards[k]===p.librarian,'card')
   if(k==='garden')check(r.insights.length===1,'calculation insight')
   for(const [other,[,token]] of Object.entries(cases))if(other!==k)check(!contains(fresh.packet(),token),'isolation')
   night.rooms[k]={source,archive:true,diary:p.diary.includes(marker),journal:contains(p.journal,marker),
    library:p.librarian.includes(marker),stewardInput:contains(p.stewardInput,marker),stewardOutput:contains(p.steward,marker),
    long:r.long,short:r.short,next:r.continuation,card:p.librarian,coverage:r.covered.length,trace:p}
  }
  report.nights.push(night)
 }
 return report
}
