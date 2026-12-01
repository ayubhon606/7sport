/* ========= SOZLAMALAR: kontaktlarni shu yerda o'zgartiring ========= */
const CFG = {
  telegram: 'sport7_kokand',
  instagram: '7sport_kokand',
  phones: ['+998 90 123 45 67', '+998 91 234 56 78'],
  address: "Qo'qon shahri, Farg'ona viloyati",
  hours: 'Har kuni 09:00 – 20:00',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=7+Sport+Qo%27qon'
};

/* RASMLAR: har bir kartada index.html ichida <img class="photo" src="..."> bor.
   Rasm nomini shu src ichiga yozing va rasmni index.html bilan bir papkaga qo'ying.
   Rasm topilmasa, o'rnida "Rasm qo'ying" yozuvi chiqadi. */
function imgFail(im){
  const ph = document.createElement('div'); ph.className = 'ph';
  ph.innerHTML = `<span>Rasm qo'ying</span><code>${im.getAttribute('src')}</code>`;
  im.replaceWith(ph);
}
document.addEventListener('error', e => { const im = e.target; if(im instanceof HTMLImageElement && im.classList.contains('photo')) imgFail(im); }, true);
document.querySelectorAll('img.photo').forEach(im => { if(im.complete && im.naturalWidth===0) imgFail(im); });

const tgUrl = 'https://t.me/' + CFG.telegram;
const digits = s => s.replace(/[^\d+]/g,'');
document.querySelectorAll('[data-tg]').forEach(a => a.href = tgUrl);

/* ---- Toifalar va filtr (kartalardan o'zi hisoblanadi) ---- */
const cards = [...document.querySelectorAll('#grid .card')];
const CATS = [...new Set(cards.map(c => c.dataset.cat))];
const count = c => cards.filter(x => x.dataset.cat===c).length;
document.getElementById('cats').innerHTML = CATS.map(c =>
  `<li><button type="button" data-cat="${c}"><b>${c}</b><span>${count(c)} model</span><i aria-hidden="true">→</i></button></li>`).join('');
const filters = document.getElementById('filters');
let active = 'Hammasi';
function renderFilters(){
  filters.innerHTML = ['Hammasi',...CATS].map(c =>
    `<button class="chip" type="button" data-cat="${c}" aria-pressed="${c===active}">${c}<sup>${c==='Hammasi'?cards.length:count(c)}</sup></button>`).join('');
}
function setFilter(c, scroll){
  active = c; renderFilters();
  cards.forEach(x => x.hidden = !(c==='Hammasi' || x.dataset.cat===c));
  if(scroll) document.getElementById('katalog').scrollIntoView({behavior:'smooth'});
}
filters.addEventListener('click',e=>{const b=e.target.closest('.chip'); if(b) setFilter(b.dataset.cat,false);});
document.getElementById('cats').addEventListener('click',e=>{const b=e.target.closest('[data-cat]'); if(b) setFilter(b.dataset.cat,true);});
renderFilters();

/* ---- Manzil ---- */
document.getElementById('addr').textContent = CFG.address;
document.getElementById('hours').textContent = CFG.hours;
document.getElementById('mapBtn').href = CFG.mapUrl;
document.getElementById('topTg').href = tgUrl;
document.getElementById('quick').innerHTML =
  `<span class="mono">Tezkor aloqa</span>
   <a href="${tgUrl}" target="_blank" rel="noopener">Telegram ↗</a>
   <a href="tel:${digits(CFG.phones[0])}">${CFG.phones[0]}</a>`;

/* ---- Aloqa qatorlari ---- */
const rows = [
  ['Telegram', `<a class="val" href="${tgUrl}" target="_blank" rel="noopener">@${CFG.telegram}</a>`, '@'+CFG.telegram],
  ['Instagram', `<a class="val" href="https://instagram.com/${CFG.instagram}" target="_blank" rel="noopener">@${CFG.instagram}</a>`, '@'+CFG.instagram],
  ['Telefon 1', `<a class="val" href="tel:${digits(CFG.phones[0])}">${CFG.phones[0]}</a>`, CFG.phones[0]],
  ['Telefon 2', `<a class="val" href="tel:${digits(CFG.phones[1])}">${CFG.phones[1]}</a>`, CFG.phones[1]]
];
const lines = document.getElementById('lines');
lines.innerHTML = rows.map(r=>`<li class="line"><span class="mono">${r[0]}</span>${r[1]}<button class="cp" type="button" data-copy="${r[2]}">Nusxalash</button></li>`).join('');
lines.addEventListener('click',e=>{
  const b = e.target.closest('[data-copy]'); if(!b) return;
  const old = b.textContent;
  const done = () => { b.textContent = 'Nusxalandi'; setTimeout(()=>b.textContent=old,1600); };
  const fallback = () => { const v=b.closest('.line').querySelector('.val'); const r=document.createRange(); r.selectNodeContents(v); const s=getSelection(); s.removeAllRanges(); s.addRange(r); };
  try{ navigator.clipboard.writeText(b.dataset.copy).then(done,fallback); }catch(_){ fallback(); }
});

/* ---- Faol bo'lim belgisi ---- */
const links = document.querySelectorAll('[data-nav]');
const setActive = id => links.forEach(a => a.setAttribute('aria-current', a.dataset.nav===id ? 'true' : 'false'));
setActive('bosh');
if ('IntersectionObserver' in window){
  const io = new IntersectionObserver(es => { es.forEach(e => { if(e.isIntersecting) setActive(e.target.id); }); }, {rootMargin:'-35% 0px -55% 0px'});
  ['bosh','katalog','dokon','boglanish'].forEach(id => io.observe(document.getElementById(id)));
}
