// Presentation receives a phase, never credentials or an entire room.
/** @returns {import('./contracts.ts').Presenter} */
export function portrait(element){
  const frames={welcome:"inviting1",thinking:"happy1",reply:"mischievous1",sleep:"goodbye"};
  return (phase,enabled)=>{
    element.hidden=!enabled;
    if(enabled)element.src="../portraits/"+frames[phase]+".png";
    else element.removeAttribute("src");
  };
}
