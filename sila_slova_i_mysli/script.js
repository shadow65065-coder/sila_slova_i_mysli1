const $ = (id) => document.getElementById(id);
let mode = "2", wordsPerRound = 12, players = [], turn = 0, history = [], used = new Set(), gameActive = false;
const setupScreen=$("setupScreen"), gameScreen=$("gameScreen"), resultScreen=$("resultScreen");

function renderNameInputs(){
  const count = mode==="ai" ? 1 : Number(mode);
  $("playerNames").innerHTML = Array.from({length:count},(_,i)=>`<input maxlength="18" data-player="${i}" placeholder="${i===0?"Твоё имя":`Имя игрока ${i+1}`}" value="${i===0?"Игрок 1":`Игрок ${i+1}`}">`).join("") +
    (mode==="ai" ? '<div class="ai-name-note">✦ Соперник: <b>СловоБот</b> — умный ИИ</div>' : '');
}
function setMode(next){mode=next;document.querySelectorAll(".mode-option").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));renderNameInputs();}
$("modeGrid").addEventListener("click",e=>{const b=e.target.closest("[data-mode]");if(b)setMode(b.dataset.mode);});
$("minusWords").onclick=()=>{wordsPerRound=Math.max(4,wordsPerRound-1);$("wordsCount").textContent=wordsPerRound;};
$("plusWords").onclick=()=>{wordsPerRound=Math.min(40,wordsPerRound+1);$("wordsCount").textContent=wordsPerRound;};
$("themeToggle").onclick=()=>{document.body.classList.toggle("dark");const dark=document.body.classList.contains("dark");$("themeIcon").textContent=dark?"☾":"☼";$("themeText").textContent=dark?"Тёмная тема":"Светлая тема";};
function cleanWord(s){return s.toLocaleLowerCase("ru-RU").replace(/ё/g,"е").trim().replace(/ё/g,"е");}
function displayWord(s){return s.charAt(0).toLocaleUpperCase("ru-RU")+s.slice(1);}
function startGame(){
  const inputs=[...$("playerNames").querySelectorAll("input")];
  players=inputs.map((input,i)=>({name:input.value.trim()||`Игрок ${i+1}`,score:0,isAI:false}));
  if(mode==="ai")players.push({name:"СловоБот",score:0,isAI:true});
  turn=0;history=[];used=new Set();gameActive=true;
  $("totalWords").textContent=wordsPerRound;$("currentWordNumber").textContent="1";
  setupScreen.classList.add("hidden");resultScreen.classList.add("hidden");gameScreen.classList.remove("hidden");
  renderGame();if(players[turn].isAI)setTimeout(aiMove,650);else $("wordInput").focus();
}
function requiredStart(){if(!history.length)return "";return cleanWord(history[history.length-1].word).slice(-1);}
function renderGame(){
  const p=players[turn],needed=requiredStart();
  $("turnName").textContent=p.name;$("turnCaption").textContent=p.isAI?"ХОД ИСКУССТВЕННОГО ИНТЕЛЛЕКТА":"СЕЙЧАС ХОДИТ";
  $("turnInstruction").textContent=needed?`Твоё слово должно начинаться на букву «${needed.toLocaleUpperCase("ru-RU")}»`:"Начни цепочку любым словом";
  $("requiredLetter").textContent=needed?needed.toLocaleUpperCase("ru-RU"):"?";
  $("letterCaption").textContent=needed?"ПОСЛЕДНЯЯ БУКВА ПРОШЛОГО СЛОВА":"ПЕРВОЕ СЛОВО РАУНДА";
  $("currentWordNumber").textContent=history.length+1;
  $("historyCount").textContent=`${history.length} ${plural(history.length,["слово","слова","слов"])}`;
  $("lettersInGame").textContent=players.reduce((s,p)=>s+p.score,0);
  $("scoreList").innerHTML=players.map((pl,i)=>`<div class="score-item ${i===turn?"active":""}"><span class="score-name">${escapeHtml(pl.name)}</span><b class="score-letters">${pl.score}</b><div class="score-bar"><div class="score-fill" style="width:${Math.max(0,pl.score/(Math.max(1,...players.map(x=>x.score)))*100)}%"></div></div></div>`).join("");
  $("wordChain").innerHTML=history.length?history.map((h,i)=>`<div class="chain-word">${i+1}. ${escapeHtml(displayWord(h.word))}<small>${escapeHtml(h.player)} · ${h.word.length} букв</small></div>`).join(""):'<div class="empty-chain">Первое слово задаст начало цепочки.</div>';
  $("wordInput").value="";$("wordInput").disabled=p.isAI;$("submitWord").disabled=p.isAI;$("wordInput").placeholder=p.isAI?"ИИ подбирает слово…":"Напиши слово...";
  setFeedback(p.isAI?"СловоБот выбирает подходящий вариант…":"Подумай, какое слово принесёт больше букв.", "");
}
function plural(n,forms){const x=n%100;return forms[(x%10===1&&x!==11)?0:(x%10>=2&&x%10<=4&&(x<12||x>14))?1:2];}
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function setFeedback(msg,type){$("feedback").textContent=msg;$("feedback").className="input-feedback"+(type?" "+type:"");}
function submitWord(raw){
  const word=cleanWord(raw).replace(/[^а-я]/g,"");
  if(!word){setFeedback("Введи слово русскими буквами.","error");return false;}
  if(word.length<2){setFeedback("Слишком короткое слово. Нужно хотя бы 2 буквы.","error");return false;}
  if(!WORD_SET.has(word)){setFeedback("Пока нет в словаре. Попробуй другое слово или добавь его в words.js.","error");return false;}
  if(used.has(word)){setFeedback("Это слово уже использовали в этом раунде.","error");return false;}
  const needed=requiredStart();if(needed&&word[0]!==needed){setFeedback(`Нужно слово на букву «${needed.toUpperCase()}».`,"error");return false;}
  const player=players[turn];player.score+=word.length;history.push({word,player:player.name});used.add(word);
  if(history.length>=wordsPerRound){renderGame();finishGame();return true;}
  turn=(turn+1)%players.length;renderGame();
  if(players[turn].isAI)setTimeout(aiMove,700);else $("wordInput").focus();
  return true;
}
$("wordForm").addEventListener("submit",e=>{e.preventDefault();if(submitWord($("wordInput").value))$("wordInput").value="";});
function aiMove(){
  if(!gameActive||!players[turn]?.isAI)return;
  const needed=requiredStart();
  let options=WORDS.filter(w=>!used.has(w)&&(!needed||w[0]===needed)&&w.length>=4&&w.length<=9);
  if(!options.length)options=WORDS.filter(w=>!used.has(w)&&(!needed||w[0]===needed));
  if(!options.length){options=WORDS.filter(w=>!used.has(w));}
  if(!options.length){setFeedback("У ИИ закончились варианты. Раунд завершится без этого хода.","error");return;}
  // ИИ чаще выбирает слово средней/большой длины, но не всегда самое длинное.
  options.sort((a,b)=>b.length-a.length);
  const pool=options.slice(0,Math.max(1,Math.ceil(options.length*.38)));
  const pick=pool[Math.floor(Math.random()*pool.length)];
  setFeedback(`СловоБот выбрал слово «${displayWord(pick)}» — ${pick.length} букв.`, "success");
  setTimeout(()=>{if(gameActive&&players[turn]?.isAI)submitWord(pick);},500);
}
function finishGame(){
  gameActive=false;const max=Math.max(...players.map(p=>p.score));const winners=players.filter(p=>p.score===max);
  $("winnerTitle").textContent=winners.length>1?"Ничья!":`Победа: ${winners[0].name}`;
  $("winnerSubtitle").textContent=winners.length>1?"Несколько игроков набрали одинаковое количество букв.":"Именно так выглядит сила слова.";
  $("finalScores").innerHTML=[...players].sort((a,b)=>b.score-a.score).map(p=>`<div class="final-score ${p.score===max?"winner":""}"><span>${escapeHtml(p.name)}${p.score===max?" ✦":""}</span><b>${p.score} букв</b></div>`).join("");
  gameScreen.classList.add("hidden");resultScreen.classList.remove("hidden");
}
function showSetup(){gameActive=false;gameScreen.classList.add("hidden");resultScreen.classList.add("hidden");setupScreen.classList.remove("hidden");}
$("startGame").onclick=startGame;$("backToSetup").onclick=showSetup;$("changeSettings").onclick=showSetup;
$("playAgain").onclick=()=>{resultScreen.classList.add("hidden");startGame();};
renderNameInputs();
