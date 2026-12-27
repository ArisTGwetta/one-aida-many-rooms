import {md} from './values.mjs'
export const makeDiary = reconcile => function diary(base,history,branch,warnings,receipts=[]){
 const events=history.filter(e=>branch.ids.includes(e.id))
 const end=events.at(-1)
 if(!end)return ''
 const state=reconcile(base,history.slice(0,history.indexOf(end)+1))
 return '# '+end.at+' · '+base.title+' · '+branch.session+' (reconstructed)\n\n'+warnings.join(', ')+'\n\n'+events.map(e=>e.speaker+' — '+e.text+' ['+e.id+']').join('\n\n')+
 '\n\nSignificance — '+state.goal+'\n\n'+md({long:state.long,short:state.short,recent:state.recent,questions:state.questions,open:state.open,receipts})
}
