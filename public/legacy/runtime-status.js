// A batch timestamp is not a connectivity heartbeat. A slow source must not
// turn a successful state response into an assertion that the process stopped.
const RUNTIME_STATUS=Object.freeze({
 connection(scheduler,{failures=0,receivedAt=null}={}){
  return {offline:scheduler?.backgroundRunning===false,stale:failures>=2,responseAt:receivedAt};
 }
});
