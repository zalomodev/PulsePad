const {_electron}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=await fs.mkdtemp(path.resolve('test-output/stability-'));await fs.mkdir(path.join(root,'audio'));
 const samples=48000*12,wav=Buffer.alloc(44+samples*4);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(3,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(48000,24);wav.writeUInt32LE(192000,28);wav.writeUInt16LE(4,32);wav.writeUInt16LE(32,34);wav.write('data',36);wav.writeUInt32LE(samples*4,40);for(let i=0;i<samples;i++)wav.writeFloatLE(.08*Math.sin(2*Math.PI*440*i/48000),44+i*4);await fs.writeFile(path.join(root,'audio','tone.wav'),wav);
 const names=['Risa meme','Epic phonk','Chill rain','Voice hello','Gaming win','Piano melody','Drum loop','Notification alarm'];
 await fs.writeFile(path.join(root,'library.json'),JSON.stringify({tracks:Array.from({length:80},(_,i)=>({id:'demo-'+i,file:'tone.wav',name:names[i%8]+' '+(i+1),category:i%2?'Music':'Effects',format:'WAV',volume:.8,hotkey:'',color:i%6})),settings:{layout:'grid'},language:'es'}));
 const env={...process.env,PULSEPAD_DATA:root};delete env.ELECTRON_RUN_AS_NODE;
 const app=await _electron.launch(process.env.PULSEPAD_PACKAGED?{executablePath:process.env.PULSEPAD_EXE,env}:{args:[path.resolve('.')],env});
 try{
  const page=await app.firstWindow();await require('./test-audio.cjs')(page);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.waitForFunction(()=>document.querySelectorAll('.card').length===80);
  assert.equal(await page.locator('[data-id="demo-0"]').getAttribute('data-sound-icon'),'smile');assert.equal(await page.locator('[data-id="demo-2"]').getAttribute('data-sound-icon'),'cloud');
  const result=await page.evaluate(async()=>{
   const {SoundEngine}=await import('./engine.js');const engine=new SoundEngine(()=>{},()=>{});engine.broadcast=true;engine.cableId='default';
   await engine.play({id:'timing',name:'Timing demo',url:(await window.pad.state()).tracks[0].url,volume:.8,loop:true});
   const p=engine.active.get('timing'),audio=p.audio;const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
   const analyzer=engine.sendContext.createAnalyser();analyzer.fftSize=8192;engine.sendSource.connect(analyzer);
   const frequency=()=>{const bins=new Float32Array(analyzer.frequencyBinCount);analyzer.getFloatFrequencyData(bins);let peak=1;for(let i=2;i<bins.length;i++)if(bins[i]>bins[peak])peak=i;return {hz:peak*engine.sendContext.sampleRate/analyzer.fftSize,db:bins[peak]};};
   await wait(400);const first=frequency(),start=audio.currentTime,wall=performance.now();
   for(let i=0;i<6;i++){engine.setMonitorVolume(i%2?.1:.25);await engine.route();await wait(180);}
   const pace=(audio.currentTime-start)/((performance.now()-wall)/1000);audio.playbackRate=1.5;await wait(50);const pinnedRate=audio.playbackRate;
   await engine.sendContext.suspend();await wait(600);await engine.route();await wait(300);const resumed=frequency();
   audio.pause();const pausedAt=audio.currentTime;await wait(250);const pauseDrift=audio.currentTime-pausedAt;await audio.play();await wait(250);const continued=audio.currentTime>pausedAt+.1;
   audio.currentTime=2;await wait(250);const seek=audio.currentTime;
   const direct=engine.outputs.every(output=>!(output instanceof HTMLMediaElement));engine.stopAll();await Promise.all([engine.ctx.close(),engine.sendContext.close()]);
   return {first,resumed,pace,pinnedRate,pauseDrift,continued,seek,direct};
  });
  assert.ok(result.direct);assert.equal(result.pinnedRate,1);assert.ok(Math.abs(result.first.hz-440)<8&&result.first.db>-70);assert.ok(Math.abs(result.resumed.hz-440)<8&&result.resumed.db>-70);assert.ok(result.pace>.85&&result.pace<1.15,JSON.stringify(result));assert.ok(Math.abs(result.pauseDrift)<.05);assert.ok(result.continued);assert.ok(result.seek>=2&&result.seek<2.6);
  await page.locator('[data-id="demo-0"] .pad-play').click();await page.waitForFunction(()=>!document.querySelector('#player').hidden);
  await page.evaluate(()=>{document.querySelector('#toast').hidden=true;document.querySelector('#grid').scrollTop=0;});await page.screenshot({path:path.resolve('test-output/rework-grid.png')});
  await page.locator('#view-list').click();await page.evaluate(()=>document.querySelector('#grid').scrollTop=500);await page.locator('#quick-stop').click();assert.ok(await page.locator('#grid').evaluate(el=>el.scrollTop)>400);
  await page.evaluate(()=>document.querySelector('#grid').scrollTop=0);await page.screenshot({path:path.resolve('test-output/rework-list.png')});
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(950,650));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.locator('#quick-help').isVisible(),true);assert.ok((await page.locator('#grid').boundingBox()).height>250);assert.ok((await page.locator('.quick-controls').boundingBox()).x>=0);await page.screenshot({path:path.resolve('test-output/rework-small.png')});
  assert.deepEqual(errors,[]);console.log('PASS: 80-pad library, semantic icons, grid/list/minimum window, preserved scroll; direct Web Audio output, 440 Hz before/after suspend, normal media clock under routing changes, fixed 1x speed, pause/seek. Physical game capture and the reported intermittent fault are not reproduced by this test.');
 }finally{await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
