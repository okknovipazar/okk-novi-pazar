/* OKK Novi Pazar — oznaka prenosa uživo, samo posle potvrde YouTube API-ja.
   Ne menja originalni DScore program ni tok za snimke. */
(() => {
  'use strict';

  function start() {
    const head = document.querySelector('.panelhead');
    const heading = document.getElementById('video-heading');
    const screen = document.getElementById('video-box');
    const videoTitle = document.getElementById('video-title');
    const videoInfo = document.getElementById('video-info');
    const videoDate = document.getElementById('video-date');
    const youtubeButton = document.getElementById('yt-video');
    if (!head || !heading || !screen || !youtubeButton) return;

    const style = document.createElement('style');
    style.textContent = `
      .okk-live-indicator { display:inline-flex;align-items:center;gap:9px;
        background:#c91c32;color:#fff;border-radius:5px;padding:10px 14px;
        font:800 12px/1.25 Arial,sans-serif;letter-spacing:.08em;
        margin-bottom:12px;box-shadow:0 6px 20px #c91c323b; }
      .okk-live-indicator[hidden] { display:none !important; }
      .okk-live-indicator { background:#fff;color:#b91c2d;border:1px solid #f5b5bd;gap:12px; }
      .okk-live-indicator .okk-live-dot { position:relative;display:inline-block;flex:0 0 28px;width:28px;height:28px;
        background:radial-gradient(circle,#e11d38 0 4px,transparent 4.5px); }
      .okk-live-dot::before,.okk-live-dot::after { content:'';position:absolute;inset:5px;
        border:2px solid transparent;border-left-color:#e11d38;border-right-color:#e11d38;
        border-radius:50%;animation:okk-live-pulse 1.6s ease-out infinite; }
      .okk-live-dot::after { animation-delay:-.8s; }
      @keyframes okk-live-pulse { 0% { transform:scale(.65);opacity:1; } 100% { transform:scale(1.5);opacity:0; } }
      @media(prefers-reduced-motion:reduce) { .okk-live-dot::before,.okk-live-dot::after { animation:none;opacity:1; } .okk-live-dot::after { transform:scale(1.45); } }
    `;
    document.head.appendChild(style);
    const badge = document.createElement('div');
    badge.className = 'okk-live-indicator';
    badge.hidden = true;
    badge.setAttribute('role', 'status');
    const dot = document.createElement('span');
    dot.className = 'okk-live-dot';
    dot.setAttribute('aria-hidden', 'true');
    const badgeText = document.createElement('span');
    badgeText.textContent = 'PRENOS UŽIVO';
    badge.append(dot, badgeText);
    head.prepend(badge);

    let displayedLiveId = '';
    const channelLink = 'https://www.youtube.com/@digitalscoretv/streams';
    function checkedLive(v) {
      if (!v || v.is_live !== true || v.embeddable !== true) return false;
      const verified = Date.parse(v.live_verified_at || '');
      const age = Date.now() - verified;
      // I nestali i zastareli streamovi moraju automatski da izgube oznaku.
      return Number.isFinite(verified) && age >= -60000 && age < 45 * 60 * 1000;
    }

    function videoId(url) {
      try {
        const u = new URL(url);
        if (!['www.youtube.com', 'youtube.com', 'm.youtube.com'].includes(u.hostname)) return '';
        const id = u.pathname === '/watch' ? u.searchParams.get('v') : '';
        return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : '';
      } catch { return ''; }
    }

    function installLivePlayer(v, id) {
      if (displayedLiveId === id) return;
      displayedLiveId = id;
      if (videoTitle) videoTitle.textContent = v.title || 'OKK Novi Pazar — prenos uživo';
      if (videoInfo) videoInfo.textContent = 'YouTube je potvrdio aktivan prenos. Pokreni ga ovde ili na YouTube-u.';
      if (videoDate) videoDate.textContent = 'Aktivan video-prenos · DIGITAL Score TV';
      const play = document.createElement('button');
      play.className = 'play';
      play.type = 'button';
      play.textContent = '▶ GLEDAJ PRENOS UŽIVO';
      play.addEventListener('click', () => {
        const frame = document.createElement('iframe');
        frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
        frame.title = v.title || 'Prenos uživo OKK Novi Pazar';
        frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        frame.allowFullscreen = true;
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        screen.replaceChildren(frame);
      });
      screen.replaceChildren(play);
    }

    async function refresh() {
      try {
        const response = await fetch(`data/last-video.json?live=${Date.now()}`, { cache:'no-store' });
        if (!response.ok) throw new Error('Nisu dostupni podaci o videu');
        const v = await response.json();
        const id = videoId(v.youtube_url);
        const live = Boolean(id && checkedLive(v));
        const scheduledTime = Date.parse(v.scheduled_start || '');
        const scheduled = Boolean(!live && id && v.scheduled_video_id === id &&
          Number.isFinite(scheduledTime) && Date.now() < scheduledTime + 3 * 60 * 60 * 1000);
        badge.hidden = !live;
        heading.textContent = live ? 'Gledaj prenos uživo'
          : scheduled ? 'Zakazan prenos utakmice' : 'Poslednji objavljeni snimak';
        youtubeButton.href = id ? `https://www.youtube.com/watch?v=${id}` : channelLink;
        youtubeButton.textContent = live ? '▶ GLEDAJ UŽIVO NA YOUTUBE-U ↗'
          : scheduled ? '▶ OTVORI ZAKAZANI PRENOS ↗'
          : (id ? 'Otvori snimak na YouTube-u ↗' : 'Proveri DScore prenose ↗');
        if (scheduled && !displayedLiveId) {
          if (videoDate) videoDate.textContent = 'Zakazano za 07.12.2026. u 19:30 · DIGITAL Score TV';
          if (videoInfo) videoInfo.textContent = 'Prenos je zakazan. Video možeš otvoriti ovde ili na YouTube-u; oznaka UŽIVO pojavljuje se nakon potvrde emitovanja.';
        }
        if (live) installLivePlayer(v, id);
        else if (displayedLiveId) {
          displayedLiveId = '';
          if (videoInfo) videoInfo.textContent = 'Prenos nije više potvrđen kao aktivan. Proveri DScore kanal.';
        }
      } catch (error) {
        badge.hidden = true;
        heading.textContent = 'Poslednji objavljeni snimak';
        console.info('Provera prenosa nije dostupna:', error.message);
      }
    }
    // Ne osvežavamo iframe svakim upitom: to bi prekidalo gledanje.
    window.setTimeout(refresh, 650);
    window.setInterval(refresh, 90000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else start();
})();
