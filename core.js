export const KEY = 'mywords.v1';
export const modes = [
 ['cards','Flashcards','See both sides. Make a connection.','#169e88','cards'],
 ['training','Training cards','Recall it first, then turn the card.','#2984b4','training'],
 ['build','Build a word','Put the letters in their place.','#9146b2','letters'],
 ['choice','Choose translation','One word. Find its meaning.','#354b60','choice'],
 ['audio-build','Audio spelling','Listen closely. Build the word.','#e68022','audioletters'],
 ['audio-choice','Audio translation','Hear a word. Choose its meaning.','#f0584e','audiochoice'],
 ['find','Find the word','Find a hidden word in the grid.','#859bb0','grid'],
 ['pairs','Match pairs','Bring words and meanings together.','#24ae65','pairs'],
 ['truefalse','True or false','Does this translation match?','#94a4a6','boolean'],
 ['memory','Memory','Turn the tiles. Remember the pairs.','#cf7f6d','memory']
];
export const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const shuffle = a => { const b=[...a]; for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b; };
export const normalize = s => s.normalize('NFC').trim().toLocaleLowerCase();
export function validateBackup(data){
 if(!data || data.version!==1 || !Array.isArray(data.lessons) || data.lessons.length>1000) throw Error('This is not a valid MyWords backup.');
 const ids=new Set();
 const lessons=data.lessons.map(l=>{
  if(typeof l.id!=='string'||ids.has(l.id)||typeof l.name!=='string'||!l.name.trim()||l.name.length>120||!Array.isArray(l.words)||l.words.length>20000) throw Error('Invalid lesson in backup.');
  ids.add(l.id); const wids=new Set();
  const words=l.words.map(w=>{if(typeof w.id!=='string'||wids.has(w.id)||typeof w.term!=='string'||typeof w.translation!=='string'||!w.term.trim()||!w.translation.trim()||w.term.length>200||w.translation.length>200)throw Error('Invalid word in backup.');wids.add(w.id);return {id:w.id,term:w.term.trim(),translation:w.translation.trim(),...(w.progress?{progress:validateProgress(w.progress)}:{})};});
  const stats={}; for(const [key] of modes){const st=l.stats?.[key];if(st && Number.isSafeInteger(st.correct)&&Number.isSafeInteger(st.wrong)&&st.correct>=0&&st.wrong>=0) stats[key]={correct:st.correct,wrong:st.wrong};}
  return {id:l.id,name:l.name.trim(),language:typeof l.language==='string'?l.language.slice(0,35):'en-US',words,stats};
 });return {version:1,lessons,settings:{spellingInput:data.settings?.spellingInput==='keyboard'?'keyboard':'tiles'}};
}
export function starter(){return {version:1,settings:{spellingInput:'tiles'},lessons:[{id:uid(),name:'Fruit & vegetables',language:'en-US',stats:{},words:[['apple','яблоко'],['orange','апельсин'],['carrot','морковь'],['lemon','лимон'],['tomato','помидор'],['pear','груша'],['potato','картофель'],['grape','виноград']].map(([term,translation])=>({id:uid(),term,translation}))}]};}
export function parseWords(text){return text.split(/\r?\n/).filter(s=>s.trim()).map((line,i)=>{const parts=line.split(/\t|\s+[—–-]\s+|\s*=\s*/);if(parts.length!==2||!parts[0].trim()||!parts[1].trim())throw Error(`Line ${i+1}: use word = translation.`);if(parts.some(p=>p.trim().length>200))throw Error(`Line ${i+1}: maximum 200 characters per field.`);return {id:uid(),term:parts[0].trim(),translation:parts[1].trim()};});}
export function wordGrid(term){
 const letters=Array.from(term.normalize('NFC').toLocaleUpperCase()).filter(c=>! /\s/.test(c));
 if(!letters.length||letters.length>24)return null;
 const n=Math.max(5,letters.length); const horizontal=Math.random()>.5;const fixed=Math.floor(Math.random()*n);const start=Math.floor(Math.random()*(n-letters.length+1));
 const alphabet=Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ'+letters.join(''));const cells=Array.from({length:n*n},()=>alphabet[Math.floor(Math.random()*alphabet.length)]);const path=[];
 letters.forEach((c,i)=>{const idx=horizontal?fixed*n+start+i:(start+i)*n+fixed;cells[idx]=c;path.push(idx);});return {n,cells,path};
}

export function validateProgress(value){
 const progress={score:0,modes:{},lastPracticed:null};
 progress.score=Number.isFinite(value?.score)?Math.max(0,Math.min(100,value.score)):0;
 for(const [mode] of modes){const st=value?.modes?.[mode];if(st&&Number.isSafeInteger(st.correct)&&st.correct>=0&&Number.isSafeInteger(st.wrong)&&st.wrong>=0)progress.modes[mode]={correct:st.correct,wrong:st.wrong};}
 if(typeof value?.lastPracticed==='string'&&Number.isFinite(Date.parse(value.lastPracticed)))progress.lastPracticed=value.lastPracticed;
 return progress;
}
export function updateWordProgress(word,mode,ok,now=new Date().toISOString()){
 if(!modes.some(m=>m[0]===mode))throw Error('Unknown practice mode');
 const p=validateProgress(word.progress),st=p.modes[mode]||{correct:0,wrong:0};
 const weight=['build','audio-build','training'].includes(mode)?16:['cards','truefalse','memory'].includes(mode)?8:12;
 p.score=Math.max(0,Math.min(100,p.score+(ok?weight:-24)));
 st[ok?'correct':'wrong']++;p.modes[mode]=st;p.lastPracticed=now;word.progress=p;return p;
}
export function wordMastery(word){
 const p=validateProgress(word.progress),attempts=Object.values(p.modes).reduce((n,s)=>n+s.correct+s.wrong,0);
 const practicedModes=Object.values(p.modes).filter(s=>s.correct>0).length;
 const score=Math.round(Math.min(p.score,practicedModes<3?79:100));
 return {score,attempts,label:!attempts?'New':score>=80?'Learned':score>=40?'Familiar':'Learning'};
}
export function lessonMastery(lesson){return lesson.words.length?Math.round(lesson.words.reduce((n,w)=>n+wordMastery(w).score,0)/lesson.words.length):0;}
