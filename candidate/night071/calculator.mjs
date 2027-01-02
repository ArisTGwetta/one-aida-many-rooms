export const modes=[
 ['calculate','Arithmetic','2 + 8 / 2 - 6'],
 ['calculate','Percentages','3 * 18 * (1 - 10%)'],
 ['calculate','Tax included','150 / (1 + 50%)'],
 ['calculate','Fractions','1/3 + 1/4'],
 ['calculate','Powers and roots','sqrt(81) + 2^3'],
 ['solve','Solve for x','2*x + 5 = 17'],
 ['simplify','Simplify','2*x + 3*x - 1'],
 ['expand','Expand','(x + 3)^2'],
 ['factor','Factor','x^2 - 9']
]
const unavailable='SymPy could not start. Check your connection and retry.'
let worker,pending
export function stopCalculator(){
 worker?.terminate();worker=null
 pending?.(Error('Calculation cancelled.'))
}
export function calculate(mode,expression){
 if(pending)throw Error('Calculator is busy.')
 if(!modes.some(m=>m[0]===mode)||typeof expression!=='string'||!expression.trim()||expression.length>180)throw Error('Choose an operation and enter up to 180 characters.')
 return new Promise((resolve,reject)=>{
  const cold=!worker
  let timer
  const finish=(error,result)=>{
   clearTimeout(timer);pending=null
   if(error)reject(error)
   else resolve(result)
  }
  const fail=message=>{worker?.terminate();worker=null;finish(Error(message))}
  try{worker??=new Worker(new URL('./sympy-worker.js',import.meta.url))}
  catch{return fail(unavailable)}
  pending=finish
  const run=()=>{
   clearTimeout(timer)
   timer=setTimeout(()=>fail('This calculation took too long. Try a simpler expression.'),6000)
   worker.postMessage({mode,expression})
  }
  worker.onerror=()=>fail(unavailable)
  worker.onmessage=({data})=>{
   if(data.ready)return run()
   if(data.offline)return fail(unavailable)
   if(data.invalid)return finish(Error('Check syntax, parentheses and divisors. Use * for multiplication and a supported real expression.'))
   finish(null,{title:data.answer,text:mode+' · '+expression+' → '+data.answer+' · SymPy'})
  }
  if(cold)timer=setTimeout(()=>fail(unavailable),90000)
  else run()
 })
}
