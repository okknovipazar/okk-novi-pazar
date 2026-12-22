/* OKK Novi Pazar: novi izgled. Čita data/*.json koje pune Pages CMS i GitHub automatika. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = document.documentElement.dataset.koren || '';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const klub = ime => /novi\s+pazar/i.test(String(ime || ''));
  const MES = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar'];
  const DANI = ['Nedelja', 'Ponedeljak', 'Utorak', 'Sreda', 'Četvrtak', 'Petak', 'Subota'];
  const delovi = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d.split('-').map(Number) : null;
  const dugDatum = d => { const p = delovi(d); return p ? `${p[2]}. ${MES[p[1] - 1]}` : ''; };
  const kratak = d => { const p = delovi(d); return p ? `${p[2]}. ${p[1]}.` : ''; };
  const dan = d => { const p = delovi(d); return p ? DANI[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()] : ''; };
  const imaVreme = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '') && t !== '00:00';
  const danas = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Belgrade' }).format(new Date());
  const putanja = p => { p = String(p || '').trim(); return /^https:\/\//i.test(p) ? p : /^\/?(assets|media)\//.test(p) ? root + p.replace(/^\//, '') : ''; };
  const redosled = (a, b) => (a.datum + a.vreme).localeCompare(b.datum + b.vreme);
  const json = async ime => {
    const r = await fetch(`${root}data/${ime}.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${ime}: ${r.status}`);
    return r.json();
  };

  // Početak utakmice po vremenu u Srbiji, i zimi i leti.
  function pocetak(g) {
    if (!delovi(g.datum) || !imaVreme(g.vreme)) return NaN;
    for (const zona of ['+01:00', '+02:00']) {
      const t = Date.parse(`${g.datum}T${g.vreme}:00${zona}`);
      const uSrbiji = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Belgrade', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t));
      if (uSrbiji === g.vreme) return t;
    }
    return NaN;
  }

  /* ---------- podnožje i podešavanja, sve strane ---------- */
  function podesavanja(s) {
    document.querySelectorAll('[data-s]').forEach(e => { if (s[e.dataset.s]) e.textContent = s[e.dataset.s]; });
    document.querySelectorAll('[data-u]').forEach(e => { if (/^https:\/\//.test(s[e.dataset.u] || '')) e.href = s[e.dataset.u]; });
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email || '')) document.querySelectorAll('[data-mail]').forEach(e => {
      e.href = 'mailto:' + s.email + (e.search || '');
      if ('t' in e.dataset) e.textContent = s.email;
    });
    const tel = String(s.phone || '').replace(/[^\d+]/g, '').replace(/^0/, '+381');
    if (tel) document.querySelectorAll('[data-tel]').forEach(e => { e.href = 'tel:' + tel; e.textContent = s.phone; });
    if ($('oklubu')) $('oklubu').textContent = s.about_text || '';
    const pozadina = putanja(s.hero_background), vrh = document.querySelector('.mast');
    if (pozadina && vrh) vrh.style.setProperty('--dvorana', `url("${encodeURI(new URL(pozadina, document.baseURI).href)}")`);
  }
  if ($('god')) $('god').textContent = new Date().getFullYear();

  /* ---------- deljenje vesti ---------- */
  $('podeli')?.addEventListener('click', async e => {
    const dugme = e.currentTarget, url = document.querySelector('link[rel=canonical]')?.href || location.href;
    if (navigator.share) { try { await navigator.share({ title: document.title, url }); } catch { /* odustao */ } return; }
    try { await navigator.clipboard.writeText(url); dugme.textContent = 'Link je kopiran'; } catch { window.prompt('Kopiraj link:', url); }
  });

  const timSpreman = json('settings').then(s => { podesavanja(s); if ($('pl')) return tim(s); }).catch(() => { if ($('pl')) return tim({}); });
  if (!$('gm')) return;

  /* ---------- početna: utakmice ---------- */
  let sat, uzivo = false, naredna = null;
  const rezultatIma = g => g.status === 'zavrsena' && Number.isFinite(g.poeni_domacin) && Number.isFinite(g.poeni_gost);

  function dugmePrenos() {
    const d = $('prenos');
    if (d) { d.classList.toggle('live', uzivo); d.textContent = uzivo ? 'Gledaj uživo' : 'Gledaj prenos'; }
  }
  // Grb kluba iz data/grbovi.json; bez grba se prikazuju prva dva slova.
  const grbovi = json('grbovi').catch(() => ({}));
  const grb = (sve, ime) => {
    const k = Object.keys(sve).find(n => klub(ime) ? klub(n) : n.toLowerCase() === String(ime || '').trim().toLowerCase());
    return `<span class="grb">${k ? `<img src="${esc(putanja(sve[k]))}" alt="Grb ${esc(ime)}">` : esc(String(ime || '').slice(0, 2).toUpperCase())}</span>`;
  };
  function prikaziNarednu(g, dvorana, sve) {
    clearInterval(sat);
    $('nx').hidden = !g;
    if (!g) return;
    const kuci = klub(g.domacin), mesto = dvorana || (kuci ? 'kod kuće' : 'gostovanje');
    $('nx').innerHTML = `<div class="par">${grb(sve, g.domacin)}<div><small>Naredna utakmica, ${esc(g.kolo)}. kolo</small><p class="m">${esc(g.domacin)} – ${esc(g.gost)}</p><small>${dan(g.datum)}, ${dugDatum(g.datum)}${imaVreme(g.vreme) ? ' u ' + g.vreme : ', termin uskoro'}, ${esc(mesto)}</small></div>${grb(sve, g.gost)}</div><div class="cd" id="cd"></div><a class="bt" id="prenos" href="uzivo.html">Gledaj prenos</a>`;
    dugmePrenos();
    const t = pocetak(g);
    const kucaj = () => {
      const m = Math.floor((t - Date.now()) / 60000);
      if (!Number.isFinite(m)) $('cd').textContent = '';
      else if (m < 0) $('cd').textContent = 'Utakmica je počela';
      else $('cd').innerHTML = [[Math.floor(m / 1440), 'dana'], [Math.floor(m / 60) % 24, 'sati'], [m % 60, 'minuta']].map(x => `<div><b>${x[0]}</b><small>${x[1]}</small></div>`).join('');
    };
    kucaj(); sat = setInterval(kucaj, 15000);
  }
  function kartica(g) {
    const ima = rezultatIma(g);
    const red = (ime, p, protiv) => `<div class="${!ima || p > protiv ? 'v' : 'l'}"><span>${esc(ime)}</span><span>${ima ? p : ''}</span></div>`;
    const pobeda = ima && (klub(g.domacin) === (g.poeni_domacin > g.poeni_gost));
    return `<div class="gm${ima ? '' : ' up'}"><small>${esc(g.kolo)}. kolo, ${kratak(g.datum)}${ima ? `<em class="${pobeda ? '' : 'x'}">${pobeda ? 'Pobeda' : 'Poraz'}</em>` : `<b>${imaVreme(g.vreme) ? g.vreme : 'uskoro'}</b>`}</small>${red(g.domacin, g.poeni_domacin, g.poeni_gost)}${red(g.gost, g.poeni_gost, g.poeni_domacin)}</div>`;
  }
  let potpis = '';
  async function utakmice() {
    try {
      const [rez, rucne, video] = await Promise.all([json('rkscs_rezultati'), json('matches').catch(() => []), json('last-video').catch(() => ({}))]);
      const starost = Date.now() - Date.parse(video.live_verified_at || '');
      uzivo = video.is_live === true && starost >= -60000 && starost < 45 * 60000;
      dugmePrenos();
      const p = JSON.stringify([rez.utakmice, rucne, danas()]);
      if (p === potpis) return;
      const nase = rez.utakmice.filter(g => klub(g.domacin) || klub(g.gost)).sort(redosled);
      const gotove = nase.filter(rezultatIma), sledece = nase.filter(g => g.status !== 'zavrsena' && g.datum >= danas());
      naredna = sledece[0] || null;
      prikaziNarednu(naredna, naredna && rucne.find(m => m.date === naredna.datum)?.venue, await grbovi);
      $('gm').innerHTML = [...sledece.slice(0, 2), ...gotove.slice().reverse()].map(kartica).join('');
      brojke(gotove);
      potpis = p;
    } catch (e) {
      console.warn('Utakmice nisu učitane', e);
      if (!potpis) $('gm').innerHTML = '<div class="gm"><small>Raspored trenutno nije dostupan.</small></div>';
    }
  }
  function brojke(gotove) {
    if (!gotove.length) { $('fx').innerHTML = ''; return; }
    const z = { k: [0, 0], g: [0, 0], dali: 0, primili: 0 };
    gotove.forEach(g => {
      const kuci = klub(g.domacin), mi = kuci ? g.poeni_domacin : g.poeni_gost, oni = kuci ? g.poeni_gost : g.poeni_domacin;
      z[kuci ? 'k' : 'g'][mi > oni ? 0 : 1]++; z.dali += mi; z.primili += oni;
    });
    const pr = x => (x / gotove.length).toFixed(1).replace('.', ',');
    $('fx').innerHTML = `<div class="a"><b>${z.k[0] + z.g[0]}–${z.k[1] + z.g[1]}</b><small>pobede i porazi ove sezone</small></div>` +
      [[z.k.join('–'), 'kod kuće'], [z.g.join('–'), 'u gostima'], [pr(z.dali), 'poena po utakmici'], [pr(z.primili), 'primljenih po utakmici']].map(x => `<div><b>${x[0]}</b><small>${x[1]}</small></div>`).join('');
  }
  async function tabela() {
    try {
      const t = (await json('rkscs')).tabela;
      $('tb').innerHTML = t.map(x => `<tr${klub(x.tim) ? ' class="us"' : ''}><td>${esc(x.pozicija)}</td><td>${esc(x.tim)}</td><td>${esc(x.odigrano)}</td><td class="k">${esc(x.pobede)}</td><td class="k">${esc(x.porazi)}</td><td class="k">${x.razlika > 0 ? '+' : ''}${esc(String(x.razlika).replace('-', '−'))}</td><td>${esc(x.bodovi)}</td></tr>`).join('');
    } catch { if (!$('tb').children.length) $('tb').innerHTML = '<tr><td colspan="7">Tabela trenutno nije dostupna.</td></tr>'; }
  }

  /* ---------- početna: vesti ---------- */
  // Isti postupak kao slug() u scripts/build_news.py, zbog adrese stranice vesti.
  const slug = v => `${v.date || ''}-${v.title || 'Vest'}`.toLowerCase().replace(/đ/g, 'dj').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
  // Umanjene slike pravi scripts/slike.py pri objavi; ako ih nema, koristi se original.
  const umanjena = p => /^\/?media\/[^/]+\.(png|jpe?g|webp)$/i.test(p || '') ? 'slike/' + p.split('/').pop().replace(/\.[^.]+$/, '') : '';
  function rezerva(e) {
    const i = e.target;
    if (i.tagName === 'IMG' && i.dataset.r) { const r = i.dataset.r; delete i.dataset.r; if (i.dataset.k) i.closest('.pc').classList.add('puna'); i.src = r; }
  }
  document.addEventListener('error', rezerva, true);
  async function vesti() {
    try {
      const v = (await json('news')).filter(x => x.published !== false).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      $('nw').innerHTML = v.map((x, i) => {
        const orig = putanja(x.image), m = umanjena(x.image);
        const slika = !orig ? '<span class="pic no"><img src="assets/logo.png" alt=""></span>'
          : `<span class="pic"${m ? ` style="background-image:url('${esc(encodeURI(m))}-mutna.webp')"` : ''}><img src="${esc(m ? m + '.webp' : orig)}" data-r="${esc(m ? orig : '')}" alt="" loading="${i < 3 ? 'eager' : 'lazy'}"></span>`;
        return `<a${i ? '' : ' class="ld"'} href="vesti/${slug(x)}/">${slika}<div><small>${esc([x.category, dugDatum(x.date)].filter(Boolean).join(', '))}</small><h3>${esc(x.card_title || x.title)}</h3>${i || !x.summary ? '' : `<p>${esc(x.summary)}</p>`}</div></a>`;
      }).join('') || '<p class="poruka">Trenutno nema objavljenih vesti.</p>';
      $('mo').parentElement.hidden = v.length < 10;
    } catch { $('nw').innerHTML = '<p class="poruka">Vesti se trenutno ne mogu učitati.</p>'; $('mo').parentElement.hidden = true; }
  }
  $('mo').addEventListener('click', () => { const o = $('nw').classList.toggle('all'); $('mo').textContent = o ? 'Prikaži manje' : 'Prikaži sve vesti'; $('mo').setAttribute('aria-expanded', o); });

  /* ---------- početna: snimci ---------- */
  async function snimci() {
    try {
      const v = (await json('rks-snimci')).videos.filter(x => /^[\w-]{11}$/.test(x.id || '')).sort((a, b) => (Date.parse(b.published_at || b.date) || 0) - (Date.parse(a.published_at || a.date) || 0)).slice(0, 3);
      $('vg').innerHTML = v.map(x => `<a href="https://www.youtube.com/watch?v=${x.id}" target="_blank" rel="noopener"><div class="t"><img src="https://i.ytimg.com/vi/${x.id}/hqdefault.jpg" data-r="assets/dvorana.webp" alt="" loading="lazy"></div><h3>${esc(x.title)}</h3><small>${dugDatum(x.date)}${x.duration_seconds ? ', ' + Math.round(x.duration_seconds / 60) + ' min' : ''}</small></a>`).join('');
      if (!v.length) $('video').hidden = true;
    } catch { $('video').hidden = true; }
  }

  /* ---------- početna: tim ---------- */
  async function tim(s) {
    let p = [];
    try { p = await json('players'); } catch { /* prikazuje se bar trener */ }
    const br = x => Number.parseInt(x.number, 10);
    p = p.slice().sort((a, b) => (br(a) || 0) - (br(b) || 0));
    if (s.coach_name) p.push({ name: s.coach_name, position: String(s.coach_title || 'Trener').replace(/\.?\s*br\. licence.*$/i, ''), image: s.coach_photo, image_full: s.coach_photo_full, trener: true });
    $('pl').innerHTML = p.map((x, i) => {
      const orig = putanja(x.image), izrez = !x.trener && /^\/?assets\/players\/[^/]+-card\.webp$/.test(x.image || '') ? orig.replace('players/', 'players/izrez/').replace('-card.webp', '.webp') : '';
      return `<button type="button" class="pc${orig ? '' : ' no'}${x.trener ? ' co' : ''}${orig && !izrez ? ' puna' : ''}" data-i="${i}"><b>${esc(x.number)}</b><img src="${esc(izrez || orig || 'assets/logo.png')}" data-r="${esc(izrez ? orig : '')}" data-k="1" alt="" loading="lazy"><span><strong>${esc(x.name)}</strong><small>${esc(x.position)}</small></span></button>`;
    }).join('') || '<p>Podaci o igračima se trenutno ne mogu učitati.</p>';
    $('pl').onclick = e => {
      const b = e.target.closest('.pc'); if (!b) return;
      const x = p[b.dataset.i], sl = putanja(x.image_full || x.image);
      $('dg').innerHTML = `${sl ? `<img src="${esc(sl)}" alt="${esc(x.name)}">` : ''}<div><span><h3>${esc([x.number, x.name].filter(Boolean).join(' '))}</h3><small>${esc(x.position)}</small></span><button type="button" class="bt">Zatvori</button></div>`;
      $('dg').showModal();
    };
  }
  $('dg').addEventListener('click', e => { if (e.target === $('dg') || e.target.closest('button')) $('dg').close(); });

  document.querySelectorAll('.ar').forEach(a => {
    const s = $(a.dataset.for), mirno = matchMedia('(prefers-reduced-motion:reduce)').matches;
    [...a.children].forEach((d, i) => d.addEventListener('click', () => s.scrollBy({ left: (i ? 1 : -1) * s.clientWidth * .8, behavior: mirno ? 'auto' : 'smooth' })));
  });

  const sveze = () => Promise.all([utakmice(), tabela()]);
  // Link sa druge strane (npr. ./#tim): kad se sadržaj učita, vrati se na pravi deo.
  let pomerio = false;
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(d => addEventListener(d, () => { pomerio = true; }, { once: true, passive: true }));
  Promise.allSettled([sveze(), vesti(), snimci(), timSpreman]).then(() => {
    const deo = location.hash.length > 1 && $(location.hash.slice(1));
    if (deo && !pomerio) requestAnimationFrame(() => deo.scrollIntoView({ behavior: 'instant', block: 'start' }));
  });
  setInterval(() => { if (!document.hidden) sveze(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sveze(); });
})();
