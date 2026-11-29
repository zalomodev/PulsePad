import {t as tr} from './i18n.js';
// Audio engine: one source per clip, two independently routed stereo buses.
export class SoundEngine {
  constructor(onChange,onError) {this.onChange=onChange;this.onError=onError;this.active=new Map();this.master=.8;this.voiceVolume=.8;this.sendVolume=.8;this.monitorVolume=.25;this.monitor=true;this.broadcast=false;this.speakerId='default';this.cableId='';this.routing=Promise.resolve();this.routeState={monitor:false,broadcast:false,errors:[]};}
  async init() {
    if(this.initializing)return this.initializing;
    if(this.ctx){await this.ctx.resume();await this.route();return;}
    this.initializing=this.initialize();
    try{await this.initializing;}finally{this.initializing=null;}
  }
  async initialize() {
    this.ctx=new AudioContext({sampleRate:48000,latencyHint:'interactive'});
    this.music=this.ctx.createGain();this.music.gain.value=this.master;
    this.monitorGain=this.ctx.createGain();this.callGain=this.ctx.createGain();this.voiceGain=this.ctx.createGain();this.voiceGain.gain.value=this.voiceVolume;
    this.sendMusic=this.ctx.createGain();this.sendMusic.gain.value=this.sendVolume;
    this.monitorGain.gain.value=0;this.callGain.gain.value=0;
    this.music.connect(this.monitorGain);this.music.connect(this.sendMusic);this.sendMusic.connect(this.callGain);this.voiceGain.connect(this.callGain);
    this.voiceMeter=this.ctx.createAnalyser();this.voiceMeter.fftSize=256;this.voiceGain.connect(this.voiceMeter);
    this.meter=this.ctx.createAnalyser();this.meter.fftSize=256;this.music.connect(this.meter);
    this.outputs=[];
    for(const bus of [this.monitorGain,this.callGain]) {
      const compressor=this.ctx.createDynamicsCompressor();compressor.threshold.value=-2;compressor.knee.value=0;compressor.ratio.value=20;compressor.attack.value=.003;compressor.release.value=.12;
      const dest=this.ctx.createMediaStreamDestination();bus.connect(compressor);compressor.connect(dest);
      const audio=new Audio();audio.srcObject=dest.stream;this.outputs.push(audio);
    }
    await this.ctx.resume();await this.route();
  }
  route() {
    if(!this.ctx)return Promise.resolve(this.routeState);
    // Serialize changes and isolate failures: a disconnected headset cannot mute the game.
    const run=async()=>{
      const destinations=[{enabled:this.monitor,id:this.speakerId||'default',gain:this.monitorGain},{enabled:this.broadcast&&!!this.cableId,id:this.cableId,gain:this.callGain}];
      const results=await Promise.all(destinations.map(async(config,index)=>{
        const audio=this.outputs[index];
        if(!config.enabled){config.gain.gain.value=0;audio.pause();return {ok:false};}
        try{if(audio.sinkId!==config.id||audio.paused){config.gain.gain.value=0;await audio.setSinkId(config.id);audio.volume=1;audio.muted=false;await audio.play();}config.gain.gain.setTargetAtTime(index===0?this.monitorVolume:1,this.ctx.currentTime,.015);return {ok:true};}
        catch(error){config.gain.gain.value=0;audio.pause();return {ok:false,error:{bus:index===0?'monitor':'broadcast',message:tr(index===0?'No se pudo abrir la salida de audífonos. Revisa el dispositivo de escucha.':'No se pudo abrir la salida al juego. Revisa el cable virtual.')+' '+error.message}};}
      }));
      this.routeState={monitor:results[0].ok,broadcast:results[1].ok,errors:results.flatMap(result=>result.error?[result.error]:[])};
      for(const error of this.routeState.errors)this.onError?.(error.message);
      return this.routeState;
    };
    this.routing=this.routing.catch(()=>{}).then(run);return this.routing;
  }
  setVolume(v){this.master=v;if(this.music)this.music.gain.setTargetAtTime(v,this.ctx.currentTime,.015);}
  setVoiceVolume(v){this.voiceVolume=v;if(this.voiceGain)this.voiceGain.gain.setTargetAtTime(v,this.ctx.currentTime,.015);}
  setMonitorVolume(v){this.monitorVolume=Math.max(0,Math.min(1,Number.isFinite(v)?v:0));if(this.monitorGain&&this.routeState.monitor)this.monitorGain.gain.setTargetAtTime(this.monitorVolume,this.ctx.currentTime,.015);}
  setSendVolume(v){this.sendVolume=Math.max(0,Math.min(2,Number.isFinite(v)?v:0));if(this.sendMusic)this.sendMusic.gain.setTargetAtTime(this.sendVolume,this.ctx.currentTime,.015);}
  async play(track,exclusive=true) {
    if(this.active.has(track.id)){this.stop(track.id);return;}
    await this.init();
    if(!this.routeState.monitor&&!this.routeState.broadcast)throw new Error(tr('No hay una salida de audio activa. Activa los audífonos o el envío al juego.'));
    if(exclusive)this.stopAll();
    const audio=new Audio(track.url);audio.loop=track.loop;audio.preload='auto';
    const source=this.ctx.createMediaElementSource(audio),gain=this.ctx.createGain();gain.gain.value=track.volume;
    source.connect(gain);gain.connect(this.music);
    this.active.set(track.id,{audio,source,gain,track});
    audio.onended=()=>this.stop(track.id);
    audio.onerror=()=>{this.stop(track.id);this.onError(tr('No se pudo reproducir {name}. Vuelve a importar el archivo.',{name:track.name}));};
    try{await audio.play();this.onChange();}catch(e){this.stop(track.id);throw e;}
  }
  update(track){const p=this.active.get(track.id);if(p){p.track=track;p.gain.gain.setTargetAtTime(track.volume,this.ctx.currentTime,.015);p.audio.loop=track.loop;}}
  stop(id){const p=this.active.get(id);if(!p)return;p.audio.pause();p.audio.onended=null;p.audio.onerror=null;p.audio.removeAttribute('src');p.audio.load();p.source.disconnect();p.gain.disconnect();this.active.delete(id);this.onChange();}
  stopAll(){for(const id of [...this.active.keys()])this.stop(id);}
  async microphone(enabled,id='default') {
    const request=this.micRequest=(this.micRequest||0)+1;
    this.micStream?.getTracks().forEach(t=>t.stop());this.micSource?.disconnect();this.micStream=null;this.micSource=null;
    if(!enabled)return;
    await this.init();
    const stream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:id==='default'?undefined:{exact:id},echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
    if(request!==this.micRequest){stream.getTracks().forEach(track=>track.stop());return;}
    this.micDeviceId=id;
    this.micStream=stream;this.micSource=this.ctx.createMediaStreamSource(stream);this.micSource.connect(this.voiceGain);
  }
  level(meter=this.meter){if(!meter)return 0;const values=new Uint8Array(meter.fftSize);meter.getByteTimeDomainData(values);let peak=0;for(const v of values)peak=Math.max(peak,Math.abs(v-128)/128);return peak;}
}
