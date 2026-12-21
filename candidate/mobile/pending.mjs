export function pendingMessage(error){
  const message=error?.message??"";
  let detail="Connection or verification failed.";
  if(message.startsWith("Conflicting room"))detail="Conflicting room revisions. Both copies preserved.";
  else if(message.startsWith("No strong revision"))detail="No revision tag. Overwrite blocked.";
  else if(/changed on another device|newer version/.test(message))detail="Conflicting revision. Overwrite blocked.";
  else if(/readback|read-back|write unconfirmed/i.test(message))detail="Readback did not confirm the update.";
  else if(/expired|401/.test(message))detail="Authorization expired.";
  else if(/^Drive request failed \(\d{3}\)/.test(message))detail=message.split(".")[0]+".";
  return "Save unconfirmed. "+detail+" Keep this tab open. Disconnect discards the pending attempt.";
}
