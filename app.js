const DEFAULT = {
  "name": "Ganzkörper-Kraftzirkel",
  "work": 40,
  "rest": 20,
  "rounds": 3,
  "roundRest": 120,
  "exercises": [
    {
      "name": "Seilspringen",
      "info": "Mit kleinen, beidbeinigen Sprüngen locker springen. Das Seil aus den Handgelenken drehen und weich landen."
    },
    {
      "name": "Klimmzüge",
      "info": "Rücken und Bizeps. Kontrolliert hochziehen und langsam absenken."
    },
    {
      "name": "Dips",
      "info": "Brust und Trizeps. Schultern stabil halten, schmerzfrei absenken."
    },
    {
      "name": "Kniebeugen mit Band",
      "info": "Auf das Band stellen, Enden auf Schulterhöhe halten und Kniebeugen ausführen."
    },
    {
      "name": "Sit-ups",
      "info": "Ohne Schwung aufrichten und langsam absenken."
    },
    {
      "name": "Rückenstrecker",
      "info": "Beine sicher fixieren. Oberkörper nur bis zur neutralen Position aufrichten."
    },
    {
      "name": "Face Pulls mit Band",
      "info": "Band sicher auf Augenhöhe befestigen, zum Gesicht ziehen, Ellenbogen nach außen."
    },
    {
      "name": "Ausfallschritte",
      "info": "Linkes und rechtes Bein abwechseln."
    },
    {
      "name": "Hängendes Beinheben",
      "info": "An die Klimmzugstange hängen, Beine oder Knie ohne Schwung anheben."
    },
    {
      "name": "Plank",
      "info": "Unterarmstütz. Bauch anspannen, ruhig atmen, Rücken neutral halten."
    }
  ]
};

const $=id=>document.getElementById(id), KEY='mycoach-workout-v1';
let plan=structuredClone(DEFAULT),seq=[],idx=0,left=40,running=false,started=false,finished=false,deadline=0,interval=null,audio=null,last=-1,wake=null;
function validate(p){if(!p||typeof p.name!=='string'||!p.name.trim()||!Array.isArray(p.exercises)||p.exercises.length!==10||p.exercises.some(e=>!e||typeof e.name!=='string'||!e.name.trim()||typeof e.info!=='string'))throw Error('Die Datei muss genau zehn Übungen mit name und info enthalten.');for(const [k,min,max] of [['work',1,3600],['rest',0,3600],['rounds',1,20],['roundRest',0,3600]])if(!Number.isInteger(p[k])||p[k]<min||p[k]>max)throw Error('Ungültiger Wert: '+k);return p;}
try{let stored=localStorage.getItem(KEY);if(stored)plan=validate(JSON.parse(stored));}catch(e){}
function save(value=plan){try{localStorage.setItem(KEY,JSON.stringify(value));return true;}catch(e){return false;}}
const fmt=s=>`${String(Math.floor(Math.max(0,s)/60)).padStart(2,'0')}:${String(Math.max(0,s)%60).padStart(2,'0')}`;
function stop(){running=false;clearInterval(interval);interval=null;if(wake){wake.release().catch(()=>{});wake=null;}}
async function lock(){try{if(running&&document.visibilityState==='visible'&&navigator.wakeLock&&!wake)wake=await navigator.wakeLock.request('screen');}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(wake&&wake.released)wake=null;tick();lock();}});
function build(){stop();seq=[];for(let r=1;r<=plan.rounds;r++)for(let e=0;e<10;e++){seq.push({type:'work',duration:plan.work,r,e});let dur=e<9?plan.rest:r<plan.rounds?plan.rest+plan.roundRest:0;if(dur)seq.push({type:e<9?'rest':'roundrest',duration:dur,r,e});}idx=0;left=seq[0].duration;started=false;finished=false;last=-1;for(const k of ['work','rest','rounds','roundRest'])$(k).value=plan[k];renderExercises();render();}
let toneEndsAt = 0;

async function enableAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) throw new Error('AudioContext unavailable');
  if (!audio || audio.state === 'closed') {
    audio = new AudioContext();
    toneEndsAt = 0;
  }
  if (audio.state !== 'running') await audio.resume();
}

function playTone(hertz, seconds) {
  if (audio?.state !== 'running') return;
  const start = audio.currentTime;
  if (start < toneEndsAt) return;
  const end = start + seconds;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const peak = 0.9;
  oscillator.type = 'sine';
  oscillator.frequency.value = hertz;
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(peak, start + 0.015);
  gain.gain.setValueAtTime(peak, end - 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
  oscillator.start(start);
  oscillator.stop(end);
  toneEndsAt = end;
}

function tone(hertz, seconds) {
  if ($('sound').checked) playTone(hertz, seconds);
}

async function startSound(test = false) {
  if (!test && !$('sound').checked) return;
  $('sound-status').textContent = '';
  try {
    await enableAudio();
    if (audio.state !== 'running') throw new Error('AudioContext suspended');
    if (test) playTone(950, 0.35);
    else if (running) tone(950, 0.24);
  } catch {
    $('sound-status').textContent = 'Der Browser konnte den Signalton nicht starten.';
  }
}

$('test-sound').onclick = () => void startSound(true);
$('sound').onchange = () => {
  $('sound-status').textContent = '';
  if ($('sound').checked && running) void startSound();
};

function render(){const p=seq[idx],ex=plan.exercises[p.e],active=p.type==='work',next=seq.slice(idx+1).find(x=>x.type==='work');const rem=finished?0:left+seq.slice(idx+1).reduce((a,b)=>a+b.duration,0),total=seq.reduce((a,b)=>a+b.duration,0);$('round').textContent=`Runde ${p.r}/${plan.rounds}`;$('step').textContent=`Übung ${p.e+1}/10`;$('planName').textContent=plan.name;$('remaining').textContent=fmt(rem);$('progress').value=100*(total-rem)/total;$('phase').textContent=finished?'GESCHAFFT':!started?'BEREIT':!running?'PAUSIERT':active?'TRAINING':p.type==='roundrest'?'RUNDENPAUSE':'PAUSE';$('exercise').textContent=finished?'Training abgeschlossen':active?ex.name:p.type==='roundrest'?'Rundenpause':'Kurze Pause';$('time').textContent=fmt(finished?0:left);$('clockLabel').textContent=finished?'FERTIG':active?'BELASTUNG':'ERHOLUNG';$('arc').style.stroke=active?'#33c487':'#e6a23c';$('arc').style.strokeDashoffset=622.04*(1-(finished?0:left/p.duration));$('info').textContent=finished?'Locker mobilisieren und erholen.':active?ex.info:next?'Vorbereiten: '+plan.exercises[next.e].name:'Erholen';$('start').textContent=finished?'Erneut starten':running?'Pausieren':started?'Fortsetzen':'Training starten';$('nextName').textContent=!finished&&next?plan.exercises[next.e].name:'Trainingsende';renderExerciseState(p.e);}

const canReorder = () => !started || finished;

function renderExerciseState(activeIndex) {
  const locked = !canReorder();
  const hint = locked
    ? 'Zum Bearbeiten gedrückt halten. Sortieren ist vor dem Start möglich.'
    : 'Zum Bearbeiten gedrückt halten. Zum Sortieren am Griff rechts ziehen.';
  if ($('reorder-help').textContent !== hint) $('reorder-help').textContent = hint;
  Array.from($('list').children).forEach((row, index) => {
    row.classList.toggle('active', !finished && activeIndex === index);
    row.querySelector('.exercise-grip').disabled = locked;
  });
}

function renderExercises() {
  $('list').replaceChildren(...plan.exercises.map(exercise => {
    const row = document.createElement('li');
    const name = document.createElement('button');
    name.type = 'button';
    name.className = 'exercise-name';
    name.textContent = exercise.name;
    name.setAttribute('aria-label', exercise.name + ' bearbeiten');
    const info = document.createElement('small');
    info.textContent = exercise.info;
    const grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'exercise-grip';
    grip.textContent = '⠿';
    grip.setAttribute('aria-label', exercise.name + ' verschieben');
    grip.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown');
    row.append(name, info, grip);
    return row;
  }));
}

function reorderExercise(from, to) {
  if (!canReorder() || to < 0 || to >= plan.exercises.length || from === to) return false;
  const exercises = [...plan.exercises];
  const [exercise] = exercises.splice(from, 1);
  exercises.splice(to, 0, exercise);
  return replace({...plan, exercises});
}

const exerciseEditor = $('exercise-editor');
let exerciseToEdit;

function editExercise(row) {
  if (exerciseEditor.open || !row.isConnected) return;
  const index = Array.from($('list').children).indexOf(row);
  const exercise = plan.exercises[index];
  if (!exercise) return;
  exerciseToEdit = index;
  $('edit-name').value = exercise.name;
  $('edit-info').value = exercise.info;
  $('edit-name').setCustomValidity('');
  $('edit-status').textContent = '';
  exerciseEditor.showModal();
}

$('edit-name').addEventListener('input', () => $('edit-name').setCustomValidity(''));
$('cancel-edit').onclick = () => exerciseEditor.close();
$('exercise-form').onsubmit = event => {
  event.preventDefault();
  const name = $('edit-name').value.trim();
  if (!name) {
    $('edit-name').setCustomValidity('Bitte gib einen Übungsnamen ein.');
    $('edit-name').reportValidity();
    return;
  }
  const info = $('edit-info').value.trim();
  const exercises = plan.exercises.map((exercise, index) =>
    index === exerciseToEdit ? {...exercise, name, info} : exercise);
  const updated = {...plan, exercises};
  if (!save(updated)) {
    $('edit-status').textContent = 'Die Änderungen konnten nicht gespeichert werden.';
    return;
  }
  plan = updated;
  exerciseEditor.close();
  renderExercises();
  render();
  $('list').children[exerciseToEdit].querySelector('.exercise-name').focus({preventScroll: true});
  $('status').textContent = 'Übung lokal gespeichert.';
};

installLongPressReorder($('list'), 'li', canReorder, (row, from, to) => reorderExercise(from, to), editExercise);
$('list').addEventListener('click', event => {
  const button = event.target.closest('.exercise-name');
  if (button) editExercise(button.parentElement);
});
$('list').addEventListener('keydown', event => {
  if (!event.target.classList.contains('exercise-grip') || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  const from = Array.from($('list').children).indexOf(event.target.parentElement);
  const to = from + (event.key === 'ArrowUp' ? -1 : 1);
  if (reorderExercise(from, to)) $('list').children[to].querySelector('.exercise-grip').focus();
});

function tick(){if(!running)return;let now=Date.now();while(now>=deadline){if(idx===seq.length-1){left=0;finished=true;stop();tone(1100,.55);render();return;}idx++;deadline+=seq[idx].duration*1000;last=-1;tone(seq[idx].type==='work'?1100:480,.3);}left=Math.max(0,Math.ceil((deadline-now)/1000));if(left<=3&&left>0&&left!==last){tone(680,.10);last=left;}render();}
$('start').onclick=()=>{if(finished)build();if(running){tick();stop();render();return;}running=true;started=true;deadline=Date.now()+left*1000;interval=setInterval(tick,200);lock();void startSound();render();};
function move(d){if(d>0&&idx===seq.length-1){stop();finished=true;left=0;render();return;}idx=Math.max(0,Math.min(seq.length-1,idx+d));left=seq[idx].duration;finished=false;last=-1;if(running){deadline=Date.now()+left*1000;tone(seq[idx].type==='work'?1100:480,.3);}render();}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('reset').onclick=build;
function replace(p){validate(p);if(started&&!finished&&!confirm('Aktuelles Training zurücksetzen?'))return false;plan=p;let ok=save();build();$('status').textContent=ok?'Trainingsplan lokal gespeichert.':'Plan geladen, lokale Speicherung nicht verfügbar.';return true;}
$('apply').onclick=()=>{try{let p=structuredClone(plan);for(const k of ['work','rest','rounds','roundRest'])p[k]=Number($(k).value);replace(p);}catch(e){$('status').textContent=e.message;alert(e.message);}};
$('file').onchange=async e=>{try{let f=e.target.files[0];if(f)replace(JSON.parse(await f.text()));}catch(err){$('status').textContent='Import fehlgeschlagen: '+err.message;}finally{e.target.value='';}};
$('export').onclick=()=>{let u=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}));let a=document.createElement('a');a.href=u;a.download='workout.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};$('default').onclick=()=>replace(structuredClone(DEFAULT));
let installEvent;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('install').hidden=false;});$('install').onclick=async()=>{if(installEvent){await installEvent.prompt();installEvent=null;$('install').hidden=true;}};
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});build();
