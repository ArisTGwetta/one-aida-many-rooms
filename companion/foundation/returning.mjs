export function welcomeBack(elapsedMs){
  if(!Number.isFinite(elapsedMs)||elapsedMs<0)return null;
  const minutes=Math.floor(elapsedMs/60000);
  const [count,unit]=minutes>=1440?[Math.floor(minutes/1440),"day"]:
    minutes>=60?[Math.floor(minutes/60),"hour"]:[minutes,"minute"];
  const ago=minutes===0?"less than a minute":count+" "+unit+(count===1?"":"s");
  return "Last exchange here · "+ago+" ago. I’m glad we’re friends. What shall we get up to today?";
}
