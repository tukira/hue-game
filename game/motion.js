// Analytically integrate a damped velocity, even on a slow frame.
export function createMotion(){
 let speed=0,spin=0
 function reset(){speed=spin=0}
 function advance(dt,target,turn){
   const rate=target===0?17:11
   const dv=(target-speed)*(1-Math.exp(-rate*dt))
   const dw=(turn-spin)*(1-Math.exp(-21*dt))
   speed+=dv
   spin+=dw
   if(Math.abs(speed)<.006&&!target)speed=0
   if(Math.abs(spin)<.01&&!turn)spin=0
   return {distance:.49*(target*dt-dv/rate),turn:dt?turn-dw/(21*dt):0,active:!!(speed||spin)}
 }
 return {advance,reset}
}

export function walkingOptions(button,modal,section,scene){
 const key='hue-walking'
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const prefs={bob:reduced?0:35,fov:64,sound:true,autoTurn:!reduced}
 try{
   const stored=JSON.parse(localStorage.getItem(key))
   if(stored?.bob>=0&&stored.bob<=100)prefs.bob=Number(stored.bob)
   if(stored?.fov>=50&&stored.fov<=85)prefs.fov=Number(stored.fov)
   if(typeof stored?.autoTurn==='boolean')prefs.autoTurn=stored.autoTurn
   if(stored?.sound===false)prefs.sound=false
 }catch{}
 let audio,noise
 function unlock(){
   if(!prefs.sound||!window.AudioContext)return
   if(!audio){
     audio=new AudioContext()
     noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.14),audio.sampleRate)
     const data=noise.getChannelData(0)
     for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   }
   if(audio.state==='suspended')audio.resume().catch(()=>{})
 }
 addEventListener('keydown',unlock)
 addEventListener('pointerdown',unlock)
 function footstep(road){
   if(!prefs.sound||audio?.state!=='running')return
   const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
   source.buffer=noise
   source.playbackRate.value=.93+Math.random()*.14
   filter.type='lowpass'
   filter.frequency.value=road?950:470
   const t=audio.currentTime
   gain.gain.setValueAtTime(0,t)
   gain.gain.linearRampToValueAtTime(.17,t+.008)
   gain.gain.exponentialRampToValueAtTime(.001,t+.123)
   source.connect(filter).connect(gain).connect(audio.destination)
   source.start()
 }
 function apply(){
   scene.configure?.(prefs)
   try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}
 }
 apply()
 button.onclick=()=>{
   modal(`<h2>Di chuyển</h2><div class="walking">
    <p>Giữ Shift khi đi bộ để chạy 1,25×. Xích lô đi 1,75×.</p>
    ${scene.configure?`<label><input type="checkbox" name="autoTurn" ${prefs.autoTurn?'checked':''}> Sa bàn tự xoay và thu phóng theo cảnh</label>
    <label>Độ nhún khi bước <output></output><input type="range" min="0" max="100" step="5" name="bob" value="${prefs.bob}"></label>
    <label>Góc nhìn thứ nhất (FOV) <output></output><input type="range" min="50" max="85" name="fov" value="${prefs.fov}"></label>`:''}
    <label><input type="checkbox" name="sound" ${prefs.sound?'checked':''}> Âm thanh bước chân</label>
    </div>`)
   for(const input of section.querySelectorAll('input')){
     function show(){
       if(input.type==='range')input.parentElement.querySelector('output').value=input.name==='bob'?(prefs.bob?prefs.bob+'%':'Tắt'):prefs.fov+'°'
     }
     show()
     input.oninput=()=>{
       prefs[input.name]=input.type==='checkbox'?input.checked:input.valueAsNumber
       show()
       apply()
       if(input.name==='sound')unlock()
     }
   }
 }
 return footstep
}
