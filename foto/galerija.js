/* Galerija OKK Novi Pazar. Spisak albuma je u foto/albumi.json, slike u foto/*.bin,
   a izmene iz uređivanja (opisi, brisanje, nove slike) čuvaju se u Supabase tabeli klub_galerija. */
(() => {
'use strict';
const by = id => document.getElementById(id);
const el = (tag, props = {}, ...deca) => { const e = Object.assign(document.createElement(tag), props); e.append(...deca); return e; };
const MES = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar'];
const datum = d => { const [g, m, n] = d.split('-').map(Number); return `${n}. ${MES[m - 1]} ${g}.`; };
const oblik = (n, jedan, dva, pet) => n.toLocaleString('sr-Latn') + ' ' + (n % 10 === 1 && n % 100 !== 11 ? jedan : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? dva : pet);
const slika = n => oblik(n, 'fotografija', 'fotografije', 'fotografija'), albuma = n => oblik(n, 'album', 'albuma', 'albuma');
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'dj').trim();
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const kratka = s => s.slice(0, 4) + '/' + s.slice(-2) + '.', kljuc = s => s.slice(0, 4) + '-' + s.slice(-2);
const OPSTI = ['Sa parketa', 'Ekipa i klub', 'Tribine', 'Dvorana', 'Treninzi', 'Portreti igrača'];

let albumi = [], sezona = '', otvoren = null, trenutna = -1, vrsta = '', upit = '';

/* ---------- učitavanje slika ---------- */
const media = 'https://ysqdigsexbnssqmngyoe.supabase.co/storage/v1/object/public/klub-galerija/';
let adrese = [], red = [], zakazano = false, krug = 0;

async function deo(paket, od, n) {
  const r = await fetch(`foto/${paket}.bin`, { headers: { Range: `bytes=${od}-${od + n - 1}` } });
  if (!r.ok) throw Error();
  const b = await r.blob();
  return r.status === 206 ? { b, od } : { b, od: 0 };
}
// Sličice koje stoje jedna do druge u paketu traže se jednim zahtevom.
function posalji() {
  zakazano = false;
  const zahtevi = red.sort((a, b) => a.ref[0].localeCompare(b.ref[0]) || a.ref[1] - b.ref[1]); red = [];
  const grupe = [];
  for (const z of zahtevi) {
    const [p, od, n] = z.ref, g = grupe.at(-1);
    if (g && g.p === p && od - g.do < 60000 && od + n - g.od < 1200000) { g.do = Math.max(g.do, od + n); g.z.push(z); }
    else grupe.push({ p, od, do: od + n, z: [z] });
  }
  for (const g of grupe) (async () => {
    let r;
    for (let i = 0; !r; i++) try { r = await deo(g.p, g.od, g.do - g.od); } catch { if (i) return; }
    for (const z of g.z) {
      if (z.krug !== krug) continue;
      const s = z.ref[1] - r.od, u = URL.createObjectURL(r.b.slice(s, s + z.ref[2], 'image/webp'));
      adrese.push(u); z.img.src = u;
    }
  })();
}
const ref = new WeakMap();
const vidi = new IntersectionObserver(u => {
  for (const x of u) if (x.isIntersecting) {
    vidi.unobserve(x.target); const { img, r } = ref.get(x.target);
    if (typeof r === 'string') img.src = r;
    else { red.push({ ref: r, img, krug }); if (!zakazano) { zakazano = true; setTimeout(posalji, 30); } }
  }
}, { rootMargin: '500px 0px' });
function slicica(okvir, r, alt) {
  const img = el('img', { alt, decoding: 'async' }); img.onload = () => img.classList.add('ok');
  okvir.append(img); ref.set(okvir, { img, r }); vidi.observe(okvir); return img;
}
function ocisti() { krug++; vidi.disconnect(); red = []; adrese.forEach(u => URL.revokeObjectURL(u)); adrese = []; by('sadrzaj').replaceChildren(); }

/* ---------- albumi ---------- */
const ime = g => g.title === 'Sa parketa' && g.d ? `Sa parketa, ${datum(g.d).replace(/ \d{4}\.$/, '')}` : g.title.replaceAll(' – ', '\u00a0– ');
const kada = g => g.d ? datum(g.d) : 'Tokom sezone ' + kratka(g.season);
const adresa = g => `#${kljuc(g.season)}/${g.slug}`;
const vaznost = g => !OPSTI.includes(g.title) ? 0 : g.d ? 1 : 2;

function kartica(g) {
  const a = el('a', { href: adresa(g) }), k = el('div', { className: 'kor' }), o = el('div', { className: 'o' });
  slicica(k, g.naslovna, '');
  o.append(el('h3', { textContent: ime(g) }), el('small', {}, ...(g.d && g.title !== 'Sa parketa' ? [datum(g.d), el('br')] : []), slika(g.items.length)));
  a.append(k, o); return a;
}
function spisak() {
  ocisti();
  const q = norm(upit), svi = !sezona && !vrsta && !q;
  const nadjeni = albumi.filter(g => (!sezona || g.season === sezona) && (!vrsta || g.topic === vrsta) && norm(ime(g) + ' ' + g.topic + ' ' + kada(g)).includes(q));
  by('nazad').hidden = true; by('filteri').hidden = false; by('zaglavlje').classList.remove('uAlbumu');
  by('naslov').textContent = 'Galerija';
  const ukupno = albumi.reduce((s, g) => s + g.items.length, 0), sez = [...new Set(albumi.map(g => g.season))].sort();
  by('podnaslov').textContent = albumi.length ? `${slika(ukupno)} sa utakmica i klupskih događaja, od sezone ${kratka(sez[0])} do ${kratka(sez.at(-1))}` : 'Fotografije sa utakmica i klupskih događaja.';
  document.title = (sezona ? `Galerija ${kratka(sezona)}` : 'Galerija') + ' | OKK Novi Pazar';
  for (const b of by('sezone').children) { const da = b.dataset.s === sezona; if (da && b.getAttribute('aria-pressed') !== 'true') b.scrollIntoView({ block: 'nearest', inline: 'center' }); b.setAttribute('aria-pressed', da); }
  by('stanje').textContent = nadjeni.length ? '' : 'Nema albuma za ovaj izbor. Probaj drugu sezonu ili kraću pretragu.';
  for (const s of sez.reverse()) {
    const g = nadjeni.filter(x => x.season === s); if (!g.length) continue;
    const vise = svi && g.length > 4;
    const hd = el('div', { className: 'hd' }, el('div', {}, el('h2', { textContent: kratka(s) }), el('small', { textContent: `${albuma(g.length)}, ${slika(g.reduce((z, x) => z + x.items.length, 0))}` })));
    if (vise) hd.append(el('button', { textContent: 'Svi albumi', ariaLabel: `Svi albumi sezone ${kratka(s)}`, onclick: () => idi('#' + kljuc(s)) }));
    by('sadrzaj').append(el('section', { className: 'sez' }, hd, el('div', { className: 'albumi' }, ...(vise ? g.slice(0, 4) : g).map(kartica))));
  }
}

/* ---------- jedan album ---------- */
const kolona = () => innerWidth > 1100 ? 4 : innerWidth > 700 ? 3 : 2;
let brojKolona = 0;
function album() {
  ocisti(); const g = otvoren;
  by('filteri').hidden = true; by('zaglavlje').classList.add('uAlbumu');
  by('nazad').hidden = false; by('nazad').textContent = '‹ Sezona ' + kratka(g.season); by('nazad').href = '#' + kljuc(g.season);
  by('naslov').textContent = g.title.replaceAll(' – ', '\u00a0– '); by('podnaslov').textContent = `${kada(g).replace(/\.$/, '')}, ${slika(g.items.length)}`;
  document.title = `${ime(g)}, ${kratka(g.season)} | OKK Novi Pazar`; by('stanje').textContent = '';
  brojKolona = kolona();
  const kol = Array.from({ length: brojKolona }, () => ({ h: 0, e: el('div') }));
  g.items.forEach((x, i) => {
    const k = kol.reduce((a, b) => b.h < a.h - .01 ? b : a), a = el('a', { href: adresa(g) + '/' + x.id });
    const img = slicica(a, x.mala, x.opis || `${g.title}, ${datum(x.d)}, slika ${i + 1}`);
    a.style.aspectRatio = x.r || 1.5;
    if (!x.r) img.addEventListener('load', () => { x.r = img.naturalWidth / img.naturalHeight; a.style.aspectRatio = x.r; });
    k.e.append(a); k.h += 1 / (x.r || 1.5) + .03;
  });
  by('sadrzaj').append(el('div', { className: 'slike' }, ...kol.map(k => k.e)));
}
let zaKolone; addEventListener('resize', () => { clearTimeout(zaKolone); zaKolone = setTimeout(() => { if (otvoren && kolona() !== brojKolona) album(); }, 150); });

/* ---------- velika slika ---------- */
const prozor = by('pregled'), velika = by('velika'), kes = new Map();
function velikaAdresa(x) {
  if (kes.has(x.id)) return kes.get(x.id);
  const p = typeof x.velika === 'string' ? Promise.resolve(x.velika) : (async () => {
    const [paket, od, n] = x.velika, r = await deo(paket, od, n); let b = r.b.slice(od - r.od, od - r.od + n, 'image/webp');
    if (x.isecak) try { // slika iz storija: bez jednobojnih traka iznad i ispod
      const s = await createImageBitmap(b, ...x.isecak), c = el('canvas', { width: s.width, height: s.height }); c.getContext('2d').drawImage(s, 0, 0);
      b = await new Promise((da, ne) => c.toBlob(z => z ? da(z) : ne(), 'image/jpeg', .93));
    } catch {}
    return URL.createObjectURL(b);
  })();
  p.catch(() => kes.delete(x.id)); kes.set(x.id, p);
  if (kes.size > 7) { const [k, v] = kes.entries().next().value; kes.delete(k); v.then(u => u.startsWith('blob:') && URL.revokeObjectURL(u), () => {}); }
  return p;
}
const POTPIS = { '2016-12-04': 'foto Senko Zupljanin', '2021-04-04': 'foto E. Ćorović' };
async function prikazi(i) {
  const l = otvoren.items; trenutna = i; const x = l[i];
  by('cAlbum').textContent = otvoren.title; by('cDatum').textContent = [datum(x.d), POTPIS[x.d]].filter(Boolean).join(', ');
  by('opis').textContent = x.opis; by('broj').textContent = `${i + 1} / ${l.length}`; by('levo').disabled = by('desno').disabled = l.length < 2;
  velika.removeAttribute('src'); velika.alt = x.opis || `${otvoren.title}, ${datum(x.d)}`;
  if (!prozor.open) prozor.showModal();
  try {
    const u = await velikaAdresa(x); if (l[trenutna] !== x || !prozor.open) return;
    velika.src = u; if (l.length > 1) { velikaAdresa(l[(i + 1) % l.length]).catch(() => {}); }
  } catch { if (l[trenutna] === x) by('opis').textContent = 'Slika nije učitana. Proveri vezu i pokušaj ponovo.'; }
}
const pomeri = k => { const l = otvoren.items, i = (trenutna + k + l.length) % l.length; history.replaceState(history.state, '', adresa(otvoren) + '/' + l[i].id); prikazi(i); };
const zatvori = () => { if (history.state?.izAlbuma) history.back(); else { history.replaceState(null, '', adresa(otvoren)); trenutna = -1; prozor.close(); } };
by('levo').onclick = () => pomeri(-1); by('desno').onclick = () => pomeri(1); by('zatvori').onclick = zatvori;
prozor.oncancel = e => { e.preventDefault(); zatvori(); };
prozor.onkeydown = e => { if (e.key === 'ArrowLeft') pomeri(-1); if (e.key === 'ArrowRight') pomeri(1); };
let pocetak = null; const platno = by('platno');
platno.ontouchstart = e => { pocetak = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; };
platno.ontouchmove = e => { if (e.touches.length > 1) pocetak = null; };
platno.ontouchend = e => {
  if (!pocetak || (window.visualViewport?.scale || 1) > 1.05) return;
  const dx = e.changedTouches[0].clientX - pocetak[0], dy = e.changedTouches[0].clientY - pocetak[1]; pocetak = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3 && otvoren.items.length > 1) pomeri(dx < 0 ? 1 : -1);
  else if (dy > 110 && dy > Math.abs(dx) * 1.5) zatvori();
};

/* ---------- adrese: #sezona, #sezona/album, #sezona/album/slika ---------- */
history.scrollRestoration = 'manual';
const mesta = new Map(); let sadasnja = null;
const zapamti = () => { if (sadasnja !== null) mesta.set(sadasnja, scrollY); };
function idi(h) { zapamti(); mesta.delete(h); history.pushState(null, '', h || location.pathname + location.search); put(); }
function put() {
  const [s = '', a = '', f = ''] = decodeURIComponent(location.hash.slice(1)).split('/');
  const g = a && albumi.find(x => kljuc(x.season) === s && x.slug === a), sez = albumi.find(x => kljuc(x.season) === s)?.season || '';
  const baza = g ? adresa(g) : sez ? '#' + kljuc(sez) : '';
  if (baza !== sadasnja) {
    otvoren = g || null; if (g) album(); else { sezona = sez; spisak(); }
    sadasnja = baza; scrollTo({ top: mesta.get(baza) || 0, behavior: 'instant' });
  }
  const i = g && f ? g.items.findIndex(x => x.id === f) : -1;
  if (i >= 0) prikazi(i); else { trenutna = -1; if (prozor.open) prozor.close(); }
}
addEventListener('popstate', put);
document.addEventListener('click', e => {
  const a = e.target.closest('main a[href^="#"], #nazad'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); const h = a.getAttribute('href');
  if (h.split('/').length === 3) { zapamti(); history.pushState({ izAlbuma: true }, '', h); put(); }
  else if (a.id === 'nazad' && history.state?.izSpiska) history.back();
  else { zapamti(); mesta.delete(h); history.pushState(a.id === 'nazad' ? null : { izSpiska: true }, '', h); put(); }
});
addEventListener('scroll', () => { if (!prozor.open) zapamti(); }, { passive: true });
by('vrsta').onchange = () => { vrsta = by('vrsta').value; spisak(); };
let zaPretragu; by('trazi').oninput = () => { clearTimeout(zaPretragu); zaPretragu = setTimeout(() => { upit = by('trazi').value; if (!otvoren) spisak(); }, 160); };

/* ---------- podaci ---------- */
const api = 'https://ysqdigsexbnssqmngyoe.supabase.co', key = 'sb_publishable_a8A4BStDplZrHyzxvJBtSw_pJCxk4s3', table = '/rest/v1/klub_galerija', bucket = '/storage/v1/object/klub-galerija';
let izvor = [], token = '', do_ = 0, zauzeto = false;
const danas = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const sezonaZa = d => { const y = +d.slice(0, 4) - Number(+d.slice(5, 7) < 7); return y + '/' + (y + 1); };
function pristup(da) { by('alat').hidden = by('radnje').hidden = !da; by('uredi').parentElement.hidden = da; if (!da) { token = ''; do_ = 0; } }
async function zahtev(path, method = 'GET', body = null, admin = false, headers = {}) {
  if (admin && (!token || Date.now() > do_)) { pristup(false); throw Error('Prijava je istekla. Ponovo se prijavi.'); }
  const h = { apikey: key, ...headers }; if (admin) h.Authorization = 'Bearer ' + token;
  if (body instanceof Blob) h['Content-Type'] = 'image/webp'; else if (body) { h['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
  const r = await fetch(api + path, { method, headers: h, body, cache: 'no-store', signal: AbortSignal.timeout(45000) });
  if (!r.ok) { if (admin && r.status === 401) pristup(false); throw Error(path.startsWith('/auth/v1/token') ? 'Proveri imejl i lozinku.' : r.status === 401 ? 'Ponovo se prijavi.' : 'Zahtev nije uspeo (' + r.status + '). Pokušaj ponovo.'); }
  return r;
}
async function izmene() { const sve = []; for (let i = 0; ; i += 500) { const r = await (await zahtev(table + '?select=*&order=kreirano.asc,id.asc&limit=500&offset=' + i)).json(); sve.push(...r); if (r.length < 500) return sve; } }
function spoji(podaci, izm) {
  const m = new Map(izm.map(x => [x.id, x])), poId = new Map();
  const svi = podaci.map(g => {
    const items = g.items.map(r => ({ id: r[3] + '-' + r[4], mala: r.slice(0, 3), velika: r.slice(3, 6), d: r[6], r: r[7], isecak: r[8] })).filter(x => !m.get(x.id)?.uklonjena).map(x => ({ ...x, opis: m.get(x.id)?.opis || '' }));
    const out = { gid: g.id, season: g.season, topic: g.topic, title: g.title, d: g.d, items, naslovna: items.some(x => x.id === g.c) ? ['naslovne', ...g.cover] : items[0]?.mala };
    poId.set(g.id, out); return out;
  });
  for (const e of izm) {
    if (e.uklonjena || !e.album || !e.datum || !/^[a-f0-9-]{36}$/.test(e.id)) continue;
    const sez = sezonaZa(e.datum), gid = JSON.stringify([e.album, e.grupa, sez]);
    let g = poId.get(e.album) || poId.get(gid);
    if (!g) { g = { gid, title: e.album, topic: e.grupa, season: sez, d: e.datum, items: [] }; svi.push(g); poId.set(gid, g); }
    g.items.unshift({ id: e.id, novo: true, mala: media + e.id + '-m.webp', velika: media + e.id + '.webp', d: e.datum, opis: e.opis || '' });
    if (!g.gid.startsWith('@')) g.naslovna = g.items[0].mala;
  }
  const puni = svi.filter(g => g.items.length), zauzeti = new Set();
  puni.sort((a, b) => b.season.localeCompare(a.season) || vaznost(a) - vaznost(b) || (b.d || '').localeCompare(a.d || '') || b.items.length - a.items.length);
  for (const g of puni) { const s = slug(g.title + ' ' + (g.d || '')) || 'album'; let n = s, i = 2; while (zauzeti.has(g.season + n)) n = s + '-' + i++; zauzeti.add(g.season + n); g.slug = n; }
  return puni;
}
async function osvezi(gid = null) {
  albumi = spoji(izvor, await izmene().catch(() => izmene()));
  const v = by('vrsta'); v.length = 1; for (const t of [...new Set(albumi.map(g => g.topic))].sort((a, b) => a.localeCompare(b, 'sr-Latn'))) v.add(new Option(t, t)); v.value = vrsta; if (v.selectedIndex < 0) { v.selectedIndex = 0; vrsta = ''; }
  by('sezone').replaceChildren(...['', ...new Set(albumi.map(g => g.season))].map(s => { const b = el('button', { textContent: s ? kratka(s) : 'Sve sezone', onclick: () => idi(s ? '#' + kljuc(s) : '') }); b.dataset.s = s; return b; }));
  if (gid) { const g = albumi.find(x => x.gid === gid); history.replaceState(null, '', g ? adresa(g) : location.pathname); }
  const y = scrollY, ista = sadasnja; sadasnja = null; put(); if (gid && ista === sadasnja) scrollTo({ top: y, behavior: 'instant' });
}

/* ---------- uređivanje ---------- */
async function posao(forma, fn) {
  if (zauzeto) return; zauzeto = true; const poruka = forma.querySelector('output'), d = forma.parentElement; poruka.textContent = 'Sačekaj…'; d.oncancel = e => e.preventDefault();
  const polja = [...forma.elements].filter(x => x.tagName !== 'OUTPUT'); polja.forEach(x => x.disabled = true);
  try { await fn(poruka); d.close(); } catch (e) { poruka.textContent = e.message; } finally { zauzeto = false; polja.forEach(x => x.disabled = false); d.oncancel = null; }
}
function otvori(id) { const d = by(id); d.querySelector('output').textContent = ''; d.showModal(); }
const forma = id => by(id).querySelector('form');
document.querySelectorAll('.otkazi').forEach(b => b.onclick = () => b.closest('dialog').close());
by('uredi').onclick = () => otvori('dPrijava'); by('dPrijava').onclose = () => by('lozinka').value = '';
forma('dPrijava').onsubmit = e => { e.preventDefault(); posao(e.target, async () => {
  const r = await (await zahtev('/auth/v1/token?grant_type=password', 'POST', { email: by('mail').value.trim(), password: by('lozinka').value })).json(); by('lozinka').value = ''; token = r.access_token; do_ = Date.now() + r.expires_in * 1000 - 10000;
  try { if (await (await zahtev('/rest/v1/rpc/galerija_urednik', 'POST', {}, true)).json() !== true) throw Error('Ovaj nalog nema pravo uređivanja.'); pristup(true); scrollTo({ top: 0 }); }
  catch (g) { pristup(false); throw g; }
}); };
by('odjava').onclick = () => { zahtev('/auth/v1/logout?scope=local', 'POST', null, true).catch(() => {}); pristup(false); };
by('menjaj').onclick = () => { by('noviOpis').value = otvoren.items[trenutna].opis; otvori('dOpis'); };
async function izmeni(x, opis, brisanje = false) {
  if (x.novo) {
    const r = await zahtev(table + '?id=eq.' + x.id, brisanje ? 'DELETE' : 'PATCH', brisanje ? null : { opis }, true, { Prefer: 'return=representation' });
    if (!(await r.json()).length) throw Error('Slika više nije dostupna.');
  } else await zahtev(table + '?on_conflict=id', 'POST', { id: x.id, opis, uklonjena: brisanje }, true, { Prefer: 'resolution=merge-duplicates' });
}
forma('dOpis').onsubmit = e => { e.preventDefault(); const x = otvoren.items[trenutna]; posao(e.target, async () => { const t = by('noviOpis').value.trim(); await izmeni(x, t); x.opis = t; by('opis').textContent = t; velika.alt = t || otvoren.title; }); };
const skloni = id => zahtev(bucket, 'DELETE', { prefixes: [id + '.webp', id + '-m.webp'] }, true);
by('brisi').onclick = async () => {
  if (zauzeto || !confirm('Obrisati ovu sliku iz javne galerije?')) return;
  const x = otvoren.items[trenutna], gid = otvoren.gid; zauzeto = true; by('brisi').disabled = true;
  try {
    await izmeni(x, '', true); let ostalo = false; if (x.novo) try { await skloni(x.id); } catch { ostalo = true; }
    trenutna = -1; prozor.close(); await osvezi(gid); if (ostalo) by('stanje').textContent = 'Slika je uklonjena iz galerije, ali datoteka je ostala u skladištu.';
  } catch (g) { alert(g.message); } finally { by('brisi').disabled = false; zauzeto = false; }
};
const uAlbum = by('uAlbum'); let izabrane = null;
uAlbum.onchange = () => { by('noviAlbum').hidden = !!uAlbum.value; by('imeAlbuma').required = !uAlbum.value; const g = albumi.find(x => x.gid === uAlbum.value); by('datumSlike').value = g?.d || g?.items[0].d || danas(); };
by('dodaj').onclick = () => {
  forma('dDodaj').reset(); uAlbum.replaceChildren(new Option('Novi album', ''));
  for (const g of albumi) uAlbum.add(new Option(`${g.title}, ${g.d ? datum(g.d) : kratka(g.season)}`, g.gid));
  by('vrstaAlbuma').replaceChildren(...['Utakmice', 'Ekipa i klub', 'Treninzi', 'Tribine', 'Portreti igrača', 'Dvorana', 'Van terena'].map(x => new Option(x, x)));
  uAlbum.value = otvoren?.gid || ''; uAlbum.onchange(); otvori('dDodaj');
};
async function webp(file) {
  const img = await createImageBitmap(file);
  try {
    const out = []; for (const [max, q] of [[1600, .87], [640, .76]]) {
      const s = Math.min(1, max / Math.max(img.width, img.height)), c = el('canvas', { width: Math.max(1, Math.round(img.width * s)), height: Math.max(1, Math.round(img.height * s)) }); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const b = await new Promise(da => c.toBlob(da, 'image/webp', q)); if (!b || b.type !== 'image/webp') throw Error('Pregledač ne podržava pripremu slike.'); out.push(b);
    } return out;
  } finally { img.close(); }
}
by('datoteke').onchange = () => izabrane = [...by('datoteke').files]; by('dDodaj').onclose = () => { izabrane = null; };
forma('dDodaj').onsubmit = e => { e.preventDefault(); posao(e.target, async poruka => {
  const g = albumi.find(x => x.gid === uAlbum.value), album = g ? (g.gid.startsWith('@') ? g.gid : g.title) : by('imeAlbuma').value.trim(), grupa = g?.topic || by('vrstaAlbuma').value, dan = by('datumSlike').value, opis = by('opisSlika').value.trim();
  if (!album || (!g && album.startsWith('@'))) throw Error('Upiši naziv albuma koji ne počinje znakom @.');
  const sez = sezonaZa(dan); if (g && !g.gid.startsWith('@') && sez !== g.season) throw Error('Izaberi datum u sezoni ' + g.season + ' ili napravi novi album.');
  const ukupno = izabrane?.length || 0; if (!ukupno) throw Error('Izaberi fotografije.');
  let gotovo = 0; const gid = g?.gid || JSON.stringify([album, grupa, sez]);
  try { while (izabrane.length) {
    poruka.textContent = `Objavljujem ${gotovo + 1} od ${ukupno}…`;
    const [puna, mala] = await webp(izabrane[0]), id = crypto.randomUUID();
    await zahtev(bucket + '/' + id + '.webp', 'POST', puna, true);
    try { await zahtev(bucket + '/' + id + '-m.webp', 'POST', mala, true); } catch (x) { await skloni(id).catch(() => {}); throw x; }
    try { await zahtev(table, 'POST', { id, album, grupa, datum: dan, opis }, true); } catch (x) {
      const ima = await zahtev(table + '?select=id&id=eq.' + id).then(r => r.json()).catch(() => null);
      if (!ima?.length) { if (ima) await skloni(id).catch(() => {}); throw x; }
    }
    izabrane.shift(); gotovo++;
  } } catch (x) { if (gotovo) await osvezi(gid); throw Error(`Objavljeno ${gotovo} od ${ukupno}. ${x.message} Ponovi za preostale fotografije.`); }
  by('vrsta').value = vrsta = by('trazi').value = upit = ''; await osvezi(gid); scrollTo({ top: 0 });
}); };

(async () => {
  try { const r = await fetch('foto/albumi.json?v=3'); if (!r.ok) throw Error(); izvor = await r.json(); await osvezi(); }
  catch { by('stanje').textContent = 'Galerija trenutno nije dostupna. Osveži stranicu da probaš ponovo.'; }
})();
})();
