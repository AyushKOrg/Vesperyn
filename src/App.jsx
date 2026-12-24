import React, { useCallback, useEffect, useRef, useState } from 'react';

const MAP_W=96, MAP_H=72, TILE=24, VIEW_W=25, VIEW_H=17;
const START={x:9,y:39};
const NPCS=[
 {id:'mira',name:'Mira',role:'Village Keeper',x:13,y:35,color:'#e5b77e',lines:['The Ash King was once the kingdom’s sworn protector. He opened the Veil beneath the citadel, and something ancient answered. The capital fell in a single night.','My sister guarded the first half of the oath. I kept the second. Find Old Rowan. Together, our memories reveal the Moonstone hidden beneath this village.','Do not mistake this for a simple rescue. The Ash King knows you are coming. Every road north is watched.']},
 {id:'rowan',name:'Old Rowan',role:'Keeper of the First Oath',x:18,y:31,color:'#b8c5a2',lines:['Before the Ash King wore a crown of cinders, he was Prince Vaelor. He tried to command the Veil to bring his family back. The Veil took his heart instead.','Mira and I swore to hide the Moonstone. It is the key to the Whispering Shrine, and the shrine can awaken the Star-forged Blade.','Take the old road east. The Wisp will test whether you carry the courage to use it.']},
 {id:'wisp',name:'The Wisp',role:'Spirit of the Veil',x:38,y:34,color:'#a8e8d4',lines:['You carry two memories and one grief. The Moonstone remembers what the Veil tried to erase.','Place it at the shrine. The Star-forged Blade is not a weapon of strength; it cuts the bond between Vaelor and the darkness.','The Ash King waits beyond the northern gate. Without the blade, the kingdom is lost. With it, there is a chance.']},
 {id:'scout',name:'Captain Edrin',role:'Last Royal Scout',x:57,y:12,color:'#d7a18b',lines:['I was the last scout to see Prince Vaelor before the Veil consumed him. There is still a man buried beneath that crown.','The citadel gate is ahead. If you have the Star-forged Blade, do not hesitate when the Ash King speaks.']}
];
const ENEMIES=[
 {id:'slime1',x:27,y:27,hp:2,name:'Moss Slime',kind:'slime'},
 {id:'wolf1',x:33,y:17,hp:3,name:'Thorn Wolf',kind:'wolf'},
 {id:'shade1',x:43,y:28,hp:3,name:'Gloom Wraith',kind:'shade'},
 {id:'guard1',x:60,y:9,hp:4,name:'Ash Guard',kind:'guard'},
 {id:'guard2',x:64,y:15,hp:4,name:'Ash Guard',kind:'guard'},
 {id:'bat1',x:22,y:18,hp:2,name:'Cave Bat',kind:'bat'},
 {id:'beetle1',x:36,y:25,hp:3,name:'Bramble Beetle',kind:'beetle'},
 {id:'skeleton1',x:49,y:17,hp:3,name:'Hollow Knight',kind:'skeleton'},
 {id:'bat2',x:47,y:35,hp:2,name:'Veil Moth',kind:'moth'},
 {id:'ember-warden',x:82,y:14,hp:9,name:'Ember Warden',kind:'boss',sigil:'ember'},
 {id:'frost-warden',x:82,y:62,hp:9,name:'Frost Warden',kind:'boss',sigil:'frost'},
 {id:'root-warden',x:14,y:62,hp:9,name:'Root Warden',kind:'boss',sigil:'root'}
];
const key=(x,y)=>x+','+y;
const CHESTS=[{x:24,y:34,item:'Health potion'},{x:35,y:18,item:'25 gold'},{x:50,y:31,item:'Moonstone shard'},{x:76,y:20,item:'Health potion'},{x:72,y:57,item:'25 gold'},{x:23,y:65,item:'Health potion'}];
function objectiveFor(g){
 if(!g.mira)return {name:'Mira',target:{x:13,y:35},task:'Find Mira in the village. Walk beside her and press E.'};
 if(!g.rowan)return {name:'Old Rowan',target:{x:18,y:31},task:'Find Old Rowan, press E, then choose LISTEN TO THE TALE.'};
 if(!g.charm)return {name:'Old Well',target:{x:13,y:38},task:'Return to the village well (◉) and press E to uncover the Moonstone.'};
 if(!g.blade)return {name:'Whispering Shrine',target:{x:40,y:38},task:'Travel east to the shrine (✦) and press E to claim the Star-forged Blade.'};
 const trials=[{id:'ember',name:'Ember Warden',target:{x:82,y:14},task:'Cross the Ashen Expanse and defeat the Ember Warden to claim the first seal.'},{id:'frost',name:'Frost Warden',target:{x:82,y:62},task:'Journey into the Frost March and defeat the Frost Warden to claim the second seal.'},{id:'root',name:'Root Warden',target:{x:14,y:62},task:'Descend into the Rootwild and defeat the Root Warden to claim the third seal.'}];
 const next=trials.find(t=>!g.sigils?.[t.id]);
 if(next)return next;
 return {name:'Ashen Citadel',target:{x:64,y:5},task:'All three seals are yours. Return to the Ashen Citadel and confront the Ash King.'};
}
function directionText(from,to){
 const dx=to.x-from.x,dy=to.y-from.y;
 const horizontal=dx>1?'east':dx< -1?'west':'';
 const vertical=dy>1?'south':dy< -1?'north':'';
 return (vertical&&horizontal?vertical+'-'+horizontal:vertical||horizontal||'here')+' · '+Math.abs(dx)+' horizontal, '+Math.abs(dy)+' vertical tiles';
}

function terrain(x,y){
 if(x<0||y<0||x>=MAP_W||y>=MAP_H)return 'void';
 if(x>=72&&y<34)return 'ashen';
 if(x>=72&&y>=34)return 'frost';
 if(x<20&&y>=55)return 'marsh';
 if(x>=20&&x<48&&y>=55)return 'ruins';
 if((x<8&&y<27)||(x>60&&y<27)||(x>8&&x<22&&y<9)||(x>46&&x<59&&y>37))return 'forest';
 if(x>26&&x<35&&y>7&&y<15)return 'lake';
 if(x>7&&x<23&&y>27&&y<42)return 'village';
 if(x>53&&y<20)return 'citadel';
 if(x>31&&x<47&&y>28&&y<42)return 'grove';
 if((x>3&&x<68&&Math.abs(y-(40-Math.floor(x*.38)))<2)||(y>21&&y<24&&x>19&&x<56))return 'path';
 return 'grass';
}
function blocked(x,y){
 const t=terrain(x,y);
 if(t==='void'||t==='lake')return true;
 if(t==='forest'&&((x*7+y*11)%5!==0))return true;
 if(t==='citadel'&&(x===55||x===56)&&y>3&&y<17)return true;
 return false;
}
function sprite(ctx,x,y,kind,color='#d9e7d8',frame=0){
 ctx.save();ctx.translate(Math.round(x),Math.round(y));
 const bob=frame%2?1:0;
 ctx.fillStyle='#07100c';ctx.fillRect(-8,8,16,3);ctx.fillStyle='#16251b';ctx.fillRect(-6,9,12,1);
 if(kind==='hero'){
  // boots and animated legs
  ctx.fillStyle='#30271f';ctx.fillRect(-5,3+bob,4,5);ctx.fillRect(1,3+(1-bob),4,5);
  ctx.fillStyle='#9a7651';ctx.fillRect(-6,6+bob,5,2);ctx.fillRect(1,6+(1-bob),5,2);
  // emerald cloak, tunic, belt and shoulders
  ctx.fillStyle='#173d2a';ctx.fillRect(-7,-7,14,12);ctx.fillRect(-9,-5,3,8);ctx.fillRect(6,-5,3,8);
  ctx.fillStyle='#2d7650';ctx.fillRect(-5,-8,10,11);ctx.fillStyle='#69b77b';ctx.fillRect(-4,-7,2,8);
  ctx.fillStyle='#c6a65f';ctx.fillRect(-5,1,10,2);ctx.fillRect(2,1,2,2);
  // face, hair and hood
  ctx.fillStyle='#d9a77e';ctx.fillRect(-4,-15,8,8);ctx.fillStyle='#583b2c';ctx.fillRect(-5,-17,10,4);ctx.fillRect(-5,-14,2,4);
  ctx.fillStyle='#f0d5ad';ctx.fillRect(-2,-12,1,1);ctx.fillRect(3,-12,1,1);
  ctx.fillStyle='#d8e8d6';ctx.fillRect(-7,-18,14,2);ctx.fillStyle='#a8d7a9';ctx.fillRect(-3,-19,6,2);
  // sheathed blade
  ctx.fillStyle='#aebfc0';ctx.fillRect(7,-3,2,10);ctx.fillStyle='#c69b50';ctx.fillRect(6,-4,4,2);
 }else if(kind==='npc'){
  ctx.fillStyle='#30261f';ctx.fillRect(-5,4,4,4);ctx.fillRect(1,4,4,4);
  ctx.fillStyle='#6b4736';ctx.fillRect(-7,-8,14,13);ctx.fillStyle=color;ctx.fillRect(-6,-8,12,10);
  ctx.fillStyle='#d8ad88';ctx.fillRect(-4,-16,8,8);ctx.fillStyle='#493327';ctx.fillRect(-5,-18,10,4);
  ctx.fillStyle='#f0d9b5';ctx.fillRect(-2,-13,1,1);ctx.fillRect(3,-13,1,1);
  ctx.fillStyle='#d6bd76';ctx.fillRect(-6,1,12,2);
  if(color==='#a8e8d4'){ctx.fillStyle='#b8fff0';ctx.fillRect(-8,-12,2,2);ctx.fillRect(7,-15,2,2);}
  if(color==='#d7a18b'){ctx.fillStyle='#c5cdd0';ctx.fillRect(-8,-10,3,12);ctx.fillStyle='#d8c18b';ctx.fillRect(6,-4,3,8);}
 }else if(kind==='slime'){
  ctx.fillStyle='#3e7e4d';ctx.fillRect(-8,-4,16,11);ctx.fillStyle='#79c77c';ctx.fillRect(-6,-7,12,10);ctx.fillRect(-3,-10,7,4);
  ctx.fillStyle='#d7efb4';ctx.fillRect(-4,-4,2,2);ctx.fillRect(3,-4,2,2);ctx.fillStyle='#243c2a';ctx.fillRect(-3,-1,2,2);ctx.fillRect(4,-1,2,2);
 }else if(kind==='wolf'){
  ctx.fillStyle='#454c49';ctx.fillRect(-9,-3,17,8);ctx.fillRect(-6,-8,11,7);ctx.fillRect(-5,-13,4,7);ctx.fillRect(2,-13,4,7);ctx.fillRect(7,-2,5,3);
  ctx.fillStyle='#9ba394';ctx.fillRect(-6,-7,9,4);ctx.fillStyle='#f3b16d';ctx.fillRect(3,-6,2,2);ctx.fillRect(8,-2,2,2);
 }else if(kind==='shade'){
  ctx.fillStyle='#332d59';ctx.fillRect(-8,-5,16,13);ctx.fillRect(-6,-11,12,8);ctx.fillRect(-9,1,4,5);ctx.fillRect(5,1,4,5);
  ctx.fillStyle='#7168a9';ctx.fillRect(-5,-9,10,11);ctx.fillStyle='#c9e6ff';ctx.fillRect(-4,-5,3,2);ctx.fillRect(3,-5,3,2);ctx.fillStyle='#a99bea';ctx.fillRect(-2,3,4,2);
 }else if(kind==='bat'||kind==='moth'){
  ctx.fillStyle=kind==='bat'?'#554b68':'#6d8e8b';ctx.fillRect(-3,-5,6,9);ctx.fillRect(-10,-9,7,5);ctx.fillRect(3,-9,7,5);ctx.fillRect(-12,-5,5,3);ctx.fillRect(7,-5,5,3);
  ctx.fillStyle=kind==='bat'?'#f0a4a4':'#c7f4df';ctx.fillRect(-2,-3,2,2);ctx.fillRect(3,-3,2,2);
 }else if(kind==='beetle'){
  ctx.fillStyle='#315b48';ctx.fillRect(-8,-5,16,11);ctx.fillStyle='#5f9b69';ctx.fillRect(-6,-8,12,9);ctx.fillStyle='#c6d68a';ctx.fillRect(-3,-6,2,2);ctx.fillRect(3,-6,2,2);ctx.fillStyle='#263c2d';ctx.fillRect(-10,3,3,3);ctx.fillRect(7,3,3,3);
 }else if(kind==='skeleton'){
  ctx.fillStyle='#565c59';ctx.fillRect(-6,-8,12,15);ctx.fillStyle='#d6d1b7';ctx.fillRect(-5,-16,10,8);ctx.fillRect(-7,-13,14,3);ctx.fillStyle='#262b2b';ctx.fillRect(-3,-13,2,2);ctx.fillRect(3,-13,2,2);ctx.fillRect(-5,1,10,2);ctx.fillStyle='#a7b0a9';ctx.fillRect(7,-5,2,14);
 }else if(kind==='boss'){
  ctx.fillStyle='#31191b';ctx.fillRect(-12,-10,24,19);ctx.fillStyle='#6d292b';ctx.fillRect(-10,-14,20,17);ctx.fillStyle='#a64b42';ctx.fillRect(-8,-17,16,6);ctx.fillStyle='#d8b16b';ctx.fillRect(-10,-20,4,8);ctx.fillRect(6,-20,4,8);ctx.fillStyle='#ffcf79';ctx.fillRect(-6,-11,4,3);ctx.fillRect(3,-11,4,3);ctx.fillStyle='#d0d2c1';ctx.fillRect(-4,3,8,5);ctx.fillStyle='#8d3d37';ctx.fillRect(-14,-4,4,10);ctx.fillRect(10,-4,4,10);
 }else if(kind==='guard'){
  ctx.fillStyle='#56332d';ctx.fillRect(-8,-7,16,15);ctx.fillStyle='#9b5144';ctx.fillRect(-7,-8,14,11);
  ctx.fillStyle='#aeb8b1';ctx.fillRect(-7,-15,14,8);ctx.fillStyle='#d2d9cf';ctx.fillRect(-5,-17,10,3);
  ctx.fillStyle='#521e20';ctx.fillRect(-4,-12,8,3);ctx.fillStyle='#f2a15e';ctx.fillRect(-3,-11,6,1);
  ctx.fillStyle='#c4a05e';ctx.fillRect(-8,-4,16,2);ctx.fillStyle='#9ea9a5';ctx.fillRect(8,-3,2,12);
 }else{
  ctx.fillStyle=color;ctx.fillRect(-6,-11,12,17);ctx.fillStyle='#e9c49c';ctx.fillRect(-4,-17,8,7);
  ctx.fillStyle='#27392e';ctx.fillRect(-6,-20,12,4);ctx.fillStyle='#d6e4d5';ctx.fillRect(-2,-13,2,2);
 }
 ctx.restore();
}
function drawDecor(ctx,x,y,t,wx,wy){
 const seed=(wx*31+wy*17)%13,px=x*TILE,py=y*TILE;
 if(t==='grass'&&seed===0){ctx.fillStyle='#315c39';ctx.fillRect(px+5,py+13,13,7);ctx.fillStyle='#477d4b';ctx.fillRect(px+7,py+10,9,6);ctx.fillStyle='#78a65b';ctx.fillRect(px+9,py+9,3,2);}
 else if((t==='grass'||t==='grove')&&seed===3){ctx.fillStyle='#d7c77b';ctx.fillRect(px+6,py+7,2,2);ctx.fillRect(px+15,py+14,2,2);ctx.fillStyle='#5f9962';ctx.fillRect(px+7,py+9,1,4);ctx.fillRect(px+16,py+16,1,4);}
 else if((t==='grass'||t==='path')&&seed===6){ctx.fillStyle='#59635a';ctx.fillRect(px+5,py+15,10,6);ctx.fillStyle='#8a9688';ctx.fillRect(px+7,py+14,6,3);}
 else if(t==='grove'&&seed===8){ctx.fillStyle='#73533c';ctx.fillRect(px+9,py+12,6,10);ctx.fillStyle='#3d754b';ctx.fillRect(px+4,py+5,16,10);ctx.fillStyle='#65a06a';ctx.fillRect(px+8,py+3,8,6);}
 else if(t==='lake'&&seed===4){ctx.fillStyle='#8bd0bd';ctx.fillRect(px+4,py+5,8,1);ctx.fillRect(px+15,py+15,6,1);}
}
function drawTile(ctx,x,y,t,wx,wy){
 const px=x*TILE,py=y*TILE,seed=(wx*17+wy*31)%7;
 const palettes={grass:['#294b35','#31563b'],path:['#806f4b','#907d53'],forest:['#142f22','#1c3b29'],village:['#67543b','#786143'],grove:['#284b3d','#355d49'],citadel:['#343b3a','#414947'],lake:['#1b4d50','#236064'],ashen:['#594036','#694a3b'],frost:['#425c66','#526f7a'],marsh:['#30483b','#3d5948'],ruins:['#514b3d','#655c48'],void:['#08110d','#08110d']};
 const p=palettes[t]||palettes.grass;ctx.fillStyle=p[seed%2];ctx.fillRect(px,py,TILE,TILE);
 if(t==='grass'){ctx.fillStyle='#527348';ctx.fillRect(px+4+seed,py+7,2,4);ctx.fillRect(px+15,py+16-seed,2,3);}
 if(t==='path'){ctx.fillStyle='#ad9568';ctx.fillRect(px+5,py+5,3,2);ctx.fillRect(px+16,py+15,4,2);}
 if(t==='forest'){ctx.fillStyle='#0d2118';ctx.fillRect(px+3,py+3,18,17);ctx.fillStyle='#28563a';ctx.fillRect(px+6,py+1,12,13);ctx.fillStyle='#70543b';ctx.fillRect(px+10,py+16,5,8);}
 if(t==='village'){ctx.fillStyle='#a18a60';ctx.fillRect(px+3,py+5,18,14);ctx.fillStyle='#593b32';ctx.fillRect(px+1,py+3,22,5);ctx.fillStyle='#d0b77c';ctx.fillRect(px+10,py+12,4,7);}
 if(t==='grove'){ctx.fillStyle='#6f9a79';ctx.fillRect(px+4,py+4,3,3);ctx.fillRect(px+17,py+15,3,3);}
 if(t==='lake'){ctx.fillStyle='#65a69a';ctx.fillRect(px+4,py+8,9,2);ctx.fillRect(px+14,py+17,6,2);}
 if(t==='ashen'){ctx.fillStyle='#8a5139';ctx.fillRect(px+4,py+5,3,8);ctx.fillStyle='#d58b55';ctx.fillRect(px+6,py+4,2,3);}
 if(t==='frost'){ctx.fillStyle='#a7cbd0';ctx.fillRect(px+4,py+6,12,2);ctx.fillRect(px+14,py+16,6,2);}
 if(t==='marsh'){ctx.fillStyle='#66835b';ctx.fillRect(px+4,py+15,3,7);ctx.fillRect(px+17,py+7,2,8);}
 if(t==='ruins'){ctx.fillStyle='#91856a';ctx.fillRect(px+3,py+4,18,3);ctx.fillRect(px+5,py+7,3,12);ctx.fillRect(px+16,py+7,3,12);}
 if(t==='citadel'){ctx.fillStyle='#202b2b';ctx.fillRect(px+2,py+2,20,20);ctx.fillStyle='#707976';ctx.fillRect(px+5,py+5,14,14);ctx.fillStyle='#a9b0a9';ctx.fillRect(px+8,py+8,3,3);}
}
export default function App(){
 const canvasRef=useRef(null),gameRef=useRef(null),keysRef=useRef({}),dialogRef=useRef(null);
 const [hud,setHud]=useState({hp:6,gold:0,weapon:'Worn sword',quest:'Find Mira in the village.',charm:false,blade:false,level:1,potions:1,bossHp:12,bossAwake:false,target:{x:13,y:35},targetName:'Mira',task:'Find Mira in the village.'});
 const [dialog,setDialog]=useState(null),[ending,setEnding]=useState(''),[activeArchive,setActiveArchive]=useState(''),[log,setLog]=useState(['You awaken on the old road. Find the keepers of Elder-glen.']);
 const pushLog=useCallback((s)=>setLog(v=>[s,...v].slice(0,4)),[]);
 const sync=useCallback(()=>{const g=gameRef.current;if(!g)return;const objective=objectiveFor(g);setHud({hp:g.hp,gold:g.gold,weapon:g.blade?'Star-forged Blade':'Worn sword',quest:objective.task,target:objective.target,targetName:objective.name,direction:directionText(g,objective.target),sigils:g.sigils,charm:g.charm,blade:g.blade,mira:g.mira,rowan:g.rowan,level:g.level,potions:g.potions,bossHp:g.boss?.hp??12,bossAwake:!!g.boss?.awake});},[]);
 const action=useCallback((type,dx=0,dy=0)=>{
  const g=gameRef.current;if(!g||g.ending||(dialogRef.current&&type!=='talk'))return;
  if(type==='move'){
   const nx=g.x+dx,ny=g.y+dy;
   if(!blocked(nx,ny)){g.x=nx;g.y=ny;g.facing={x:dx,y:dy};
    // Nearby enemies hunt the player and strike when they reach them.
    g.enemyStep=(g.enemyStep||0)+1;if(g.enemyStep%4===0)[...g.enemies.filter(m=>!m.dead),...(g.boss?.awake&&!g.boss.dead?[g.boss]:[])].forEach(m=>{if(m.dead)return;const dist=Math.abs(m.x-g.x)+Math.abs(m.y-g.y);if(dist<=1){if(!g.lastEnemyHit||Date.now()-g.lastEnemyHit>850){g.hp=Math.max(0,g.hp-1);g.lastEnemyHit=Date.now();pushLog(m.name+' strikes you!');}}else if(dist<=7){const sx=Math.sign(g.x-m.x),sy=Math.sign(g.y-m.y);const candidates=Math.abs(g.x-m.x)>=Math.abs(g.y-m.y)?[[sx,0],[0,sy]]:[[0,sy],[sx,0]];for(const [ex,ey] of candidates){if((ex||ey)&&!blocked(m.x+ex,m.y+ey)&&!g.enemies.some(o=>o!==m&&!o.dead&&o.x===m.x+ex&&o.y===m.y+ey)){m.x+=ex;m.y+=ey;break;}}}});
   }
  }
  if(type==='interact'){
   const near=NPCS.find(n=>Math.abs(n.x-g.x)+Math.abs(n.y-g.y)<=1);
   if(near){dialogRef.current=near;setDialog(near);return;}
   const chest=g.chests.find(c=>!c.opened&&Math.abs(c.x-g.x)+Math.abs(c.y-g.y)<1.5);if(chest){chest.opened=true;if(chest.item==='Health potion')g.potions++;else if(chest.item==='25 gold')g.gold+=25;else g.gold+=10;pushLog('Chest opened: '+chest.item+'!');sync();return;}
   if(Math.abs(g.x-13)+Math.abs(g.y-38)<1.35&&!g.charm){if(g.mira&&g.rowan){g.charm=true;pushLog('You uncover the Moonstone Charm beneath the well. The secret quest begins!');}else pushLog('The well is sealed. Hear the stories of both keepers first.');}
   else if(Math.abs(g.x-40)+Math.abs(g.y-38)<1.35){if(g.charm&&g.mira&&g.rowan&&!g.blade){g.blade=true;g.level=2;pushLog('The Whispering Shrine grants the STAR-FORGED BLADE!');}else pushLog('The shrine is dormant. The two keepers and the Moonstone are required.');}
   else pushLog('Nothing here answers your call.');
  }
  if(type==='talk'&&dialogRef.current){
   const speaker=dialogRef.current;
   if(speaker.id==='mira')g.mira=true;
   if(speaker.id==='rowan')g.rowan=true;
   pushLog(speaker.id==='mira'?'Mira reveals the first half of the old vow.':'Rowan reveals the second half. The well can now be opened.');
   dialogRef.current=null;setDialog(null);sync();
  }
  if(type==='attack'){
   if(Date.now()-(g.lastAttack||0)<360)return;g.lastAttack=Date.now();g.attackUntil=Date.now()+180;
   const targets=[...(g.boss?.awake&&!g.boss.dead?[g.boss]:[]),...g.enemies.filter(m=>!m.dead)];
   const e=targets.find(m=>Math.abs(m.x-g.x)+Math.abs(m.y-g.y)<=1.65);
   if(!e){pushLog('Your blade cuts through empty air.');return;}
   if(e===g.boss){if(!g.blade){g.hp=Math.max(0,g.hp-1);pushLog('The Ash King is shielded. Find the Star-forged Blade to wound him.');}else{e.hp-=2;pushLog('The Star-forged Blade tears through the Veil!');if(e.hp<=0){e.dead=true;g.gold+=100;g.ending='secret';setEnding('secret');pushLog('The Ash King is defeated. Vesperyn is free.');}}}
   else if(e.kind==='guard'&&!g.blade){g.hp=Math.max(0,g.hp-1);pushLog('Your worn sword cannot pierce the Ash Guard!');}
   else{e.hp-=1;if(e.hp<=0){e.dead=true;g.gold+=e.sigil?35:5;if(e.sigil){g.sigils[e.sigil]=true;pushLog(e.name+' defeated! You claim the '+e.sigil.toUpperCase()+' SEAL. +35 gold.');}else pushLog(e.name+' defeated. +5 gold.');}else pushLog(e.name+' takes a hit! '+e.hp+' strength remains.');}
  }
  if(type==='potion'){if(g.potions>0&&g.hp<6){g.potions--;g.hp=Math.min(6,g.hp+3);pushLog('You drink a potion and recover vitality.');}else pushLog(g.potions?'Your vitality is already full.':'No potions left.');}
  if(g.hp<=0){g.ending='fallen';setEnding('fallen');}
  if(g.x>=62&&g.y<=7&&!g.boss.awake&&!g.boss.dead){if(Object.values(g.sigils).every(Boolean)){g.boss.awake=true;pushLog('THE THREE SEALS BREAK THE CITADEL WARD. THE ASH KING APPEARS!');}else{g.x=60;g.y=8;pushLog('The Citadel Ward rejects you. Three ancient seals are required.');}}
  sync();
 },[pushLog,sync]);
 useEffect(()=>{const g={...START,hp:6,gold:0,potions:1,sigils:{ember:false,frost:false,root:false},blade:false,charm:false,mira:false,rowan:false,level:1,facing:{x:0,y:-1},enemies:ENEMIES.map(e=>({...e,dead:false})),chests:CHESTS.map((c,i)=>({...c,id:'chest'+i,opened:false})),boss:{x:65,y:5,hp:12,maxHp:12,awake:false,dead:false},ending:''};gameRef.current=g;sync();
  const canvas=canvasRef.current,ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
  let raf=0,last=0,step=0;
  const draw=()=>{
   const c=gameRef.current;if(!c)return;
   const ox=Math.max(0,Math.min(MAP_W-VIEW_W,Math.round(c.x)-Math.floor(VIEW_W/2))),oy=Math.max(0,Math.min(MAP_H-VIEW_H,Math.round(c.y)-Math.floor(VIEW_H/2)));
   ctx.clearRect(0,0,canvas.width,canvas.height);
   for(let sy=0;sy<VIEW_H;sy++)for(let sx=0;sx<VIEW_W;sx++){const wx=ox+sx,wy=oy+sy,t=terrain(wx,wy);drawTile(ctx,sx,sy,t,wx,wy);drawDecor(ctx,sx,sy,t,wx,wy);}
   // Landmarks
   const label=(x,y,t)=>{const sx=x-ox,sy=y-oy;if(sx>=0&&sy>=0&&sx<VIEW_W&&sy<VIEW_H){ctx.fillStyle='#e6d6a5';ctx.font='bold 8px monospace';ctx.fillText(t,sx*TILE-5,sy*TILE-7);}};
   label(9,33,'ELDER-GLEN');label(36,31,'WHISPERING GROVE');label(57,5,'ASHEN CITADEL');label(78,9,'ASHEN EXPANSE');label(76,57,'FROST MARCH');label(5,58,'ROOTWILD');label(27,58,'SUNKEN RUINS');
   const objective=objectiveFor(c),tx=objective.target.x-ox,ty=objective.target.y-oy;
   if(tx>=0&&ty>=0&&tx<VIEW_W&&ty<VIEW_H){ctx.strokeStyle='#f3e7a4';ctx.lineWidth=2;ctx.strokeRect(tx*TILE+3,ty*TILE+3,TILE-6,TILE-6);ctx.fillStyle='#fff1a8';ctx.font='bold 9px monospace';ctx.fillText('▼ GO HERE',tx*TILE-8,ty*TILE-5);}
   // shrine and well
   for(const [x,y,sym] of [[40,38,'✦'],[13,38,'◉']]){const sx=x-ox,sy=y-oy;if(sx>=0&&sy>=0&&sx<VIEW_W&&sy<VIEW_H){ctx.fillStyle='#d7d6a1';ctx.font='18px monospace';ctx.fillText(sym,sx*TILE+4,sy*TILE+18);}}
   c.chests.forEach(ch=>{if(ch.opened)return;const sx=ch.x-ox,sy=ch.y-oy;if(sx>=0&&sy>=0&&sx<VIEW_W&&sy<VIEW_H){ctx.fillStyle='#593b22';ctx.fillRect(sx*TILE+4,sy*TILE+9,16,12);ctx.fillStyle='#c49a4f';ctx.fillRect(sx*TILE+4,sy*TILE+8,16,4);ctx.fillRect(sx*TILE+11,sy*TILE+9,3,11);ctx.fillStyle='#f3d58b';ctx.fillRect(sx*TILE+11,sy*TILE+13,3,3);}});
   if(c.boss?.awake&&!c.boss.dead){const sx=c.boss.x-ox,sy=c.boss.y-oy;if(sx>=0&&sy>=0&&sx<VIEW_W&&sy<VIEW_H){sprite(ctx,sx*TILE+12,sy*TILE+15,'boss','#b85e4d',Math.floor(performance.now()/180));ctx.fillStyle='#270f10';ctx.fillRect(sx*TILE-1,sy*TILE-7,26,4);ctx.fillStyle='#d95e53';ctx.fillRect(sx*TILE,sy*TILE-6,24*(c.boss.hp/c.boss.maxHp),2);ctx.fillStyle='#ffe0b8';ctx.font='7px monospace';ctx.fillText('ASH KING',sx*TILE-3,sy*TILE-10);}}
   NPCS.forEach(n=>{const sx=n.x-ox,sy=n.y-oy;if(sx>=0&&sy>=0&&sx<VIEW_W&&sy<VIEW_H){sprite(ctx,sx*TILE+12,sy*TILE+15,'npc',n.color,Math.floor(performance.now()/260));ctx.fillStyle='#f0e8d2';ctx.font='7px monospace';ctx.fillText(n.name,sx*TILE-4,sy*TILE+2);}});
   c.enemies.forEach(e=>{if(e.dead)return;const sx=e.x-ox,sy=e.y-oy;if(sx>=0&&sy>=0&&sx<VIEW_W&&sy<VIEW_H){sprite(ctx,sx*TILE+12,sy*TILE+15,e.kind,'#d9e7d8',Math.floor(performance.now()/180));if(e.sigil){ctx.fillStyle='#ffe0ad';ctx.font='7px monospace';ctx.fillText(e.name,sx*TILE-8,sy*TILE-5);ctx.fillStyle='#260f12';ctx.fillRect(sx*TILE,sy*TILE-3,24,3);ctx.fillStyle='#d95e53';ctx.fillRect(sx*TILE,sy*TILE-2,24*(e.hp/9),2);}}});
   c.renderX??=c.x;c.renderY??=c.y;c.renderX+=(c.x-c.renderX)*0.34;c.renderY+=(c.y-c.renderY)*0.34;sprite(ctx,(c.renderX-ox)*TILE+12,(c.renderY-oy)*TILE+15,'hero','#d9e7d8',Math.floor(performance.now()/130));
   // vignette and location strip
   ctx.fillStyle='rgba(3,9,6,.78)';ctx.fillRect(0,0,canvas.width,18);
   ctx.fillStyle='#d9e8dc';ctx.font='bold 9px monospace';ctx.fillText(terrain(c.x,c.y).toUpperCase()+'  •  '+String(c.x).padStart(2,'0')+':'+String(c.y).padStart(2,'0'),8,12);
  };
  const keydown=e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keysRef.current[k]=true;if(k==='e')action('interact');if(k===' ')action('attack');if(k==='q')action('potion');};
  const keyup=e=>{keysRef.current[e.key.toLowerCase()]=false;};
  let lastMove=0,lastEnemy=0;const loop=t=>{const g=gameRef.current;if(!g)return;const dt=Math.min(.04,(t-(lastMove||t))/1000);if(!dialogRef.current&&!g.ending){const k=keysRef.current;let dx=(k.d||k.arrowright?1:0)-(k.a||k.arrowleft?1:0),dy=(k.s||k.arrowdown?1:0)-(k.w||k.arrowup?1:0);if(dx||dy){const len=Math.hypot(dx,dy);dx/=len;dy/=len;const speed=3.4*dt;const nx=g.x+dx*speed,ny=g.y+dy*speed;if(!blocked(Math.round(nx),Math.round(g.y)))g.x=nx;if(!blocked(Math.round(g.x),Math.round(ny)))g.y=ny;g.facing={x:dx,y:dy};}if(t-lastEnemy>260){lastEnemy=t;g.enemies.forEach(m=>{if(m.dead)return;const dist=Math.abs(m.x-g.x)+Math.abs(m.y-g.y);if(dist<1.35){if(!g.lastEnemyHit||t-g.lastEnemyHit>1050){g.hp=Math.max(0,g.hp-1);g.lastEnemyHit=t;pushLog(m.name+' strikes you!');}}else if(dist<8){const sx=Math.sign(g.x-m.x),sy=Math.sign(g.y-m.y),step=.24,nx=m.x+sx*step,ny=m.y+sy*step;if(!blocked(Math.round(nx),Math.round(m.y)))m.x=nx;if(!blocked(Math.round(m.x),Math.round(ny)))m.y=ny;}});if(g.x>=62&&g.y<=7&&!g.boss.awake&&!g.boss.dead){if(Object.values(g.sigils).every(Boolean)){g.boss.awake=true;pushLog('THE THREE SEALS BREAK THE CITADEL WARD. THE ASH KING APPEARS!');}else{g.x=60;g.y=8;pushLog('The Citadel Ward rejects you. Three ancient seals are required.');}}if(g.hp<=0){g.ending='fallen';setEnding('fallen');}sync();}}lastMove=t;};
  const tick=t=>{loop(t);draw();};
  window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);
  const onBlur=()=>{keysRef.current={};};window.addEventListener('blur',onBlur);
  raf=requestAnimationFrame(function frame(t){tick(t);raf=requestAnimationFrame(frame);});
  return()=>{cancelAnimationFrame(raf);window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',onBlur);};
 },[]);
 const button=(label,type,dx=0,dy=0)=> <button className="game-button" onClick={()=>action(type,dx,dy)}>{label}</button>;
 return <main className="rpg-shell">
  <header className="rpg-header"><div className="rpg-crest">♜</div><div><div className="rpg-kicker">AN OPEN-WORLD PIXEL FANTASY RPG</div><h1>VESPERYN</h1><p>THE KINGDOM BEYOND THE VEIL</p></div><div className="chapter-mark">CHAPTER I <b>·</b> THE FALLING VEIL</div></header>
  <section className="rpg-intro"><b>YOUR MISSION</b><span>Follow the gold marker on the map. Walk beside a character and press E. In their dialogue, press LISTEN TO THE TALE. Complete the four journal steps to unlock the secret ending.</span></section>

  <nav className="archive-launchers" aria-label="Adventure archives">
   <button className="archive-launcher cards-launcher" onClick={()=>setActiveArchive('cards')}><span className="archive-icon">▤</span><span className="archive-copy"><b>CARDS</b><small>CHARACTERS · CREATURES · COLLECTIBLES</small></span><span className="archive-open">OPEN COLLECTION ↗</span></button>
   <button className="archive-launcher chronicles-launcher" onClick={()=>setActiveArchive('chronicles')}><span className="archive-icon">✧</span><span className="archive-copy"><b>CHRONICLES</b><small>YOUR STORY · DISCOVERIES · RECENT EVENTS</small></span><span className="archive-open">READ CHRONICLES ↗</span></button>
  </nav>
  <div className="rpg-layout">
   <section className="world-panel"><div className="world-bar"><span>THE VEILED LANDS</span><span>PIXEL WORLD · EXPLORE FREELY</span></div><div className="canvas-frame"><canvas ref={canvasRef} width={VIEW_W*TILE} height={VIEW_H*TILE} aria-label="Vesperyn pixel-art game world"/></div>
    <div className="game-controls"><div className="dpad">{button('▲','move',0,-1)}<div>{button('◀','move',-1,0)}{button('▼','move',0,1)}{button('▶','move',1,0)}</div></div><div className="key-guide"><span><b>WASD / ARROWS</b> MOVE</span><span><b>E</b> INTERACT</span><span><b>SPACE</b> ATTACK</span><span><b>Q</b> POTION</span></div><div className="action-row">{button('✦ INTERACT','interact')}{button('⚔ ATTACK','attack')}</div></div>
    <div className="world-tip"><b>NEXT: {hud.targetName}</b> — {hud.quest}<br/><b>DIRECTION:</b> {hud.direction||'Follow the gold marker.'}<br/>WASD / arrows move smoothly · E talks, opens chests and uses landmarks · Space attacks · Q drinks a potion.</div>
   </section>
   <aside className="rpg-sidebar">
    <section className="rpg-card"><div className="card-heading">ADVENTURER</div><h2>THE VEILWALKER</h2><div className="rpg-stat"><span>VITALITY</span><b className="hearts">{'♥'.repeat(hud.hp)}{'♡'.repeat(6-hud.hp)}</b></div><div className="rpg-stat"><span>GOLD</span><b>◈ {hud.gold}</b></div><div className="rpg-stat"><span>WEAPON</span><b>{hud.weapon}</b></div><div className="rpg-stat"><span>RELIC</span><b>{hud.charm?'MOONSTONE':'—'}</b></div><div className="rpg-stat"><span>POTIONS</span><b>✚ {hud.potions||0} · Q</b></div><div className="rpg-stat"><span>ANCIENT SEALS</span><b>{Object.values(hud.sigils||{}).filter(Boolean).length} / 3</b></div>{hud.bossAwake&&<div className="rpg-stat"><span>ASH KING</span><b>{hud.bossHp} / 12</b></div>}</section>
    <section className="rpg-card journal"><div className="card-heading">✦ WHAT TO DO NEXT</div><h3>{hud.targetName}</h3><p>{hud.quest}</p><p className="direction-line">MAP DIRECTION: {hud.direction}</p><div className="quest-steps"><span className={hud.mira?'done':''}>01 · MIRA</span><span className={hud.rowan?'done':''}>02 · ROWAN</span><span className={hud.charm?'done':''}>03 · MOONSTONE</span><span className={hud.blade?'done':''}>04 · STAR BLADE</span><span className={hud.sigils?.ember?'done':''}>05 · EMBER SEAL</span><span className={hud.sigils?.frost?'done':''}>06 · FROST SEAL</span><span className={hud.sigils?.root?'done':''}>07 · ROOT SEAL</span></div></section>
    <section className="rpg-card"><div className="card-heading">CHRONICLE</div>{log.map((s,i)=><p className="log-line" key={i}>{s}</p>)}</section>
    <section className="rpg-card legend"><div className="card-heading">FIELD GUIDE</div><p>♟ You · <i>✦</i> Shrine</p><p>☠ Hostile · <i>▥</i> Citadel</p><p>Gold square = next destination. Explore the Ashen Expanse, Frost March, Rootwild and Sunken Ruins. Defeat all three Wardens to break the Citadel Ward. Gold chests contain supplies. Q drinks a potion. Space attacks. The Ash King is only the final chapter.</p></section>
   </aside>
  </div>
  <footer className="rpg-footer">VESPERYN <b>✦</b> A KINGDOM OF SHADOWS, SECRETS & SECOND CHANCES</footer>

  {activeArchive&&<div className="rpg-overlay archive-overlay" onClick={()=>setActiveArchive('')}><section className="archive-dialog" onClick={e=>e.stopPropagation()}>
   <div className="archive-dialog-head"><div><div className="rpg-kicker">THE KINGDOM BEYOND THE VEIL</div><h2>{activeArchive==='cards'?'THE FIELD CARDS':'THE CHRONICLES'}</h2><p>{activeArchive==='cards'?'A living collection of allies, creatures and legendary foes.':'The journey so far, preserved as the story unfolds.'}</p></div><button className="archive-close" onClick={()=>setActiveArchive('')} aria-label="Close archive">✕</button></div>
   {activeArchive==='cards'?<div className="collection-grid">
    <div className="collection-card hero-card"><span className="collection-symbol">♜</span><b>THE VEILWALKER</b><small>HERO · YOU</small><p>Bearer of the old road. Your choices decide whether dawn returns.</p><em>DISCOVERED</em></div>
    {NPCS.map(n=>{const found=(n.id==='mira'&&hud.mira)||(n.id==='rowan'&&hud.rowan)||(n.id==='wisp'&&hud.blade)||(n.id==='scout'&&hud.blade);return <div className={'collection-card '+(found?'discovered':'')} key={n.id}><span className="collection-symbol">{n.id==='wisp'?'✧':'♙'}</span><b>{n.name}</b><small>{n.role.toUpperCase()}</small><p>{found?'Their part in the old oath is now known.':'A figure yet to be found on your journey.'}</p><em>{found?'DISCOVERED':'UNDISCOVERED'}</em></div>;})}
    {[{name:'Moss Slime',desc:'A small guardian of the green paths.'},{name:'Thorn Wolf',desc:'A hunter of the forest roads.'},{name:'Gloom Wraith',desc:'A remnant drawn from the Veil.'},{name:'Cave Bat',desc:'A skittish cave-dweller.'},{name:'Bramble Beetle',desc:'Armoured by the wilds.'},{name:'Hollow Knight',desc:'An oath-bound warrior.'},{name:'Veil Moth',desc:'A pale spirit of the grove.'},{name:'The Three Wardens',desc:'Ember, Frost and Root guard the ancient seals.'},{name:'The Ash King',desc:'The fallen prince behind the Veil.'}].map((item,i)=><div className="collection-card creature-card" key={item.name}><span className="collection-symbol">{['◉','♞','☠','✦'][i%4]}</span><b>{item.name}</b><small>FIELD GUIDE</small><p>{item.desc}</p><em>{i===7&&Object.values(hud.sigils||{}).every(Boolean)?'SEALS CLAIMED':'IN THE VEILED LANDS'}</em></div>)}
   </div>:<div className="chronicle-content">
    <div className="chronicle-current"><span>YOUR CURRENT CHAPTER</span><h3>{Object.values(hud.sigils||{}).filter(Boolean).length===3?'THE ASHEN CITADEL':hud.blade?'THE THREE ANCIENT SEALS':hud.charm?'THE WHISPERING SHRINE':'THE FALLING VEIL'}</h3><p>{hud.quest}</p></div>
    <h3 className="chronicle-section-title">RECENT EVENTS</h3><div className="chronicle-timeline">{log.map((entry,i)=><div className="chronicle-entry" key={i}><span className="chronicle-dot">{i===0?'✦':'·'}</span><p>{entry}</p></div>)}</div>
    <div className="chronicle-lore"><b>THE PROPHECY</b><p>The Ash King will claim the throne unless the hidden oath is restored. Find the keepers, awaken the Star-forged Blade, claim the three seals, and decide the fate of Vesperyn.</p></div>
   </div>}
  </section></div>}
  {dialog&&<div className="rpg-overlay"><section className="rpg-dialog"><div className="card-heading">{dialog.role}</div><h2>{dialog.name}</h2><p>{dialog.lines.join(' ')}</p><div className="dialog-actions"><button className="game-button" onClick={()=>action('talk')}>LISTEN TO THE TALE</button><button className="game-button secondary" onClick={()=>{dialogRef.current=null;setDialog(null);}}>LEAVE</button></div></section></div>}
  {ending&&<div className="rpg-overlay"><section className="rpg-dialog ending-card"><div className="rpg-crest">♜</div><div className="rpg-kicker">THE CHRONICLES OF VESPERYN</div><h2>{ending==='secret'?'THE VEIL IS LIFTED':'THE ASH KING ASCENDS'}</h2><p>{ending==='secret'?'You found the keepers, uncovered the Moonstone, and claimed the Star-forged Blade. The Ash King falls. A hidden dawn breaks over Vesperyn.':'The Ash King claims the throne. The emerald banners fall. Vesperyn is swallowed by shadow. The prophecy is fulfilled.'}</p><button className="game-button" onClick={()=>window.location.reload()}>PLAY AGAIN</button></section></div>}
 </main>;
}
