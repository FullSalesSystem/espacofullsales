/* fss-ddi.js v1 (28/12/2026): seletor de pais no campo de WhatsApp dos funis FSS.
   Fonte unica: OFICINA-PAGINAS/trabalhos/2026-12-28_all_ddi-internacional/fss-ddi.js. Cada pagina leva uma copia.

   NAO valida, NAO envia e NAO muda o formato gravado. So escreve "+CC numero" no campo que ja existe;
   a regra fssPhone de cada pagina (e do servidor) ja aceita isso. Brasil continua "(11) 99999-9999".
   - Campo sem seletor: desenha a bandeira dentro do campo (nao move o input, serve para React).
   - Campo com <select> proprio (FAP-01, Imersao): completa a lista de paises e entende o "+" do autopreencher.
   - "+81 99999-1234" digitado a mao e DDD do Brasil com "+" na frente: volta para Brasil. Se a pessoa
     ESCOLHEU o pais na lista, a escolha vale. */
(function () {
  'use strict';
  if (window.__fssDdi) return;
  window.__fssDdi = 1;

  var FREQ = 'BR55 PT351 US1 ES34 GB44 IE353 IT39 FR33 DE49 CH41 JP81 AR54 PY595 UY598 CL56 CO57 PE51 MX52 AO244 MZ258';
  var RESTO = 'AF93 ZA27 AL355 AD376 SA966 DZ213 AM374 AW297 AU61 AT43 AZ994 BH973 BD880 BY375 BE32 BZ501 BJ229 BT975 BO591 BA387 BW267 BN673 BG359 BF226 BI257 CV238 CM237 KH855 QA974 CN86 CY357 SG65 KM269 CG242 KR82 CI225 CR506 HR385 CU53 CW599 DK45 DJ253 EG20 SV503 AE971 EC593 ER291 SK421 SI386 EE372 SZ268 ET251 FJ679 PH63 FI358 GA241 GM220 GH233 GE995 GI350 GR30 GP590 GT502 GY592 GF594 GN224 GQ240 GW245 HT509 NL31 HN504 HK852 HU36 YE967 IN91 ID62 IQ964 IR98 IS354 IL972 JO962 KW965 LA856 LS266 LV371 LB961 LR231 LY218 LI423 LT370 LU352 MO853 MK389 MG261 MY60 MW265 MV960 ML223 MT356 MA212 MQ596 MU230 MR222 MM95 MD373 MC377 MN976 ME382 NA264 NP977 NI505 NE227 NG234 NO47 NC687 NZ64 OM968 PA507 PG675 PK92 PS970 PF689 PL48 KE254 KG996 CF236 CD243 CZ420 RE262 RO40 RW250 RU7 WS685 SM378 ST239 SN221 SL232 RS381 SC248 SY963 SO252 LK94 SD249 SS211 SE46 SR597 TH66 TW886 TJ992 TZ255 TL670 TG228 TO676 TN216 TM993 TR90 UA380 UG256 UZ998 VU678 VE58 VN84 ZM260 ZW263';
  var DDD = ' 11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99 ';

  var nomes = null;
  try { nomes = new Intl.DisplayNames(['pt-BR'], { type: 'region' }); } catch (e) { /* navegador antigo: mostra a sigla */ }
  var POR_DDI = {};
  function pais(s) {
    var iso = s.slice(0, 2), p = { iso: iso, cc: s.slice(2), nome: iso };
    try { if (nomes) p.nome = nomes.of(iso) || iso; } catch (e) {}
    if (p.cc === '1') p.nome = 'Estados Unidos e Canadá';
    if (p.cc === '7') p.nome = 'Rússia e Cazaquistão';
    p.flag = String.fromCodePoint(0x1F1E6 + iso.charCodeAt(0) - 65, 0x1F1E6 + iso.charCodeAt(1) - 65);
    POR_DDI[p.cc] = p;
    return p;
  }
  var freq = FREQ.split(' ').map(pais);
  var resto = RESTO.split(' ').map(pais).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });

  function dig(v) { return String(v || '').replace(/\D/g, ''); }
  function comMais(v) { return /^\s*\+/.test(v); }
  function achaDdi(d) { return POR_DDI[d.slice(0, 1)] ? d.slice(0, 1) : POR_DDI[d.slice(0, 2)] ? d.slice(0, 2) : POR_DDI[d.slice(0, 3)] ? d.slice(0, 3) : ''; }
  function ehBrComMais(d) { return d.length === 11 && DDD.indexOf(' ' + d.slice(0, 2) + ' ') >= 0 && d.charAt(2) === '9'; }

  /* setter nativo: o React so percebe a troca por ele */
  var setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  function poe(inp, v) { setter.call(inp, v); }
  function avisa(el, tipo) { el.dispatchEvent(new Event(tipo, { bubbles: true })); }

  function opcoes(sel, atual) {
    function op(p) {
      var o = document.createElement('option');
      o.value = p.cc; o.textContent = p.flag + ' +' + p.cc + ' ' + p.nome; o.setAttribute('data-flag', p.flag);
      return o;
    }
    sel.textContent = '';
    freq.forEach(function (p) { sel.appendChild(op(p)); });
    var g = document.createElement('optgroup');
    g.label = 'Outros países';
    resto.forEach(function (p) { g.appendChild(op(p)); });
    sel.appendChild(g);
    sel.value = POR_DDI[atual] ? atual : '55';
  }

  function css() {
    var s = document.createElement('style');
    s.textContent =
      'fss-ddi{position:absolute;z-index:2;display:flex;align-items:center;justify-content:center;margin:0;box-sizing:border-box;font:600 15px/1 inherit;font-family:inherit;color:inherit;cursor:pointer;border-right:1px solid rgba(128,128,128,.35)}' +
      'fss-ddi.no-prefixo{position:relative;border:0;font-size:inherit}' +
      'fss-ddi b{font-size:15px;font-weight:600;letter-spacing:0;white-space:nowrap;pointer-events:none;display:flex;align-items:center;gap:5px}' +
      'fss-ddi b::after{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg) translateY(-2px);opacity:.65;margin-left:2px}' +
      'fss-ddi select{position:absolute!important;inset:0;width:100%!important;height:100%!important;min-height:0!important;margin:0!important;padding:0!important;opacity:0;cursor:pointer;font-size:16px;border:0;-webkit-appearance:none;appearance:none}' +
      'fss-ddi select option,fss-ddi select optgroup{color:#111;background:#fff}' +
      'fss-ddi:focus-within{outline:2px solid currentColor;outline-offset:-3px;border-radius:8px}' +
      '.whatsapp-prefix.tem-ddi::after{display:none!important}.whatsapp-input.is-intl .whatsapp-prefix.tem-ddi{display:flex!important}' +
      'select.fss-ddi-lista{width:98px!important;max-width:98px!important;text-overflow:clip}select.fss-ddi-lista option,select.fss-ddi-lista optgroup{color:#111;background:#fff}';
    document.head.appendChild(s);
  }

  /* ---------- campo SEM seletor: bandeira dentro do campo ---------- */
  function desenha(inp) {
    var host = document.createElement('fss-ddi'), face = document.createElement('b'), sel = document.createElement('select');
    sel.setAttribute('aria-label', 'País do seu WhatsApp');
    sel.setAttribute('data-fss-ddi', '');
    opcoes(sel, '55');
    host.appendChild(face); host.appendChild(sel);
    var st = { sel: sel, proprio: false, escolhido: '', pinta: function (cc) {
      var p = POR_DDI[cc];
      if (p) sel.value = cc;
      /* fora do Brasil o +codigo ja aparece no campo: aqui fica so a bandeira */
      face.textContent = !p ? '+' : cc === '55' ? p.flag + ' +55' : p.flag;
    } };
    var prefixo = inp.parentElement.querySelector('.whatsapp-prefix');
    if (prefixo) {
      prefixo.textContent = ''; prefixo.removeAttribute('aria-hidden'); prefixo.classList.add('tem-ddi');
      host.className = 'no-prefixo'; prefixo.appendChild(host);
      prefixo.style.position = 'relative'; host.style.position = 'static';
    } else {
      var pai = inp.parentElement, L = 88;
      if (getComputedStyle(pai).position === 'static') pai.style.position = 'relative';
      inp.style.setProperty('padding-left', (L + 12) + 'px', 'important');
      pai.appendChild(host); /* depois do input: dentro de <label>, o rotulo continua sendo do input */
      var ajusta = function () {
        host.style.left = inp.offsetLeft + 'px'; host.style.top = inp.offsetTop + 'px';
        host.style.width = L + 'px'; host.style.height = inp.offsetHeight + 'px';
        host.style.display = inp.offsetHeight ? 'flex' : 'none';
      };
      ajusta();
      if (window.ResizeObserver) new ResizeObserver(ajusta).observe(inp);
      window.addEventListener('resize', ajusta);
      inp.addEventListener('focus', ajusta); inp.addEventListener('blur', ajusta);
    }
    host.style.color = getComputedStyle(inp).color; /* le igual ao numero, em fundo claro ou escuro */
    st.pinta('55');
    sel.addEventListener('change', function (e) {
      e.stopPropagation(); /* o formulario da pagina nao precisa saber deste select */
      var cc = sel.value, v = inp.value, d = dig(v);
      if (comMais(v)) { var a = achaDdi(d); d = d.slice(a.length); }
      st.escolhido = cc === '55' ? '' : cc;
      poe(inp, cc === '55' ? d : '+' + cc + ' ' + d);
      avisa(inp, 'input');
      st.pinta(cc);
      inp.focus();
      try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (x) {}
    });
    return st;
  }

  /* ---------- campo COM <select> proprio ---------- */
  function completa(inp, sel) {
    opcoes(sel, sel.value);
    sel.classList.add('fss-ddi-lista');
    var st = { sel: sel, proprio: true, escolhido: '', auto: false };
    /* fechado mostra so bandeira e codigo; na lista aparecem os nomes */
    var curto = null, longo = '';
    function encurta() {
      if (curto) curto.textContent = longo;
      curto = sel.options[sel.selectedIndex]; if (!curto) return;
      longo = curto.textContent; curto.textContent = curto.getAttribute('data-flag') + ' +' + curto.value;
    }
    encurta();
    sel.addEventListener('change', encurta);
    sel.addEventListener('change', function () { if (!st.auto) st.escolhido = sel.value === '55' ? '' : sel.value; });
    st.troca = function (cc) {
      if (sel.value === cc) return;
      st.auto = true; sel.value = cc; avisa(sel, 'change'); st.auto = false; st.escolhido = '';
    };
    return st;
  }

  var estados = new WeakMap();
  function prepara(inp) {
    if (estados.has(inp) || !inp.parentElement || inp.closest('.iti')) return;
    var sel = inp.parentElement.querySelector('select');
    var st = sel && !sel.hasAttribute('data-fss-ddi') ? completa(inp, sel) : desenha(inp);
    estados.set(inp, st);
    if (!st.proprio && inp.value) avisa(inp, 'input');
  }
  function varre() { document.querySelectorAll('input[type="tel"]').forEach(prepara); }

  /* Fase de captura: arruma o valor ANTES da mascara da pagina. */
  document.addEventListener('input', function (e) {
    var inp = e.target, st = estados.get(inp);
    if (!st) return;
    var v = inp.value, d = dig(v);
    /* 351 912 345 678 sem o "+": sao 12 digitos, nao existe numero assim no Brasil */
    if (!comMais(v) && /^3519\d{8}$/.test(d) && (!st.proprio || st.sel.value === '55')) { v = '+' + d; poe(inp, v); }
    if (comMais(v)) {
      var cc = achaDdi(d);
      if (st.proprio) {
        if (!cc || d.length === cc.length) { if (d.length < 4) e.stopImmediatePropagation(); return; } /* ainda digitando o codigo */
        st.troca(cc); poe(inp, d.slice(cc.length));
      } else if (cc === '55' && d.length > 2) { poe(inp, d.slice(2)); cc = '55'; st.pinta(cc); }
      else {
        if (cc !== st.escolhido) st.escolhido = '';
        st.pinta(cc || (d ? '?' : '55'));
      }
    } else if (!st.proprio) { st.escolhido = ''; st.pinta('55'); }
  }, true);

  /* Ao sair do campo ou enviar: "+DDD 9xxxx-xxxx" digitado a mao e numero do Brasil. */
  function confere(inp) {
    var st = estados.get(inp);
    if (!st || st.escolhido) return;
    var d = dig(inp.value);
    if (st.proprio) {
      if (st.sel.value === '55' || !ehBrComMais(st.sel.value + d)) return;
      d = st.sel.value + d; st.troca('55');
    } else if (!comMais(inp.value) || !ehBrComMais(d)) return;
    poe(inp, d); avisa(inp, 'input');
  }
  function confereTodos() { document.querySelectorAll('input[type="tel"]').forEach(confere); }
  document.addEventListener('focusout', function (e) { if (e.target && e.target.type === 'tel') confere(e.target); }, true);
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button,[type="submit"]')) confereTodos(); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter') confereTodos(); }, true);

  function inicia() {
    css(); varre();
    var marcado = false;
    new MutationObserver(function () {
      if (marcado) return;
      marcado = true;
      setTimeout(function () { marcado = false; varre(); }, 60);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicia); else inicia();
})();
