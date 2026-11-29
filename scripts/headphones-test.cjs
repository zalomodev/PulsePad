const {_electron}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=await fs.mkdtemp(path.resolve('test-output/headphones-'));
 await fs.writeFile(path.join(root,'library.json'),JSON.stringify({tracks:[],settings:{send:10,master:80,monitor:true},language:'es'}));
 const env={...process.env,PULSEPAD_DATA:root};delete env.ELECTRON_RUN_AS_NODE;
 const launch=()=>_electron.launch(process.env.PULSEPAD_PACKAGED?{executablePath:process.env.PULSEPAD_EXE||path.resolve('release-next/win-unpacked/PulsePad.exe'),env}:{args:[path.resolve('.')],env});
 let app=await launch();
 try{
  let page=await app.firstWindow();await require('./test-audio.cjs')(page);await page.waitForFunction(()=>document.querySelector('#profile-select').options.length);
  assert.equal(await page.locator('#quick-value').innerText(),'80%');assert.equal(await page.locator('#quick-monitor-value').innerText(),'25%');
  await page.locator('#quick-volume').fill('90');await page.locator('#quick-volume').dispatchEvent('input');
  await page.locator('#quick-monitor').fill('12');await page.locator('#quick-monitor').dispatchEvent('input');
  await page.locator('#headphone-mode').click();assert.equal(await page.locator('#headphone-mode').getAttribute('aria-pressed'),'false');assert.equal(await page.locator('#quick-value').innerText(),'90%');
  await page.locator('#headphone-mode').click();await page.waitForTimeout(350);
  await page.evaluate(()=>{navigator.mediaDevices.enumerateDevices=async()=>[
   {kind:'audiooutput',deviceId:'default',label:'Default - CABLE Input'},{kind:'audiooutput',deviceId:'virtual',label:'CABLE Input'},
   {kind:'audiooutput',deviceId:'headset',label:'Headphones USB'},{kind:'audioinput',deviceId:'default',label:'Default - Steam Streaming Microphone'},
   {kind:'audioinput',deviceId:'virtual-mic',label:'Steam Streaming Microphone'},{kind:'audioinput',deviceId:'physical-mic',label:'USB Microphone'}];});
  await page.locator('#settings-toggle').click();await page.locator('#refresh').click();
  assert.equal(await page.locator('#speakers').inputValue(),'headset');assert.equal(await page.locator('#microphone').inputValue(),'physical-mic');
  assert.equal(await page.locator('#speakers option[value="virtual"]').count(),0);await page.locator('#settings-close').click();
  const result=await page.evaluate(async()=>{
   const {SoundEngine}=await import('./engine.js');const warnings=[],engine=new SoundEngine(()=>{},message=>warnings.push(message));
   engine.broadcast=true;engine.cableId='default';await Promise.all([engine.init(),engine.init()]);
   const ctx=engine.ctx,osc=ctx.createOscillator(),signal=ctx.createGain();signal.gain.value=.1;osc.frequency.value=440;osc.connect(signal);signal.connect(engine.music);osc.start();
   const meters=engine.outputs.map(audio=>{const source=ctx.createMediaStreamSource(audio.srcObject),meter=ctx.createAnalyser();meter.fftSize=4096;source.connect(meter);return meter;});
   const read=async()=>{await new Promise(resolve=>setTimeout(resolve,350));return meters.map(meter=>{const data=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(data);return Math.sqrt(data.reduce((sum,value)=>sum+value*value,0)/data.length);});};
   const baseline=await read();engine.setMonitorVolume(.05);const quieter=await read();engine.setMonitorVolume(0);const mutedLocal=await read();
   engine.setMonitorVolume(.25);engine.setSendVolume(0);const mutedSend=await read();
   const voice=ctx.createOscillator(),voiceSignal=ctx.createGain();voice.frequency.value=220;voiceSignal.gain.value=.04;voice.connect(voiceSignal);voiceSignal.connect(engine.voiceGain);voice.start();const voiceAtZero=await read();
   signal.gain.value=0;engine.setSendVolume(1.5);const voiceAtBoost=await read();
   engine.speakerId='missing-headset';engine.outputs[0].setSinkId=async()=>{throw new Error('Injected disconnected headset');};const failedMonitor=await engine.route();
   engine.speakerId='default';engine.outputs[0].setSinkId=async()=>{};engine.cableId='missing-cable';engine.outputs[1].setSinkId=async()=>{throw new Error('Injected disconnected cable');};const failedSend=await engine.route();
   engine.outputs[1].setSinkId=async()=>{};engine.cableId='default';await engine.route();await ctx.suspend();await engine.init();const resumed=ctx.state;
   osc.stop();voice.stop();engine.monitor=false;engine.broadcast=false;await engine.route();let noOutput=false;try{await engine.play({id:'silent',name:'test',url:'',volume:1});}catch(error){noOutput=/salida|output/.test(error.message);}
   await Promise.all([ctx.close(),engine.sendContext.close()]);return {baseline,quieter,mutedLocal,mutedSend,voiceAtZero,voiceAtBoost,failedMonitor,failedSend,resumed,noOutput,warnings};
  });
  const near=(a,b)=>assert.ok(Math.abs(a-b)<Math.max(.001,Math.abs(b)*.15),`${a} differs from ${b}`);
  assert.ok(result.baseline[1]>result.baseline[0]*2.5);near(result.quieter[0]/result.baseline[0],.2);near(result.quieter[1],result.baseline[1]);
  assert.ok(result.mutedLocal[0]<.0001);near(result.mutedLocal[1],result.baseline[1]);assert.ok(result.mutedSend[1]<.0001);near(result.mutedSend[0],result.baseline[0]);
  assert.ok(result.voiceAtZero[1]>.01);near(result.voiceAtZero[1],result.voiceAtBoost[1]);
  assert.equal(result.failedMonitor.monitor,false);assert.equal(result.failedMonitor.broadcast,true);assert.equal(result.failedSend.monitor,true);assert.equal(result.failedSend.broadcast,false);assert.equal(result.resumed,'running');assert.equal(result.noOutput,true);
  await page.screenshot({path:path.resolve('test-output/headphones-es.png')});
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(950,650));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await app.close();app=await launch();page=await app.firstWindow();await page.waitForFunction(()=>document.querySelector('#profile-select').options.length);
  assert.equal(await page.locator('#quick-value').innerText(),'90%');assert.equal(await page.locator('#quick-monitor-value').innerText(),'12%');assert.equal(await page.locator('#headphone-mode').getAttribute('aria-pressed'),'true');
  await page.locator('#quick-volume').fill('0');await page.locator('#quick-volume').dispatchEvent('input');await page.waitForTimeout(350);await app.close();app=await launch();page=await app.firstWindow();await page.waitForFunction(()=>document.querySelector('#profile-select').options.length);assert.equal(await page.locator('#quick-value').innerText(),'0%');
  console.log('PASS: real Web Audio stream levels, independent local/send mute and gains, voice unaffected by music send, concurrent init, isolated destination failures, resume, old settings migration and persistence. Hardware/game reception is not measured.');
 }finally{await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
