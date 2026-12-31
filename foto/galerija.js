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
 if(id.startsWith('novo/'))return media+id.slice(5);
 let blob;
 if(large&&!cache.has(id)){
  const r=await fetch('foto/'+id+'.bin',{headers:{Range:'bytes='+start+'-'+(start+n-1)}});
  if(!r.ok)throw Error();blob=await r.blob();if(r.status===206)start=0;
 }else blob=await getPack(id);
 if(blob.size<start+n)throw Error();
 return URL.createObjectURL(blob.slice(start,start+n,'image/webp'))
}
async function show(i){
 let ticket=++selected;current=(i+list.length)%list.length;let row=list[current];let cap=by('caption'),img=by('full');cap.textContent='Učitavanje…';img.removeAttribute('src');by('desc').textContent=row[7]||'';img.alt=row[7]||inside.title;img.onerror=()=>{if(img.hasAttribute('src'))cap.textContent='Slika nije učitana. Pokušajte ponovo.'};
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
 btn.append(img,sub);if(!inside)btn.append(title);else if(x[7]){title.textContent=x[7].slice(0,96);img.alt=x[7];btn.append(title)}grid.append(btn);
 btn.onclick=()=>{if(inside)show(pos);else{backPage=page;inside=x;list=x.items;page=0;draw()}};
 imageURL(ref).then(u=>{if(epoch!==ticket)return URL.revokeObjectURL(u);visible.push(u);img.src=u}).catch(()=>{if(epoch===ticket)notice.textContent='Slike nisu učitane. Osvežite stranicu.'})
 });if(scroll)window.scrollTo(0,0)
}
function filter(returning=false,scroll=false){
 inside=null;page=returning?backPage:0;
 list=albums.filter(g=>(!season.value||g.season===season.value)&&(!topic.value||g.topic===topic.value)&&norm(g.title+' '+g.topic+' '+g.season).includes(norm(search.value))).map(g=>{if(!year.value)return g;let items=g.items.filter(r=>r[6].startsWith(year.value));return {...g,items,altCover:g.altCover||items[0]!==g.items[0]}}).filter(g=>g.items.length);draw(scroll)
}
by('reset').onclick=()=>{if(inside)return filter(true,true);season.value=year.value=topic.value=search.value='';filter()};
for(const el of [year,season,topic,search])el.oninput=()=>filter();
by('prev').onclick=()=>{if(page>0){page--;draw()}};by('next').onclick=()=>{if((page+1)*24<list.length){page++;draw()}};
by('left').onclick=()=>show(current-1);by('right').onclick=()=>show(current+1);by('close').onclick=()=>view.close();
view.onclose=()=>{selected++;if(fullURL)URL.revokeObjectURL(fullURL);by('full').removeAttribute('src')};
view.onkeydown=e=>{if(e.target.tagName==='TEXTAREA')return;if(e.key==='ArrowLeft')show(current-1);if(e.key==='ArrowRight')show(current+1)};
let startX;view.ontouchstart=e=>{startX=e.touches[0].clientX};view.ontouchend=e=>{let dx=e.changedTouches[0].clientX-startX;if(Math.abs(dx)>65)show(current+(dx<0?1:-1))};

const api='https://ysqdigsexbnssqmngyoe.supabase.co',key='sb_publishable_a8A4BStDplZrHyzxvJBtSw_pJCxk4s3',media=api+'/storage/v1/object/public/klub-galerija/',table='/rest/v1/klub_galerija',bucket='/storage/v1/object/klub-galerija';
let original=[],token='',until=0,busy=false;
const photoID=r=>r[3].startsWith('novo/')?r[3].slice(5,-5):r[3]+'-'+r[4];
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
function access(on){for(let k of ['actions','add','logout'])by(k).hidden=!on;by('loginBtn').hidden=on;if(!on){token='';until=0}}
async function request(path,method='GET',body=null,admin=false,headers={}){
 if(admin&&(!token||Date.now()>until)){access(false);throw Error('Prijava je istekla. Ponovo se prijavi.')}
 let h={apikey:key,...headers};if(admin)h.Authorization='Bearer '+token;
 if(body instanceof Blob)h['Content-Type']='image/webp';else if(body){h['Content-Type']='application/json';body=JSON.stringify(body)}
 const r=await fetch(api+path,{method,headers:h,body,cache:'no-store',signal:AbortSignal.timeout(45000)});
 if(!r.ok){if(admin&&r.status===401)access(false);throw Error(path.startsWith('/auth/v1/token')?'Proveri imejl i lozinku.':r.status===401?'Ponovo se prijavi.':'Zahtev nije uspeo ('+r.status+'). Pokušaj ponovo.')}
 return r
}
async function changes(){let result=[];for(let i=0;;i+=500){let rows=await(await request(table+'?select=*&order=kreirano.asc,id.asc&limit=500&offset='+i)).json();result.push(...rows);if(rows.length<500)return result}}
function merge(data,edits){
 let map=new Map(edits.map(x=>[x.id,x])),byAlbum=new Map();
 let arr=data.map(g=>{let gid='@'+photoID(g.items[0]),items=g.items.filter(r=>!map.get(photoID(r))?.uklonjena).map(r=>[...r.slice(0,7),map.get(photoID(r))?.opis||'']);
 let out={...g,gid,items,altCover:!items.length||photoID(items[0])!==photoID(g.items[0])};byAlbum.set(gid,out);return out});
 for(const e of edits){if(e.uklonjena||!e.album||!e.datum||!/^[a-f0-9-]{36}$/.test(e.id))continue;
 let y=+e.datum.slice(0,4)-Number(+e.datum.slice(5,7)<7),sez=y+'/'+(y+1),gid=JSON.stringify([e.album,e.grupa,sez]);
 let g=byAlbum.get(e.album)||byAlbum.get(gid);
 if(!g){g={gid,title:e.album,topic:e.grupa,season:sez,d:e.datum,items:[],altCover:true};arr.unshift(g);byAlbum.set(gid,g)}
 let id='novo/'+e.id;g.items.unshift([id+'-m.webp',0,0,id+'.webp',0,0,e.datum,e.opis]);g.altCover=true
 }
 return arr.filter(g=>g.items.length)
}
function options(el,values){let old=el.value;el.length=1;for(let v of new Set(values))el.add(new Option(v,v));el.value=old; if(el.selectedIndex<0)el.selectedIndex=0}
async function refresh(gid=null,at=0){
 albums=merge(original,await changes());
 options(season,albums.map(g=>g.season).sort().reverse());options(topic,albums.map(g=>g.topic).sort());options(year,albums.flatMap(g=>g.items.map(x=>x[6].slice(0,4))).sort().reverse());
 let found=albums.find(g=>g.gid===gid);
 if(found){inside=found;list=found.items;page=at;draw(false)}else filter()
}
async function submit(form,fn){
 if(busy)return;busy=true;let msg=form.querySelector('output'),dlg=form.parentElement;msg.textContent='Sačekaj…';dlg.oncancel=e=>e.preventDefault();let controls=[...form.elements].filter(x=>x.tagName!=='OUTPUT');controls.forEach(x=>x.disabled=true);
 try{await fn(msg);dlg.close()}catch(e){msg.textContent=e.message}finally{busy=false;controls.forEach(x=>x.disabled=false);dlg.oncancel=null}
}
function openForm(id){let d=by(id);d.querySelector('output').textContent='';d.showModal()}
document.querySelectorAll('.cancel').forEach(b=>b.onclick=()=>b.closest('dialog').close());
by('loginBtn').onclick=()=>openForm('login');by('login').onclose=()=>by('pass').value='';
by('loginForm').onsubmit=e=>{e.preventDefault();submit(e.target,async()=>{
 const r=await(await request('/auth/v1/token?grant_type=password','POST',{email:by('mail').value.trim(),password:by('pass').value})).json();by('pass').value='';token=r.access_token;until=Date.now()+r.expires_in*1000-10000;
 try{if(await(await request('/rest/v1/rpc/galerija_urednik','POST',{},true)).json()!==true)throw Error('Ovaj nalog nema pravo uređivanja.');access(true)}
 catch(e){access(false);throw e}
})};
by('logout').onclick=()=>{request('/auth/v1/logout?scope=local','POST',null,true).catch(()=>{});access(false)};
by('change').onclick=()=>{by('captionInput').value=list[current][7]||'';openForm('edit')};
async function updatePhoto(r,opis,del=false){
 let id=photoID(r);if(r[3].startsWith('novo/')){
 let res=await request(table+'?id=eq.'+id,del?'DELETE':'PATCH',del?null:{opis},true,{Prefer:'return=representation'});
 if(!(await res.json()).length)throw Error('Slika više nije dostupna.')
 }else await request(table+'?on_conflict=id','POST',{id,opis,uklonjena:del},true,{Prefer:'resolution=merge-duplicates'})
}
by('editForm').onsubmit=e=>{e.preventDefault();let r=list[current];submit(e.target,async()=>{let desc=by('captionInput').value.trim();await updatePhoto(r,desc);r[7]=desc;by('desc').textContent=desc;by('full').alt=desc||inside.title;draw(false)})};
async function removeFiles(id){await request(bucket,'DELETE',{prefixes:[id+'.webp',id+'-m.webp']},true)}
by('erase').onclick=async()=>{
 if(busy||!confirm('Obrisati ovu sliku iz javne galerije?'))return;
 let r=list[current],gid=inside.gid,at=page;busy=true;by('erase').disabled=true;
 try{await updatePhoto(r,'',true);view.close();let warn=false;if(r[3].startsWith('novo/'))try{await removeFiles(photoID(r))}catch{warn=true}
 await refresh(gid,at);if(warn)notice.textContent='Slika je uklonjena iz galerije, ali datoteka je ostala u skladištu.'}
 catch(e){alert(e.message)}finally{by('erase').disabled=false;busy=false}
};

const target=by('target');
target.onchange=()=>{by('newFields').hidden=!!target.value;by('nameInput').required=!target.value;let g=albums.find(x=>x.gid===target.value);by('taken').value=g?.d||g?.items[0][6]||today()};
by('add').onclick=()=>{
 by('uploadForm').reset();target.replaceChildren(new Option('＋ Novi album',''));
 for(let g of albums)target.add(new Option(g.title+' · '+(g.d?fmt(g.d):g.season),g.gid));
 by('kind').replaceChildren(...['Utakmice','Ekipa i klub','Treninzi','Tribine','Portreti igrača','Dvorana','Van terena'].map(x=>new Option(x,x)));
 target.value=inside?.gid||'';target.onchange();openForm('upload')
};
async function webp(file){
 const img=await createImageBitmap(file);
 try{const out=[];for(let max of [1600,340]){let c=document.createElement('canvas'),s=Math.min(1,max/Math.max(img.width,img.height));
 c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 let blob=await new Promise(resolve=>c.toBlob(resolve,'image/webp',max===340?.76:.87));if(!blob||blob.type!=='image/webp')throw Error('Pregledač ne podržava pripremu slike.');out.push(blob)}return out}finally{img.close()}
}
let pendingFiles=null;
by('files').onchange=()=>pendingFiles=[...by('files').files];by('upload').onclose=()=>{pendingFiles=null};
by('uploadForm').onsubmit=e=>{e.preventDefault();submit(e.target,async msg=>{
 const dest=albums.find(x=>x.gid===target.value),album=dest?(dest.gid.startsWith('@')?dest.gid:dest.title):by('nameInput').value.trim(),grupa=dest?.topic||by('kind').value,datum=by('taken').value,opis=by('newCaption').value.trim();
 if(!album||(!dest&&album.startsWith('@')))throw Error('Upiši naziv albuma koji ne počinje znakom @.');
 let y=+datum.slice(0,4)-Number(+datum.slice(5,7)<7),sez=y+'/'+(y+1);
 if(dest&&!dest.gid.startsWith('@')&&sez!==dest.season)throw Error('Izaberi datum u sezoni '+dest.season+' ili napravi novi album.');
 let total=pendingFiles?.length||0;if(!total)throw Error('Izaberi fotografije.');
 let completed=0;const gid=dest?.gid||JSON.stringify([album,grupa,sez]);
 try{while(pendingFiles.length){
 let file=pendingFiles[0];msg.textContent='Objavljujem '+(completed+1)+' od '+total+'…';
 let [full,small]=await webp(file),id=crypto.randomUUID();
 await request(bucket+'/'+id+'.webp','POST',full,true);
 try{await request(bucket+'/'+id+'-m.webp','POST',small,true)}catch(err){await removeFiles(id).catch(()=>{});throw err}
 try{await request(table,'POST',{id,album,grupa,datum,opis},true)}catch(err){
 let saved=await request(table+'?select=id&id=eq.'+id).then(r=>r.json()).catch(()=>null);
 if(!saved?.length){if(saved)await removeFiles(id).catch(()=>{});throw err}}
 pendingFiles.shift();completed++
 }}catch(err){if(completed)await refresh(gid);throw Error('Objavljeno '+completed+' od '+total+'. '+err.message+' Ponovi za preostale fotografije.')}
 season.value=year.value=topic.value=search.value='';backPage=0;await refresh(gid);window.scrollTo(0,0)
})};
async function start(){
 try{let r=await fetch('foto/albumi.json');if(!r.ok)throw Error();original=await r.json();await refresh()}
 catch{by('count').textContent='Galerija trenutno nije dostupna.';notice.textContent='Osvežite stranicu da biste pokušali ponovo.'}
}
start();
