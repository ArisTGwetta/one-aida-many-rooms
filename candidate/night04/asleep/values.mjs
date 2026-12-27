export const check=x=>{if(!x)throw Error('Invalid or unauthorized record')}
export const id=x=>typeof x==='string' && /^[a-z0-9][a-z0-9_-]{0,59}$/.test(x) && !(x in Object.prototype)
export const key=s=>[...s.path,s.role?'@'+s.role:''].filter(Boolean).join('.')||'home'
export const parent=s=>key(s.role?{path:s.path}:{path:s.path.slice(0,-1)})
export const unique=a=>[...new Set(a)]
export const publicRoom=s=>s.visibility==='public'&&!s.scope.role
export const order=(a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id)
export const md=x=>JSON.stringify(x,null,2)
