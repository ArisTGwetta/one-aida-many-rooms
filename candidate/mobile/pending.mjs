export function pendingMessage(error){
  const message=error?.message??"";
  let detail="Connection or verification failed.";
  if(/^Timeout at (stage file|check stage|send content|verify content|commit revision|reserve ID|upload revision|read record|create folder|check folder|list revisions)$/.test(message))detail=message+".";
  else if(message.startsWith("Conflicting room"))detail="Conflicting room revisions. Both copies preserved.";
  else if(message.startsWith("No strong revision"))detail="No revision tag. Overwrite blocked.";
  else if(/changed on another device|newer version/.test(message))detail="Conflicting revision. Overwrite blocked.";
  else if(/readback|read-back|write unconfirmed/i.test(message))detail="Readback did not confirm the update.";
  else if(/expired|401/.test(message))detail="Authorization expired.";
  else if(/^Drive request failed \(\d{3}\)/.test(message))detail=message.split(".")[0]+".";
  else if(message.startsWith("Existing exchanges"))detail="History differs. Write blocked.";
  else if(message.startsWith("Incomplete room"))detail="Incomplete revision list.";
  else if(message.startsWith("Untrusted lab"))detail="Record ownership check failed.";
  else if(message.startsWith("Ambiguous"))detail="Incomplete or ambiguous Drive list.";
  else if(error instanceof TypeError)detail="Network or browser request failed.";
  const stage=["read current","compare history","reserve ID","upload revision","read back"].includes(error?.saveStage)?error.saveStage:"verify";
  const step=["stage file","check stage","send content","verify content","commit revision","check folder","read record","list revisions"].includes(error?.requestStep)?error.requestStep:stage;
  return "Save unconfirmed ("+step+"). "+detail+" Keep this tab open. Disconnect discards the pending attempt.";
}
