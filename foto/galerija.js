'use strict';
const by=id=>document.getElementById(id),grid=by('grid'),view=by('viewer'),season=by('season'),year=by('year'),topic=by('topic'),search=by('search'),notice=by('notice');
let albums=[],list=[],inside=null,current=0,page=0,backPage=0,epoch=0,selected=0,visible=[],fullURL,cache=new Map();
const fmt=d=>d.split('-').reverse().join('.')+'.',norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'dj').trim();
function getPack(id){
 if(cache.has(id))return cache.get(id);
 let promise=fetch('foto/'+id+'.bin').then(r=>{if(!r.ok)throw Error();return r.blob()}).catch(e=>{cache.delete(id);throw e});
 cache.set(id,promise);if(cache.size>12)cache.delete(cache.keys().next().value);return promise
}
async function imageURL([id,start,n],large=false){
 let blob;
 if(large&&!cache.has(id)){
  const r=await fetch('foto/'+id+'.bin',{headers:{Range:'bytes='+start+'-'+(start+n-1)}});
  if(!r.ok)throw Error();blob=await r.blob();if(r.status===206)start=0;
 }else blob=await getPack(id);
 if(blob.size<start+n)throw Error();
 return URL.createObjectURL(blob.slice(start,start+n,'image/webp'))
}
async function show(i){
 let ticket=++selected;current=(i+list.length)%list.length;let row=list[current];let cap=by('caption'),img=by('full');cap.textContent='Učitavanje…';img.removeAttribute('src');img.alt=inside.title;img.onerror=()=>{if(img.hasAttribute('src'))cap.textContent='Slika nije učitana. Pokušajte ponovo.'};
 if(!view.open)view.showModal();
 try{let u=await imageURL(row.slice(3,6),true);if(ticket!==selected){URL.revokeObjectURL(u);return}
 if(fullURL)URL.revokeObjectURL(fullURL);fullURL=u;img.src=u;
 cap.textContent=inside.title+' · '+fmt(row[6])+' · '+(current+1)+' / '+list.length+({'2016-12-04':' · Foto Senko Zupljanin','2021-04-04':' · Foto E. Ćorović'}[row[6]]||'')}
 catch{if(ticket===selected)cap.textContent='Slika nije učitana. Pokušajte ponovo.'}
}
function draw(scroll=true){
 const ticket=++epoch;visible.forEach(x=>URL.revokeObjectURL(x));visible=[];grid.replaceChildren();
 const total=Math.max(1,Math.ceil(list.length/24));page=Math.min(page,total-1);
 by('page').textContent=(page+1)+' / '+total;by('prev').disabled=!page;by('next').disabled=page>=total-1;
 by('count').textContent=inside?'Fotografije · '+list.length:'Albumi · '+list.length+'   /   Fotografije · '+list.reduce((s,g)=>s+g.items.length,0).toLocaleString('sr-Latn');
 by('reset').textContent=inside?'← Svi albumi':'Poništi filtere';by('title').hidden=!inside;by('title').textContent=inside?inside.title+' · '+inside.season:'';
 notice.textContent=list.length?'':'Nema fotografija za izabrane filtere.';
 list.slice(page*24,page*24+24).forEach((x,j)=>{
 const btn=document.createElement('button'),img=new Image(),sub=document.createElement('small'),title=document.createElement('b');
 const pos=page*24+j;let ref=inside?x.slice(0,3):(x.altCover?x.items[0].slice(0,3):['korice',...x.cover]);
 sub.textContent=inside?fmt(x[6])+' · '+(pos+1)+' / '+list.length:(x.d?fmt(x.d):x.season)+' · '+x.items.length+' '+(x.items.length%10===1&&x.items.length%100!==11?'fotografija':x.items.length%10>=2&&x.items.length%10<=4&&!(x.items.length%100>=12&&x.items.length%100<=14)?'fotografije':'fotografija');
 title.textContent=inside?inside.title:x.title;img.alt=title.textContent+' · '+sub.textContent;
 img.onerror=()=>{if(ticket===epoch&&img.hasAttribute('src'))notice.textContent='Neke slike nisu učitane. Osvežite stranicu.'};
 btn.append(img,sub);if(!inside)btn.append(title);grid.append(btn);
 btn.onclick=()=>{if(inside)show(pos);else{backPage=page;inside=x;list=x.items;page=0;draw()}};
 imageURL(ref).then(u=>{if(epoch!==ticket)return URL.revokeObjectURL(u);visible.push(u);img.src=u}).catch(()=>{if(epoch===ticket)notice.textContent='Slike nisu učitane. Osvežite stranicu.'})
 });if(scroll)window.scrollTo(0,0)
}
function filter(returning=false,scroll=false){
 inside=null;page=returning?backPage:0;
 list=albums.filter(g=>(!season.value||g.season===season.value)&&(!topic.value||g.topic===topic.value)&&norm(g.title+' '+g.topic+' '+g.season).includes(norm(search.value))).map(g=>{if(!year.value)return g;let items=g.items.filter(r=>r[6].startsWith(year.value));return {...g,items,altCover:items[0]!==g.items[0]}}).filter(g=>g.items.length);draw(scroll)
}
by('reset').onclick=()=>{if(inside)return filter(true,true);season.value=year.value=topic.value=search.value='';filter()};
for(const el of [year,season,topic,search])el.oninput=()=>filter();
by('prev').onclick=()=>{if(page>0){page--;draw()}};by('next').onclick=()=>{if((page+1)*24<list.length){page++;draw()}};
by('left').onclick=()=>show(current-1);by('right').onclick=()=>show(current+1);by('close').onclick=()=>view.close();
view.onclose=()=>{selected++;if(fullURL)URL.revokeObjectURL(fullURL);by('full').removeAttribute('src')};
view.onkeydown=e=>{if(e.key==='ArrowLeft')show(current-1);if(e.key==='ArrowRight')show(current+1)};
let startX;view.ontouchstart=e=>{startX=e.touches[0].clientX};view.ontouchend=e=>{let dx=e.changedTouches[0].clientX-startX;if(Math.abs(dx)>65)show(current+(dx<0?1:-1))};
fetch('foto/albumi.json').then(r=>r.json()).then(data=>{
 albums=data;
 for(const [el,vals] of [[season,data.map(g=>g.season)],[topic,data.map(g=>g.topic).sort()],[year,data.flatMap(g=>g.items.map(x=>x[6].slice(0,4))).sort().reverse()]])for(let v of new Set(vals))el.add(new Option(v,v));filter()
}).catch(()=>{by('count').textContent='Galerija trenutno nije dostupna. Osvežite stranicu.'});