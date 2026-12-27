export const makeReview = hash => function review(s,prior=[]){
 const questions=s.questions.map(q=>({...q,id:hash([s.scopeId,q.topic]),status:'open',text:'User, which '+q.topic+' do you prefer — '+q.alternatives.join(' or ')+'?'}))
 const resolved=prior.filter(p=>!questions.some(q=>q.id===p.id)).map(p=>({...p,status:'resolved'}))
 return {scope:s.scopeId,confidence:'rule-based',action:'review',questions:[...questions,...resolved],
 newQuestions:questions.filter(q=>!prior.some(p=>p.id===q.id)),open:s.open,closed:s.closed,work:s.work,
 discrepancies:s.discrepancies,candidates:s.beliefs,insights:s.insights,trends:[],evidence:s.boundary}
}
