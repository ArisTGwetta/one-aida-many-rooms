export async function wakeAida(stage,active){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const load=async name=>{
  const img=new Image()
  img.src='../../ui-facelift/portraits/'+name+'.png'
  await img.decode()
  return img
 }
 stage.classList.add('aida')
 stage.replaceChildren(canvas)
 stage.hidden=false
 try{
  const pair=await Promise.race([Promise.all([load('neutral-eyes-closed'),load('neutral1')]),wait(2500)])
  if(!pair||!active())return
  const [sleep,awake]=pair
  const w=canvas.width=stage.clientWidth,h=canvas.height=stage.clientHeight
  const paint=img=>{
   // Leave the printed mood label outside the frame.
   const height=Math.floor(img.height*.91)
   const scale=Math.min(w/img.width,h/height)
   ctx.clearRect(0,0,w,h)
   ctx.drawImage(img,0,0,img.width,height,(w-img.width*scale)/2,(h-height*scale)/2,img.width*scale,height*scale)
  }
  const step=Math.max(6,Math.round(Math.min(w,h)/55))
  const tiles=[]
  for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step)tiles.push([x,y,Math.random()])
  await wait(200)
  for(let i=0;i<24&&active();i++){
   paint(sleep)
   for(const [x,y,threshold] of tiles){
    if(threshold<=i/23)continue
    ctx.fillStyle=threshold-i/23<.12&&Math.random()<.23?'#456178':'black'
    ctx.fillRect(x,y,step,step)
   }
   await wait(44)
  }
  for(const [frame,ms] of [[sleep,650],[null,175],[awake,1050],[null,170]]){
   if(!active())return
   if(frame)paint(frame)
   else ctx.clearRect(0,0,w,h)
   await wait(ms)
  }
 }catch{/* An unavailable decorative frame must never block entry. */}
 finally{
  if(stage.contains(canvas)){stage.hidden=true;stage.replaceChildren();stage.classList.remove('aida')}
 }
}
