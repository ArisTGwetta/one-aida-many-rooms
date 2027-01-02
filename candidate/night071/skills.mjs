import {calculate} from './calculator.mjs'
import {skillHub} from '../night04/donor/community.mjs'
import {calculator} from '../night04/donor/awake/core.mjs'

const words=(id,label,extra={})=>({id,label,type:'text',required:true,...extra})
const number=id=>words(id,id==='a'?'First whole number':'Second whole number',{type:'number'})
const fieldOK=(f,v)=>!f.required&&!v || (f.type==='number'?Number.isSafeInteger(v):
 typeof v==='string'&&v.trim().length>0&&v.length<=400&&(!f.options||f.options.includes(v)))

export const cardSkill={
 id:'card',title:'Project card',description:'Make a keepsake for the worktable.',
 operations:[{id:'compose',label:'Compose a card',fields:[
  words('title','Heading',{from:'room'}),words('text','Caption',{from:'continuation',acceptResult:true})],
  returns:'A worktable card saved in this room’s tool history. It leaves the project summary and Home unchanged.',
  run:({title,text})=>({title,text})}]
}
export const plugins=[
 {id:'glasses',title:'Glasses',description:'Show one screenshot, photo or PDF page to your companion.',operations:[
 {id:'see',size:4,label:'Look together',cost:'One model call plus any due memory review',fields:[words('question','Question')],returns:'A reply in this room. Only the previewed image is sent with the question.',
 async run({question},s){
  const answer=await s.see(question)
  return {title:'Glasses',text:answer.aida}
 }}]},
 {id:'register',title:'Little facts',description:'Edit, import and search your own table in this room.',operations:[
 {id:'find',size:3,label:'Keyword search',fields:[words('term','Keywords')],returns:'Matching rows only, without opening linked files.',
 async run({term},s){
  const rows=await s.rows(term)
  return {title:'Little facts',text:rows.map(row=>row.join(' · ')).join('\n')||'No matching rows.'}
 }}]},
 {id:'remember',title:'Remember',description:'Search saved memories in this room. Select an exchange to preserve its words.',operations:[
 {id:'find',label:'Find memories',size:3,fields:[words('term','Word or phrase')],returns:'Up to five saved passages in this room.',
 async run({term},scope){
  const matches=await scope.remember(term)
  return {title:'Remember',text:matches.map(x=>x.title+' · '+x.at+'\n'+x.text).join('\n\n')||'No matching memory in this room.'}
 }}]},
 {id:'calculator',title:'Calculator',description:'Use SymPy for calculations, percentages, fractions and algebra. Calculate instead of guessing.',operations:[
 {id:'sympy',label:'SymPy',fields:[words('mode','Operation',{options:['calculate','solve','simplify','factor','expand']}),words('expression','Expression')],
  returns:'Computed answer and expression.',run:({mode,expression})=>calculate(mode,expression)},
 ...['add','subtract'].map(op=>({id:op,size:1,label:op==='add'?'Add':'Subtract',fields:[number('a'),number('b')],
 returns:'Equation and whole-number result on the worktable.',
 async run({a,b},scope){
  const result=await calculator(scope).call('calculator@1',{a,b,op},scope)
  return {title:String(result),text:a+(op==='add'?' + ':' − ')+b+' = '+result}
 }}))]},
 cardSkill,
 {id:'inventory',title:'Inventories',description:'Look up project cards, skills or knowledge in this room and Home.',
 operations:[['knowledge','Knowledge'],['project','Projects'],['skill','Toybox']].map(([kind,label])=>({
  id:kind,label,size:3,fields:[words('term','Keywords')],
  returns:'Up to five matching entries. This lookup does not open a project, invoke a skill or change memory.',
  run({term},s){
   const rows=s.lookup(kind,term)
   return {title:label,text:rows.length?rows.map(x=>JSON.stringify(x,null,2)).join('\n\n'):'No match. Try a different keyword.'}
  }
 }))},
 {id:'crawler',title:'Memory search',description:'Look for an exact phrase in this room.',operations:[
 {id:'search',size:3,label:'Search originals',fields:[words('term','Word or phrase')],
 returns:'Up to five matching exchanges with dates and IDs. Only this room is searched.',
 async run({term},s){
  const matches=(await s.search(term.trim())).slice(-5)
  return {title:matches.length?'Original exchanges':'No matches here',
   text:matches.map(t=>[t.at,t.id,t.user,t.aida].join('\n')).join('\n\n')||'Try another phrase.'}
 }}]},
 {id:'lab',title:'AI Laboratory',description:'One gateway to the tools on Sparks.',
 operations:[
 {id:'image',label:'Create an image',fields:[words('prompt','Scene description')],returns:'Image and generation settings.'},
 {id:'edit',label:'Edit an image',fields:[words('image','Source image reference'),words('change','Requested change')],returns:'Edited image and settings.'}
 ]},
 ...[

 ['snail','Snail','Locate a document','Document description','A recorded location, without opening the file.'],
 ['notes','Post-its','Find a note','Search phrase','Authorized matching notes.'],
 ['theater','Theater','Enter a scene','Story and role','Scene, role context and continuation.'],
 ['consult','Ask Uncle Chatt','Consult','Question','Consultation for review.']
 ].map(([id,title,label,field,returns])=>({id,title,description:label+'.',operations:[{id:'request',size:id==='glasses'?4:2,label,fields:[words('query',field)],returns}]}))
]

export function hopper(scope,list=plugins){
 const entries=[],bindings=new Map(),menu=[]
 for(const skill of list){
  const operations=[]
  for(const op of skill.operations){
   const id=skill.id+'_'+op.id,key=id+'@1'
   const allowed=s=>s===scope&&s.open&&(!op.allowed||op.allowed(s))
   const available=!!op.run&&allowed(scope)
   operations.push({key,size:op.size??2,label:op.label,fields:op.fields,returns:op.returns,available,
    cost:op.cost??(available?'Free · on device':'Unknown'),approval:'Run explicitly',
    reason:available?'':op.reason||'No authorized local connection in this rehearsal.'})
   entries.push({id,title:op.label,version:1})
   if(op.run)bindings.set(key,{allowed,
    input:x=>!!x&&Object.keys(x).every(k=>op.fields.some(f=>f.id===k))&&op.fields.every(f=>fieldOK(f,x[f.id])),
    run:x=>op.run(x,scope),output:r=>typeof r?.title==='string'&&typeof r?.text==='string'})
  }
  menu.push({id:skill.id,title:skill.title,description:skill.description,operations})
 }
 const hub=skillHub(entries,bindings)
 return {menu,async invoke(key,input,approved){
  const op=menu.flatMap(s=>s.operations).find(o=>o.key===key)
  if(!approved||!op?.available)throw Error('Operation not approved or unavailable')
  const result=await hub.call(key,input,scope)
  return {operation:key,at:new Date().toISOString(),status:'completed',result:{title:result.title,text:result.text}}
 }}
}
