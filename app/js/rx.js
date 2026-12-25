/* =====================================================================
   MÓDULO DE ANÁLISE DE RADIOGRAFIAS — camada visual + segunda leitura
   Marcação na imagem, desenho, legenda numerada e relatório.
   Quem aponta o achado é o dentista; o módulo organiza, desenha e escreve.
   ===================================================================== */
(function () {
  if (typeof views === 'undefined' || typeof db === 'undefined') return;

  /* ------------------------------------------------------------------
     1) BASE DE LEITURA
     ------------------------------------------------------------------ */
  const CATS = [
    ['carie', 'Cárie', '#e11d48'],
    ['periapical', 'Lesão periapical', '#dc2626'],
    ['osso', 'Perda óssea', '#ea580c'],
    ['canal', 'Canal tratado', '#7c3aed'],
    ['restauracao', 'Restauração / coroa', '#2563eb'],
    ['implante', 'Implante', '#0891b2'],
    ['ausente', 'Ausente / incluso', '#64748b'],
    ['fratura', 'Fratura / reabsorção', '#be123c'],
    ['calculo', 'Cálculo', '#a16207'],
    ['outro', 'Outro achado', '#334155']
  ];
  const cat = k => CATS.find(c => c[0] == k) || CATS[CATS.length - 1];
  const CER = ['Baixa', 'Moderada', 'Alta'];

  const ROTEIROS = {
    'Panorâmica': [
      ['Qualidade e posicionamento', ['Enquadramento: arcadas e côndilos aparecem inteiros?', 'Sobreposição das coroas e dos contatos', 'Distorção ou ampliação assimétrica', 'Artefatos: movimento, avental, prótese, piercing']],
      ['Dentes', ['Presentes, ausentes e inclusos', 'Terceiros molares: posição e relação com o canal mandibular', 'Restaurações, coroas e facetas', 'Tratamentos endodônticos, pinos e núcleos', 'Cárie coronária visível']],
      ['Periodonto', ['Nível da crista óssea interproximal', 'Perda óssea horizontal e vertical', 'Envolvimento de furca', 'Cálculo']],
      ['Região periapical', ['Lesões perirradiculares', 'Espaço periodontal e lâmina dura', 'Reabsorções radiculares']],
      ['Estruturas anatômicas', ['Seios maxilares', 'Canal mandibular e forame mentoniano', 'ATM e côndilos', 'Cavidade nasal e palato', 'Calcificações (carótida, linfonodos, sialólitos)']],
      ['Síntese', ['Achados que mudam o plano de tratamento', 'Necessidade de tomografia (CBCT)', 'Encaminhamentos']]
    ],
    'Periapical': [
      ['Qualidade', ['Dente centralizado e ápices incluídos', 'Paralelismo e distorção', 'Contraste e densidade']],
      ['Coroa', ['Cárie e profundidade', 'Restauração: adaptação, excesso, infiltração', 'Coroa protética e pino']],
      ['Polpa e raiz', ['Tratamento endodôntico: extensão e obturação', 'Reabsorção radicular', 'Fratura radicular', 'Dilaceração']],
      ['Periápice', ['Lesão perirradicular', 'Largura do espaço periodontal', 'Lâmina dura']],
      ['Osso ao redor', ['Perda óssea', 'Furca', 'Cálculo']]
    ],
    'Interproximal': [
      ['Qualidade', ['Contatos abertos e sem sobreposição', 'Cristas alveolares incluídas']],
      ['Cárie', ['Cárie interproximal por face', 'Cárie oclusal (limitada na bitewing)', 'Lesão inicial x cavitada']],
      ['Restaurações', ['Adaptação nas margens', 'Infiltração', 'Excesso proximal']],
      ['Periodonto', ['Crista óssea: nível e morfologia', 'Cálculo']]
    ],
    'Tomografia (CBCT)': [
      ['Qualidade', ['Campo de visão e voxel', 'Artefatos de metal']],
      ['Estruturas', ['Limites anatômicos', 'Canal mandibular e forames', 'Seio maxilar e assoalho nasal', 'ATM']],
      ['Achados', ['Lesões em volume', 'Relação de terceiros molares com o canal', 'Reabsorções']]
    ]
  };

  // Erros clássicos de leitura: entram no painel como lembrete antes de fechar
  const ARMADILHAS = [
    ['Burnout cervical', 'Faixa radiolúcida entre ápice e osso alveolar que imita cárie cervical. Confira a margem gengival e o contorno do esmalte.'],
    ['Imagem fantasma', 'Objeto metálico ou estrutura do lado oposto, desfocada e mais alta. Se não há correspondente real no mesmo lado, é artefato.'],
    ['Forame mentoniano', 'Radiolucidez redonda sobre o ápice de pré-molar. Veja se a lâmina dura segue contínua e se comunica com o canal.'],
    ['Sobreposição da coluna', 'Vértebras sobre incisivos superiores podem parecer lesão. Peça outra angulação antes de concluir.'],
    ['Cárie inicial em panorâmica', 'A panorâmica não serve para cárie proximal. Aponte "necessita interproximal".']
  ];

  const FONTES = [
    ['Revisão de revisões sistemáticas: IA em radiografias panorâmicas', 'Dentomaxillofacial Radiology, 2023', 'https://academic.oup.com/dmfr/article-abstract/52/7/20230284/7497205'],
    ['Numeração dental e detecção de cárie com redes neurais (935 panorâmicas, FORP-USP)', 'PLOS Digital Health, 2025', 'https://journals.plos.org/digitalhealth/article?id=10.1371/journal.pdig.0001074'],
    ['Sinais radiográficos de risco ao nervo alveolar inferior (Rood & Shehab)', 'PubMed 2322523', 'https://pubmed.ncbi.nlm.nih.gov/2322523'],
    ['Acurácia de periapical e panorâmica na periodontite apical', 'La radiologia medica, 2024', 'https://link.springer.com/article/10.1007/s11547-024-01882-z'],
    ['Artefatos radiográficos no diagnóstico de cárie (metanálise)', 'Oral Radiology, 2025', 'https://link.springer.com/article/10.1007/s11282-025-00879-2'],
    ['Detecção radiográfica de cárie: revisão sistemática', 'Journal of Dentistry, 2015', 'https://pubmed.ncbi.nlm.nih.gov/25724114'],
    ['Acurácia do 2D na periodontite', 'J Clin Periodontol, 2025', 'https://onlinelibrary.wiley.com/doi/full/10.1111/jcpe.14137'],
    ['Software com IA é dispositivo médico no Brasil', 'ANVISA — RDC 657/2022', 'https://densya.com.br/blog/ia-diagnostico-radiografico-odontologia']
  ];

  /* ------------------------------------------------------------------
     2) ESTADO
     ------------------------------------------------------------------ */
  db.rx = db.rx || [];
  let R = null;
  let IMG = null;
  let FERR = 'pino';
  let COR = '#e11d48';
  let traco = null;
  let arrasto = null;
  let nuvem = null;

  const $ = s => document.querySelector(s);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  /* ------------------------------------------------------------------
     3) ESTILO
     ------------------------------------------------------------------ */
  const CSS = `
  .rx-topo{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
  .rx-palco{position:relative;background:#0b1210;border-radius:12px;overflow:hidden;
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);touch-action:none}
  .rx-palco canvas{display:block;width:100%;height:auto;cursor:crosshair}
  .rx-ferramentas{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}
  .rx-ferramentas button{min-height:44px}
  .rx-ferramentas button.on{background:var(--ac,#17655c);border-color:var(--ac,#17655c);color:#fff}
  .rx-cores{display:flex;gap:6px;align-items:center;margin:8px 0 12px;flex-wrap:wrap}
  .rx-cores i{width:28px;height:28px;border-radius:50%;display:inline-block;cursor:pointer;
    border:2px solid transparent;box-shadow:0 0 0 1px rgba(0,0,0,.15)}
  .rx-cores i.on{border-color:#111;transform:scale(1.1)}
  .rx-lista{list-style:none;padding:0;margin:0}
  .rx-lista li{display:flex;gap:10px;align-items:flex-start;padding:10px 0;
    border-bottom:1px solid var(--ln,#e2e2e2);cursor:pointer}
  .rx-lista li:hover{background:rgba(0,0,0,.02)}
  .rx-num{flex:0 0 26px;height:26px;border-radius:50%;display:grid;place-items:center;
    color:#fff;font-size:12px;font-weight:600}
  .rx-lista small{display:block;color:#66707a}
  .rx-vazio{padding:18px;text-align:center;color:#66707a;border:1px dashed var(--ln,#e2e2e2);border-radius:12px}
  .rx-chip{display:inline-block;font-size:11px;padding:2px 8px;border-radius:999px;
    background:rgba(0,0,0,.06);margin-left:6px}
  .rx-dica{font-size:12px;color:#66707a;margin:6px 0 12px}
  .rx-doc{font:12pt/1.5 "Times New Roman",serif;color:#000}
  .rx-doc h1{font-size:15pt;margin:0 0 2mm}
  .rx-doc img{max-width:100%;border:1px solid #ccc;margin:2mm 0}
  .rx-doc pre{white-space:pre-wrap;font:inherit;margin:0}
  @media print{ .rx-doc img{page-break-inside:avoid} }
  `;

  function injetarEstilo() {
    if ($('#rx-css')) return;
    const s = document.createElement('style');
    s.id = 'rx-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------------
     4) NUVEM
     ------------------------------------------------------------------ */
  function ligarNuvem() {
    if (nuvem || !window.claude || !window.claude.use) return;
    window.claude.use('db').then(c => {
      if (!c) return;
      nuvem = c;
      c.collection('rx').onSnapshot(snap => {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        const porId = new Map((db.rx || []).map(x => [x.id, x]));
        docs.forEach(d => porId.set(d.id, d));
        db.rx = [...porId.values()].sort((a, b) => String(b.data).localeCompare(String(a.data)));
        if (tab === 'Raio-X') rxRepintar();
      }, () => {});
    }).catch(() => {});
  }

  function campos() {
    if (!R) return;
    const v = s => { const el = $(s); return el ? el.value : null; };
    if (v('#rx-tipo') != null) R.tipo = v('#rx-tipo');
    if (v('#rx-dente') != null) R.ultDente = v('#rx-dente');
    if (v('#rx-qual') != null) R.qualidade = v('#rx-qual');
    if (v('#rx-estr') != null) R.estruturas = v('#rx-estr');
    if (v('#rx-sint') != null) R.sintese = v('#rx-sint');
    if (v('#rx-por') != null) R.por = v('#rx-por');
    if (v('#rx-cro') != null) R.cro = v('#rx-cro');
    if (v('#rx-par') != null) R.parecer = v('#rx-par');
    if (v('#rx-cat') != null) R.ultCat = v('#rx-cat');
    if (v('#rx-cer') != null) R.ultCer = v('#rx-cer');
  }

  function salvarAnalise() {
    if (!R) return;
    campos();
    R._t = Date.now();
    const i = db.rx.findIndex(x => x.id === R.id);
    if (i < 0) db.rx.push({ ...R }); else db.rx[i] = { ...R };
    try { save(); } catch (e) {}
    if (nuvem) {
      const { id, src, ...dados } = R;
      nuvem.doc('rx/' + id).set(dados).catch(() => {
        const st = $('#status');
        if (st) st.innerHTML = '<small class="off">Análise salva só neste aparelho (sem nuvem agora).</small>';
      });
    }
    try { registrar('analise_rx', 'pac/' + R.pid, R.tipo + ' · ' + (R.achados || []).length + ' achados'); } catch (e) {}
  }

  /* ------------------------------------------------------------------
     5) IMAGENS
     ------------------------------------------------------------------ */
  function exames() {
    const out = [];
    (db.arq || []).filter(x => x.cat == 'rx').forEach(x => out.push({
      pid: x.pid, nome: x.n, data: x.data, ref: x._id || x.asset, asset: x.asset, type: x.type
    }));
    Object.entries(imgs || {}).forEach(([pid, lista]) =>
      (lista || []).filter(x => x.cat == 'rx').forEach(x => out.push({
        pid: +pid, nome: x.n, data: x.data, ref: x.key, url: x.url, type: x.blob && x.blob.type
      })));
    return out.sort((a, b) => String(b.data).localeCompare(String(a.data)));
  }
  const fonte = ex => ex.url || (ex.asset ? urlArq(ex.asset) : '');

  /* ------------------------------------------------------------------
     6) LISTAS
     ------------------------------------------------------------------ */
  function listaExames() {
    const todos = exames().filter(e => !e.type || String(e.type).startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(e.nome || ''));
    const meus = sel ? todos.filter(e => e.pid == sel) : todos;
    if (!meus.length) {
      return `<div class="rx-vazio">Nenhuma radiografia guardada${sel ? ' para este paciente' : ''}.<br>
        Abra o prontuário do paciente e envie a imagem em “Radiografias (RX)”.</div>`;
    }
    const porPac = {};
    meus.forEach(e => (porPac[e.pid] = porPac[e.pid] || []).push(e));
    return Object.entries(porPac).map(([pid, lista]) => `
      <h3 style="font-size:15px;margin:14px 0 6px">${esc(nome(+pid) || 'Paciente')}</h3>
      <ul class="rx-lista">${lista.map(e => {
        const n = db.rx.filter(a => a.ref == e.ref).length;
        return `<li data-rx-abrir="${esc(e.ref)}" data-rx-pid="${e.pid}">
          <span class="rx-num" style="background:#17655c">RX</span>
          <span><b>${esc(e.nome)}</b><small>${dt(e.data)}${n ? ` · ${n} análise(s)` : ''}</small></span></li>`;
      }).join('')}</ul>`).join('');
  }

  function telaAnalises() {
    const minhas = sel ? db.rx.filter(a => a.pid == sel) : db.rx;
    if (!minhas.length) return '';
    return `<h3 style="font-size:15px;margin:16px 0 6px">Análises já feitas</h3>
      <ul class="rx-lista">${minhas.slice(0, 20).map(a => `
        <li data-rx-reabrir="${esc(a.id)}">
          <span class="rx-num" style="background:#17655c">${(a.achados || []).length}</span>
          <span><b>${esc(a.img || 'Radiografia')}</b>
          <small>${dt(a.data)} · ${esc(a.tipo || '')} · ${esc(nome(a.pid))}${a.por ? ' · ' + esc(a.por) : ''}${a.parecer ? ' · com segunda leitura' : ''}</small></span>
        </li>`).join('')}</ul>`;
  }

  /* ------------------------------------------------------------------
     7) RELATÓRIO
     ------------------------------------------------------------------ */
  function sugestoes(a) {
    const m = {
      carie: 'Avaliação e restauração', periapical: 'Avaliação endodôntica / retratamento',
      osso: 'Avaliação periodontal e raspagem', canal: 'Reavaliação do tratamento endodôntico',
      restauracao: 'Reavaliação da restauração ou coroa', implante: 'Manutenção do implante',
      ausente: 'Avaliação para reabilitação', fratura: 'Avaliação de fratura / reabsorção',
      calculo: 'Raspagem e orientação de higiene', outro: 'Avaliação clínica do achado'
    };
    const s = new Set();
    (a.achados || []).forEach(c => s.add(`${m[c.cat] || 'Avaliação'} — dente ${c.dente || '?'}`));
    return [...s];
  }

  function textoRelatorio(a) {
    const p = db.pac.find(x => x.id == a.pid) || {};
    const L = [];
    L.push('RELATÓRIO DE ANÁLISE RADIOGRÁFICA');
    L.push('Documento de apoio à leitura. Não substitui o exame clínico nem constitui laudo.');
    L.push('');
    L.push('Paciente: ' + (p.nome || '—') + (p.nasc ? '  ·  nasc. ' + dt(p.nasc) : ''));
    L.push('Exame: ' + (a.tipo || '—') + '  ·  imagem: ' + (a.img || '—'));
    L.push('Data da análise: ' + dt(a.data));
    L.push('');
    L.push('1. QUALIDADE DA IMAGEM');
    L.push((a.qualidade || 'Não informada.').trim());
    L.push('');
    L.push('2. ACHADOS');
    if (!(a.achados || []).length) L.push('Nenhum achado marcado nesta imagem.');
    (a.achados || []).forEach((c, i) => {
      L.push(`${i + 1}. Dente ${c.dente || '—'} · ${cat(c.cat)[1]}  (certeza ${String(c.cer || 'moderada').toLowerCase()})`);
      if (c.nota) L.push('   ' + c.nota.trim());
    });
    L.push('');
    L.push('3. ESTRUTURAS E OSSO');
    L.push((a.estruturas || 'Não informado.').trim());
    L.push('');
    L.push('4. SÍNTESE E CONDUTA');
    L.push((a.sintese || ((a.achados || []).length
      ? 'Achados acima descritos. Conduta a definir pelo profissional responsável após exame clínico.'
      : 'Sem achados marcados. Reavaliar se houver queixa clínica.')).trim());
    const cond = (a.condutas && a.condutas.length) ? a.condutas : sugestoes(a);
    if (cond.length) {
      L.push('');
      L.push('Procedimentos sugeridos a partir dos achados (revisar antes de orçar):');
      cond.forEach(c => L.push('  - ' + c));
    }
    if (a.parecer && a.parecer.trim()) {
      L.push('');
      L.push('5. SEGUNDA LEITURA — ASSISTENTE (APOIO, NÃO LAUDO)');
      L.push('Leitura independente por assistente de IA especializado, revista pelo profissional abaixo.');
      L.push('');
      a.parecer.trim().split('\n').forEach(l => L.push(l));
    }
    L.push('');
    L.push('Revisão e responsabilidade: ' + (a.por || '—') + (a.cro ? '  ·  CRO ' + a.cro : ''));
    L.push('');
    L.push('A leitura foi feita por profissional habilitado, com apoio de ferramenta de marcação');
    L.push('e de roteiro baseado na literatura. A interpretação final é do cirurgião-dentista.');
    return L.join('\n');
  }

  function imprimirAnalise(a) {
    const box = document.getElementById('print');
    if (!box) return;
    let img = '';
    try { const snap = $('#rxcv'); if (snap) img = snap.toDataURL('image/jpeg', .9); } catch (err) { img = ''; }
    box.innerHTML = `<div class="rx-doc"><h1>Análise radiográfica</h1>
      ${img ? `<img src="${img}" alt="Radiografia com as marcações">` : ''}
      <pre>${esc(textoRelatorio(a))}</pre></div>`;
    box.hidden = false;
    window.print();
    setTimeout(() => { box.hidden = true; }, 800);
  }

  /* ------------------------------------------------------------------
     8) DESENHO
     ------------------------------------------------------------------ */
  function palcoHTML() {
    return `<div class="rx-palco"><canvas id="rxcv"></canvas></div>
      <div class="rx-ferramentas">
        ${[['pino', 'Marcar'], ['circulo', 'Círculo'], ['seta', 'Seta'], ['livre', 'Lápis'], ['borracha', 'Apagar']]
        .map(([k, l]) => `<button type="button" data-rx-ferr="${k}" class="${FERR == k ? 'on' : ''}">${l}</button>`).join('')}
      </div>
      <div class="rx-cores">
        ${['#e11d48', '#ea580c', '#eab308', '#16a34a', '#2563eb', '#7c3aed', '#111827']
        .map(c => `<i data-rx-cor="${c}" class="${COR == c ? 'on' : ''}" style="background:${c}"></i>`).join('')}
        <span class="rx-dica" style="margin:0">Toque na imagem para marcar o achado.</span>
      </div>`;
  }

  function rxMontar() {
    injetarEstilo();
    if (tab !== 'Raio-X' || !R) return;
    const cv = $('#rxcv');
    if (!cv || !R.src) return;
    if (!IMG || IMG.__src !== R.src) {
      IMG = new Image();
      IMG.crossOrigin = 'anonymous';
      IMG.__src = R.src;
      IMG.onload = rxMontar;
      IMG.onerror = () => {
        const p = $('#rx-erro');
        if (p) p.textContent = 'Não foi possível abrir a imagem. Volte e tente de novo.';
        IMG = null;
      };
      IMG.src = R.src;
      return;
    }
    const k = Math.min(1, 1400 / IMG.naturalWidth);
    cv.width = Math.round(IMG.naturalWidth * k);
    cv.height = Math.round(IMG.naturalHeight * k);
    const g = cv.getContext('2d');
    g.drawImage(IMG, 0, 0, cv.width, cv.height);
    const W = cv.width, H = cv.height;
    (R.desenhos || []).forEach(d => {
      g.strokeStyle = d.cor; g.fillStyle = d.cor;
      g.lineWidth = Math.max(2, W / 320); g.lineJoin = 'round'; g.lineCap = 'round';
      const pts = d.pts || [];
      if (!pts.length) return;
      if (d.tipo == 'livre') {
        g.beginPath();
        pts.forEach(([x, y], i) => i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H));
        g.stroke();
      } else if (d.tipo == 'circulo') {
        const [x, y, r] = pts[0];
        g.beginPath(); g.arc(x * W, y * H, r * W, 0, 7); g.stroke();
      } else if (d.tipo == 'seta') {
        const ax = pts[0][0] * W, ay = pts[0][1] * H, bx = pts[1][0] * W, by = pts[1][1] * H;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
        const ang = Math.atan2(by - ay, bx - ax), h = Math.max(9, W / 55);
        g.beginPath(); g.moveTo(bx, by);
        g.lineTo(bx - h * Math.cos(ang - .4), by - h * Math.sin(ang - .4));
        g.lineTo(bx - h * Math.cos(ang + .4), by - h * Math.sin(ang + .4));
        g.closePath(); g.fill();
      }
    });
    (R.achados || []).forEach((c, i) => {
      if (c.x == null || c.y == null) return;
      const x = c.x * W, y = c.y * H, r = Math.max(11, W / 46);
      g.beginPath(); g.arc(x, y, r, 0, 7);
      g.fillStyle = cat(c.cat)[2]; g.fill();
      g.lineWidth = Math.max(2, W / 400); g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = '#fff'; g.font = `600 ${Math.round(r * 1.05)}px system-ui,sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), x, y + 1);
    });
    return cv;
  }

  /* ------------------------------------------------------------------
     9) EVENTOS
     ------------------------------------------------------------------ */
  function coords(cv, e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  }

  document.addEventListener('pointerdown', e => {
    const cv = e.target.closest && e.target.closest('#rxcv');
    if (!cv || !R) return;
    e.preventDefault();
    const [x, y] = coords(cv, e);
    if (FERR == 'pino') {
      R.achados = R.achados || [];
      R.achados.push({
        id: uid(), x, y,
        dente: ($('#rx-dente') || {}).value || '',
        cat: ($('#rx-cat') || {}).value || 'outro',
        cer: ($('#rx-cer') || {}).value || 'Moderada',
        nota: $('#rx-nota') ? $('#rx-nota').value.trim() : ''
      });
      if ($('#rx-nota')) $('#rx-nota').value = '';
      salvarAnalise(); rxRepintar();
      return;
    }
    if (FERR == 'circulo') {
      R.desenhos = R.desenhos || [];
      R.desenhos.push({ tipo: 'circulo', cor: COR, pts: [[x, y, .07]] });
      salvarAnalise(); rxMontar(); return;
    }
    if (FERR == 'seta') { arrasto = { x1: x, y1: y }; return; }
    if (FERR == 'livre') {
      traco = { tipo: 'livre', cor: COR, pts: [[x, y]] };
      R.desenhos = R.desenhos || [];
      R.desenhos.push(traco);
      salvarAnalise(); rxMontar(); return;
    }
    if (FERR == 'borracha') {
      const W = cv.width, H = cv.height, tol = 20 / Math.max(W, H);
      let melhor = -1, dist = 1;
      (R.achados || []).forEach((c, i) => {
        if (c.x == null) return;
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < dist) { dist = d; melhor = i; }
      });
      if (melhor >= 0 && dist < tol) R.achados.splice(melhor, 1);
      else if ((R.desenhos || []).length) R.desenhos.pop();
      else return;
      salvarAnalise(); rxRepintar(); return;
    }
  });

  document.addEventListener('pointermove', e => {
    if (!R || (!traco && !arrasto)) return;
    const cv = e.target.closest && e.target.closest('#rxcv');
    if (!cv) return;
    const [x, y] = coords(cv, e);
    if (traco) {
      const pts = traco.pts, ult = pts[pts.length - 1];
      if (Math.hypot(x - ult[0], y - ult[1]) > .004) { pts.push([x, y]); rxMontar(); }
      return;
    }
    if (arrasto) {
      arrasto.x2 = x; arrasto.y2 = y;
      rxMontar();
      const c2 = $('#rxcv');
      if (c2 && arrasto.x2 != null) {
        const g = c2.getContext('2d'), W = c2.width, H = c2.height;
        g.strokeStyle = COR; g.fillStyle = COR; g.lineWidth = Math.max(2, W / 320);
        g.beginPath(); g.moveTo(arrasto.x1 * W, arrasto.y1 * H); g.lineTo(x * W, y * H); g.stroke();
      }
    }
  });

  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, () => {
    if (traco) { traco = null; salvarAnalise(); rxMontar(); return; }
    if (arrasto) {
      if (arrasto.x2 != null && Math.hypot(arrasto.x2 - arrasto.x1, arrasto.y2 - arrasto.y1) > .01) {
        R.desenhos = R.desenhos || [];
        R.desenhos.push({ tipo: 'seta', cor: COR, pts: [[arrasto.x1, arrasto.y1], [arrasto.x2, arrasto.y2]] });
        salvarAnalise();
      }
      arrasto = null; rxMontar();
    }
  }));

  /* ------------------------------------------------------------------
     10) TELA
     ------------------------------------------------------------------ */
  function telaEditor() {
    const p = db.pac.find(x => x.id == R.pid) || {};
    const achados = R.achados || [];
    return `
    <div class="rx-topo">
      <button type="button" data-rx-voltar="1">← Exames</button>
      <b style="flex:1;min-width:120px">${esc(p.nome || 'Paciente')} · ${esc(R.tipo || '')}</b>
    </div>
    <p class="rx-dica" style="margin:0 0 8px">${esc(R.img || '')} · ${dt(R.data)}</p>
    <div id="rx-erro" class="rx-dica"></div>
    ${palcoHTML()}
    <div class="row">
      <label>Tipo de exame<select id="rx-tipo">${Object.keys(ROTEIROS).map(t => `<option ${t == R.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Dente (FDI)<input id="rx-dente" inputmode="numeric" placeholder="ex.: 36" value="${esc(R.ultDente || '')}"></label>
    </div>
    <div class="row">
      <label>Categoria<select id="rx-cat">${CATS.map(c => `<option value="${c[0]}" ${c[0] == R.ultCat ? 'selected' : ''}>${c[1]}</option>`).join('')}</select></label>
      <label>Certeza<select id="rx-cer">${CER.map(c => `<option ${c == (R.ultCer || 'Moderada') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    </div>
    <label>Observação do achado<textarea id="rx-nota" rows="2" placeholder="Ex.: radiolucidez na face mesial, próxima à polpa"></textarea></label>

    <h3 style="font-size:15px;margin:16px 0 4px">Achados marcados (${achados.length})</h3>
    ${achados.length ? `<ul class="rx-lista">${achados.map((c, i) => `
      <li data-rx-sel="${c.id}">
        <span class="rx-num" style="background:${cat(c.cat)[2]}">${i + 1}</span>
        <span><b>Dente ${esc(c.dente || '—')} · ${esc(cat(c.cat)[1])}</b>
        <span class="rx-chip">${esc(c.cer || '')}</span>
        <small>${esc(c.nota || 'sem observação')}</small></span>
      </li>`).join('')}</ul>`
      : `<div class="rx-vazio">Nenhum achado marcado. Escolha a categoria, escreva a observação e toque na imagem.</div>`}

    <details style="margin:14px 0">
      <summary><b>Roteiro de leitura — ${esc(R.tipo || '')}</b></summary>
      <p class="rx-dica">Percorra os itens antes de fechar o relatório: é o roteiro que evita achado esquecido.</p>
      ${(ROTEIROS[R.tipo] || []).map(([sec, itens]) => `<div style="margin:10px 0">
        <b style="font-size:13px">${esc(sec)}</b>
        <ul style="margin:4px 0 0 18px;padding:0;font-size:13px">${itens.map(i => `<li style="margin:3px 0">${esc(i)}</li>`).join('')}</ul>
      </div>`).join('')}
    </details>

    <details style="margin:14px 0">
      <summary><b>Erros clássicos de leitura</b></summary>
      <ul style="margin:8px 0 0 18px;padding:0;font-size:13px">
        ${ARMADILHAS.map(([t, d]) => `<li style="margin:6px 0"><b>${esc(t)}</b><br>${esc(d)}</li>`).join('')}
      </ul>
    </details>

    <label>Qualidade da imagem<textarea id="rx-qual" rows="2" placeholder="Posicionamento, contraste, áreas cortadas, o que isso limita">${esc(R.qualidade || '')}</textarea></label>
    <label>Estruturas e osso<textarea id="rx-estr" rows="2" placeholder="Seios maxilares, canal mandibular, ATM, calcificações">${esc(R.estruturas || '')}</textarea></label>
    <label>Síntese e conduta<textarea id="rx-sint" rows="3">${esc(R.sintese || '')}</textarea></label>
    <label>Parecer do assistente (opcional — cole aqui a segunda leitura)
      <textarea id="rx-par" rows="6" placeholder="Cole o relatório do assistente Radiologista. Ele entra no PDF como segunda opinião, identificado como apoio à leitura.">${esc(R.parecer || '')}</textarea></label>
    <div class="row">
      <label>Seu nome<input id="rx-por" value="${esc(R.por || (window.me && window.me.nome) || '')}"></label>
      <label>CRO<input id="rx-cro" value="${esc(R.cro || '')}"></label>
    </div>
    <div class="rx-topo" style="margin-top:12px">
      <button class="p" type="button" data-rx-salvar="1">Salvar análise</button>
      <button type="button" data-rx-imprimir="1">Relatório / PDF</button>
      <button type="button" data-rx-limpar="1">Limpar marcações</button>
      <button type="button" class="perigo" data-rx-excluir="1">Excluir análise</button>
    </div>
    <p class="rx-dica" style="margin-top:10px">O relatório é documento de apoio à leitura, revisado por você.
      As marcações são suas: o sistema não detecta achado sozinho e não emite laudo automático.
      Ferramenta sem registro na ANVISA como dispositivo médico.</p>
    <details style="margin-top:10px"><summary>Fontes usadas no roteiro</summary>
      <ul style="font-size:12px;margin:8px 0 0 18px;padding:0">
      ${FONTES.map(f => `<li style="margin:6px 0"><a class="lk" href="${esc(f[2])}" target="_blank" rel="noopener">${esc(f[0])}</a><br><small>${esc(f[1])}</small></li>`).join('')}
      </ul></details>`;
  }

  /* ------------------------------------------------------------------
     11) ABA
     ------------------------------------------------------------------ */
  views['Raio-X'] = () => {
    if (R) return card('Análise de radiografia', telaEditor());
    return card('Análise de RX', `<p class="rx-dica" style="margin-top:0">
        Escolha uma radiografia: você marca o que encontrou, o sistema desenha, numera e escreve o relatório.</p>
        ${listaExames()}${telaAnalises()}`) +
      card('Roteiro de leitura', Object.keys(ROTEIROS).map(t => `<div style="margin:8px 0">
        <b style="font-size:13px">${esc(t)}</b>
        <span class="rx-chip">${ROTEIROS[t].reduce((a, s) => a + s[1].length, 0)} itens</span>
        <div style="font-size:12px;color:#66707a">${ROTEIROS[t].map(s => s[0]).join(' · ')}</div></div>`).join('') +
        '<p class="rx-dica">Roteiro montado a partir da literatura de radiologia odontológica, com as fontes no fim de cada análise.</p>');
  };

  function rxRepintar() {
    if (tab !== 'Raio-X') return;
    try { draw(); } catch (e) {}
  }

  /* ------------------------------------------------------------------
     12) CLIQUES
     ------------------------------------------------------------------ */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-rx-abrir],[data-rx-ferr],[data-rx-cor],[data-rx-voltar],[data-rx-salvar],[data-rx-imprimir],[data-rx-limpar],[data-rx-excluir],[data-rx-reabrir],[data-rx-sel]');
    if (!b) return;

    if (b.dataset.rxAbrir) {
      const ex = exames().find(x => String(x.ref) === String(b.dataset.rxAbrir));
      if (!ex) return;
      R = {
        id: uid(), pid: +b.dataset.rxPid || ex.pid, ref: ex.ref, src: fonte(ex), img: ex.nome,
        tipo: 'Panorâmica', data: hoje, achados: [], desenhos: [],
        por: (window.me && window.me.nome) || '', cro: ''
      };
      if (sel == null) sel = R.pid;
      IMG = null; rxRepintar();
      return;
    }
    if (b.dataset.rxReabrir) {
      const a = db.rx.find(x => x.id === b.dataset.rxReabrir);
      if (!a) return;
      const ex = exames().find(x => String(x.ref) === String(a.ref));
      R = { ...a, src: ex ? fonte(ex) : (a.src || '') };
      IMG = null; rxRepintar();
      return;
    }
    if (b.dataset.rxFerr) { FERR = b.dataset.rxFerr; rxRepintar(); return; }
    if (b.dataset.rxCor) { COR = b.dataset.rxCor; rxRepintar(); return; }
    if (b.dataset.rxVoltar) { R = null; IMG = null; draw(); return; }
    if (b.dataset.rxSel) {
      const i = (R.achados || []).findIndex(c => c.id === b.dataset.rxSel);
      if (i < 0) return;
      const c = R.achados[i];
      const nt = prompt('Achado ' + (i + 1) + ' — dente e observação', (c.dente || '') + (c.nota ? ' — ' + c.nota : ''));
      if (nt == null) return;
      const m = nt.match(/^\s*(\d{2})/);
      if (m) c.dente = m[1];
      c.nota = nt.replace(/^\s*\d{2}\s*[—:-]?\s*/, '').trim();
      salvarAnalise(); rxRepintar();
      return;
    }
    if (b.dataset.rxSalvar) {
      if (!R) return;
      campos();
      R.condutas = sugestoes(R);
      salvarAnalise();
      const st = $('#status');
      if (st) st.innerHTML = '<small class="ok">Análise salva no prontuário.</small>';
      rxRepintar();
      return;
    }
    if (b.dataset.rxImprimir) {
      if (!R) return;
      campos();
      R.condutas = sugestoes(R);
      salvarAnalise();
      imprimirAnalise(R);
      return;
    }
    if (b.dataset.rxLimpar) {
      if (!R || !confirm('Apagar todas as marcações e desenhos desta análise?')) return;
      R.achados = []; R.desenhos = [];
      salvarAnalise(); rxRepintar(); return;
    }
    if (b.dataset.rxExcluir) {
      if (!R || !confirm('Excluir esta análise? O relatório sai do prontuário.')) return;
      const id = R.id;
      db.rx = db.rx.filter(x => x.id !== id);
      try { save(); } catch (e) {}
      if (nuvem) nuvem.doc('rx/' + id).delete().catch(() => {});
      R = null; IMG = null; draw(); return;
    }
  });

  const rxDrawOriginal = draw;
  draw = function () {
    rxDrawOriginal.apply(null, arguments);
    if (tab === 'Raio-X' && R) { try { rxMontar(); } catch (e) {} }
  };

  let tentativas = 0;
  const tentarNuvem = setInterval(() => {
    ligarNuvem();
    if (nuvem || ++tentativas > 20) clearInterval(tentarNuvem);
  }, 1500);

  try { draw(); } catch (e) {}

  window.__RX = { estado: () => ({ R, FERR, COR, achados: R ? R.achados.length : 0 }), roteiros: ROTEIROS, fontes: FONTES, armadilhas: ARMADILHAS };
})();
