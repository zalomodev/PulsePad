// Local, deterministic filename/category hints. No audio or titles leave the PC.
export function soundIdentity(track){
 const text=(track.name+' '+(track.category||'')).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 if(track.kind==='spotify')return {icon:'music',tone:2};
 const rules=[[/risas?|laugh|jajaja|meme|funny|bruh|xd\b/,'smile',3],[/aplaus|clap|cheer|victory|win\b/,'sparkles',0],[/alarm|alert|error|warning|sirena|notif/,'bell',4],[/horn|bocina|airhorn|trompeta/,'horn',3],[/game|juego|roblox|minecraft|battle|gamer/,'game',1],[/voz|voice|speech|dialog|habla|vocal/,'mic',2],[/lluvia|rain|nature|relax|chill|ambient|sleep/,'cloud',2],[/bass|trap|reggaeton|bad bunny|dembow|phonk|epic/,'flame',4],[/piano|classic|clasica|instrumental/,'piano',1],[/drum|beat|bateria|percusion/,'drum',3],[/gato|cat\b|meow|miau/,'cat',0]];
 for(const [match,icon,tone] of rules)if(match.test(text))return {icon,tone};
 let hash=0;for(const char of text)hash=(hash*31+char.charCodeAt(0))>>>0;
 return {icon:'music',tone:hash%6};
}
