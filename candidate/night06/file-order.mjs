// Call only after checking the existing profile, independently of the provider.
export function fileOrder(config,digits){
 const entered=digits.slice(-3)
 const routes=config.routes||{}
 if(routes[entered]||config.openai)return entered
 const choices=Object.keys(routes).filter(k=>/^\d{3}$/.test(k)&&routes[k]&&(!routes[k].provider||routes[k].provider==='openai'))
 return choices.length===1?choices[0]:entered
}
