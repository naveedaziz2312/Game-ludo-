(() => {
"use strict";
const $=s=>document.querySelector(s);
const COLORS=["red","green","yellow","blue"];
const NAMES={red:"RED",green:"GREEN",yellow:"YELLOW",blue:"BLUE"};
const START={red:0,green:13,yellow:26,blue:39};
const SAFE=[0,8,13,21,26,34,39,47];
const TRACK=[[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
const LANES={
 red:[[7,0],[7,1],[7,2],[7,3],[7,4],[7,5]],
 green:[[0,7],[1,7],[2,7],[3,7],[4,7],[5,7]],
 yellow:[[7,14],[7,13],[7,12],[7,11],[7,10],[7,9]],
 blue:[[14,7],[13,7],[12,7],[11,7],[10,7],[9,7]]
};
const YARDS={red:[0,0],green:[0,9],yellow:[9,9],blue:[9,0]};
let playerCount=2,players=[],turn=0,dice=null,valid=[],gameOver=false,soundOn=true,audio=null;
const board=$("#board");
document.querySelectorAll(".choice").forEach(btn=>btn.addEventListener("click",()=>{
 document.querySelectorAll(".choice").forEach(b=>b.classList.remove("selected"));
 btn.classList.add("selected");playerCount=Number(btn.dataset.count);
}));
$("#startBtn").addEventListener("click",startGame);
$("#restartBtn").addEventListener("click",()=>{$("#gameScreen").classList.add("hidden");$("#setupScreen").classList.remove("hidden")});
$("#diceBtn").addEventListener("click",rollDice);
$("#soundBtn").addEventListener("click",()=>{soundOn=!soundOn;$("#soundBtn").textContent=soundOn?"🔊":"🔇"});
$("#rulesBtn").addEventListener("click",()=>$("#rulesDialog").showModal());
$("#closeRules").addEventListener("click",()=>$("#rulesDialog").close());
$("#okRules").addEventListener("click",()=>$("#rulesDialog").close());

function activeColors(){
 if(playerCount===2)return ["red","yellow"];
 if(playerCount===3)return ["red","green","yellow"];
 return COLORS.slice();
}
function startGame(){
 players=activeColors().map(color=>({color,tokens:[-1,-1,-1,-1]}));
 turn=0;dice=null;valid=[];gameOver=false;
 $("#setupScreen").classList.add("hidden");$("#gameScreen").classList.remove("hidden");
 render();say("Roll the dice. You need a 6 to bring a token out.");
}
function makeCell(r,c,cls=""){
 const el=document.createElement("div");el.className="cell "+cls;
 el.style.gridRow=String(r+1);el.style.gridColumn=String(c+1);board.append(el);return el;
}
function buildBoard(){
 board.innerHTML="";
 for(const color of COLORS){
  const [r,c]=YARDS[color],yard=makeCell(r,c,"yard "+color);
  yard.style.gridRow=`${r+1} / span 6`;yard.style.gridColumn=`${c+1} / span 6`;
  const inner=document.createElement("div");inner.className="yard-inner";
  for(let i=0;i<4;i++){const slot=document.createElement("div");slot.className="yard-slot";slot.dataset.yard=color;slot.dataset.token=i;inner.append(slot)}
  yard.append(inner);
 }
 TRACK.forEach(([r,c],i)=>makeCell(r,c,"track"+(SAFE.includes(i)?" safe":"")));
 Object.entries(LANES).forEach(([color,coords])=>coords.forEach(([r,c])=>makeCell(r,c,"lane "+color)));
 const center=makeCell(6,6,"center");center.style.gridRow="7 / span 3";center.style.gridColumn="7 / span 3";center.textContent="LUDO";
}
function trackIndex(color,step){return (START[color]+step)%52}
function locationFor(color,pos){
 if(pos===-1||pos===57)return {yard:pos===-1,home:pos===57};
 if(pos<52){const [r,c]=TRACK[trackIndex(color,pos)];return {r,c}}
 const [r,c]=LANES[color][pos-52];return {r,c};
}
function findCell(r,c){
 return [...board.children].find(el=>Number(el.style.gridRow.split(" / ")[0])===r+1&&Number(el.style.gridColumn.split(" / ")[0])===c+1);
}
function render(){
 buildBoard();
 players.forEach(p=>p.tokens.forEach((pos,i)=>{
  const loc=locationFor(p.color,pos);let host;
  if(loc.yard)host=board.querySelector(`.yard-slot[data-yard="${p.color}"][data-token="${i}"]`);
  else if(loc.home)host=board.querySelector(".center");
  else host=findCell(loc.r,loc.c);
  if(!host)return;
  const token=document.createElement("button");
  token.className=`token ${p.color}`+(valid.includes(i)&&p===players[turn]?" selectable":"")+(pos===57?" finished":"");
  token.textContent=String(i+1);token.setAttribute("aria-label",`${p.color} token ${i+1}`);
  token.title=`${NAMES[p.color]} token ${i+1}`;
  token.addEventListener("click",()=>moveToken(i));host.append(token);
 }));
 const current=players[turn];
 $("#turnName").textContent=NAMES[current.color]+" PLAYER";
 $("#turnName").style.color=`var(--${current.color})`;
 $("#turnSub").textContent=dice===null?"Roll the dice":"Choose a highlighted token";
 $("#diceBtn").textContent=dice===null?"⚄":["","⚀","⚁","⚂","⚃","⚄","⚅"][dice];
 $("#diceBtn").disabled=dice!==null||gameOver;
 $("#diceText").textContent=dice===null?"ROLL":"MOVE";
 $("#scoreGrid").innerHTML=players.map((p,i)=>`<div class="score-card ${i===turn?"active":""}"><span class="player-name"><i class="dot" style="background:var(--${p.color})"></i>${NAMES[p.color]}</span><b>${p.tokens.filter(t=>t===57).length}/4 HOME</b></div>`).join("");
}
function canMove(pos,n){if(pos===57)return false;if(pos===-1)return n===6;return pos+n<=57}
function rollDice(){
 if(dice!==null||gameOver)return;
 dice=1+Math.floor(Math.random()*6);beep(500+50*dice,.09);
 const p=players[turn];valid=p.tokens.map((pos,i)=>canMove(pos,dice)?i:-1).filter(i=>i>=0);
 if(valid.length===0){
  const six=dice===6;say(`${NAMES[p.color]} rolled ${dice}. No legal move.`);
  render();setTimeout(()=>{if(dice===null)return;dice=null;valid=[];if(six){say("No move available. A 6 gives another roll.");render()}else nextTurn()},1000);
  return;
 }
 say(`${NAMES[p.color]} rolled ${dice}. Tap one of the glowing tokens.`);
 render();
}
function moveToken(i){
 if(dice===null||!valid.includes(i)||gameOver)return;
 const p=players[turn],old=p.tokens[i],rolled=dice;
 const next=old===-1?0:old+rolled;p.tokens[i]=next;
 let captured=false;
 if(next<52){
  const square=trackIndex(p.color,next);
  if(!SAFE.includes(square)){
   players.filter(other=>other!==p).forEach(other=>other.tokens.forEach((op,j)=>{
    if(op>=0&&op<52&&trackIndex(other.color,op)===square){other.tokens[j]=-1;captured=true}
   }));
  }
 }
 const reachedHome=next===57,won=p.tokens.every(t=>t===57),extra=rolled===6||captured;
 dice=null;valid=[];
 if(won){gameOver=true;render();say(`🏆 ${NAMES[p.color]} PLAYER WINS! All four tokens are home.`);beep(880,.25);return}
 render();
 if(captured)say("Excellent! You captured an opponent. Roll again.");
 else if(reachedHome)say("Token reached the final home. Roll again if you got a 6.");
 else if(rolled===6)say("You rolled a 6. Roll again.");
 else say(`${NAMES[p.color]} moved. Next player's turn.`);
 if(extra){beep(700,.1)}else nextTurn();
}
function nextTurn(){
 turn=(turn+1)%players.length;dice=null;valid=[];render();
 say(`${NAMES[players[turn].color]} player's turn. Roll the dice.`);
}
function say(message){$("#notice").textContent=message}
function beep(freq,duration){
 if(!soundOn)return;
 try{audio??=new(window.AudioContext||window.webkitAudioContext)();const osc=audio.createOscillator(),gain=audio.createGain();osc.frequency.value=freq;gain.gain.value=.04;osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration)}catch(_){}
}
buildBoard();
})();