// Hosted Windows runners have no usable speaker endpoint. Keep the real Web Audio
// graph and clock, but render to the explicit silent sink in CI. Local tests use
// real device routing unless this opt-in environment variable is set.
module.exports=async page=>{
 if(process.env.PULSEPAD_HEADLESS_AUDIO!=='1')return;
 await page.evaluate(()=>{
  const setSinkId=AudioContext.prototype.setSinkId;
  AudioContext.prototype.setSinkId=function(){return setSinkId.call(this,{type:'none'});};
 });
};
