// ==UserScript==
// @name         03 - SIAP GO - Notas (Av. Livres v2.11 - UX Baloes e Arrastavel)
// @namespace    siap-go-modular
// @version      2.11
// @description  Notas com painel flutuante/arrastavel, baloes de ajuda, reset de estado, 1a/2a coluna, destaque < 6,0 e envio seguro ao SIGE sem erro em CancelarClick.
// @match        *://*.educacao.go.gov.br/*
// @match        *://siap.educacao.go.gov.br/*
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  if (!location.pathname.toLowerCase().includes('notasmodeloedicao.aspx')) return;
  const K_XLSX = 'siap_aux_xlsx_notas_v1';
  const K_PREFS = 'siap_aux_prefs_v1';
  const K_MIN = 'siap_mod_min_v1';
  const K_POS = 'siap_mod_pos_v1';
  const K_CONF = 'siap_m4_conferencia_v1';
  const IDS_DIARIO = { turma: 'cphFuncionalidade_cphCampos_txtTurma', bimestre: 'cphFuncionalidade_cphCampos_txtBimestre', disciplina: 'cphFuncionalidade_cphCampos_txtDisciplina' };
  const lerJ = (st, k, d) => { try { const r = st.getItem(k); return r ? JSON.parse(r) : d; } catch { return d; } };
  const salJ = (st, k, v) => { if (v == null) st.removeItem(k); else st.setItem(k, JSON.stringify(v)); };
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const semAc = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const normT = (s) => semAc(s).replace(/[º°ª]/g, '').replace(/[^a-z0-9]/g, '').toUpperCase();
  const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden'; };
  const desab = (el) => !el || el.disabled || el.classList.contains('aspNetDisabled');
  const parseN = (v) => { if (v == null) return null; const n = parseFloat(String(v).replace(/[^\d,.-]/g, '').replace(',', '.').trim()); return Number.isFinite(n) ? n : null; };
  const emPost = () => { try { return Boolean(window.Sys?.WebForms?.PageRequestManager?.getInstance?.()?.get_isInAsyncPostBack?.()); } catch { return false; } };
  const dispSel = (selectEl, valor) => { selectEl.value = valor; if (typeof window.jQuery === 'function') window.jQuery(selectEl).val(valor).trigger('change'); else selectEl.dispatchEvent(new Event('change', { bubbles: true })); };
  const tornarArrastavel = (box, hdr, key) => {
    if (!box || !hdr) return;
    const posSalva = lerJ(sessionStorage, K_POS, {})[key];
    if (posSalva && Number.isFinite(posSalva.left) && Number.isFinite(posSalva.top)) {
      box.style.left = posSalva.left + 'px';
      box.style.top = posSalva.top + 'px';
      box.style.right = 'auto';
      box.style.bottom = 'auto';
    }
    hdr.style.cursor = 'move';
    hdr.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) return;
      const r = box.getBoundingClientRect();
      const ox = e.clientX - r.left;
      const oy = e.clientY - r.top;
      box.style.left = r.left + 'px';
      box.style.top = r.top + 'px';
      box.style.right = 'auto';
      box.style.bottom = 'auto';
      const onMove = (mv) => {
        const nx = Math.max(8, Math.min(window.innerWidth - r.width - 8, mv.clientX - ox));
        const ny = Math.max(8, Math.min(window.innerHeight - 44, mv.clientY - oy));
        box.style.left = nx + 'px';
        box.style.top = ny + 'px';
      };
      const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        const cur = box.getBoundingClientRect();
        const stP = lerJ(sessionStorage, K_POS, {});
        stP[key] = { left: Math.round(cur.left), top: Math.round(cur.top) };
        salJ(sessionStorage, K_POS, stP);
      };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  };
  const alternarBalaoAjuda = (el) => {
    if (!el) return;
    el.style.display = el.style.display === 'block' ? 'none' : 'block';
  };

  const extrairArquivosZip = async (buf, filtro) => { const bytes = new Uint8Array(buf); const view = new DataView(buf); let eocd = -1; for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) { if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; } } if (eocd === -1) throw new Error('Arquivo .xlsx inválido.'); const cdCount = view.getUint16(eocd + 10, true); let pos = view.getUint32(eocd + 16, true); const dec = new TextDecoder('utf-8'); const res = {}; for (let i = 0; i < cdCount; i++) { if (view.getUint32(pos, true) !== 0x02014b50) break; const method = view.getUint16(pos + 10, true); const compSize = view.getUint32(pos + 20, true); const nameLen = view.getUint16(pos + 28, true); const extraLen = view.getUint16(pos + 30, true); const commentLen = view.getUint16(pos + 32, true); const localOffset = view.getUint32(pos + 42, true); const fileName = dec.decode(bytes.subarray(pos + 46, pos + 46 + nameLen)); pos += 46 + nameLen + extraLen + commentLen; if (!filtro(fileName)) continue; const lhN = view.getUint16(localOffset + 26, true); const lhE = view.getUint16(localOffset + 28, true); const start = localOffset + 30 + lhN + lhE; const data = bytes.subarray(start, start + compSize); if (method === 0) res[fileName] = dec.decode(data); else if (method === 8) { const ds = new DecompressionStream('deflate-raw'); res[fileName] = await new Response(new Blob([data]).stream().pipeThrough(ds)).text(); } } return res; };
  const colLetraParaIndice = (ref) => { const l = (ref || '').replace(/[^A-Z]/gi, '').toUpperCase(); let idx = 0; for (let i = 0; i < l.length; i++) idx = idx * 26 + (l.charCodeAt(i) - 64); return idx > 0 ? idx - 1 : -1; };
  const extrairValorNotaXlsx = (bruto) => { if (bruto == null) return null; const s = String(bruto).trim(); if (!s) return null; const nStr = s.replace(',', '.'); if (!/^-?\d+(\.\d+)?$/.test(nStr)) return null; const num = parseFloat(nStr); if (!Number.isFinite(num) || num < 0 || num > 10) return null; return { original: num, inteiroSiap: String(Math.round(num * 10)) }; };
  const parsearPlanilhaNotasXlsx = async (buf) => { const arqs = await extrairArquivosZip(buf, (p) => p === 'xl/workbook.xml' || p === 'xl/_rels/workbook.xml.rels' || p === 'xl/sharedStrings.xml' || p.startsWith('xl/worksheets/sheet')); const ss = []; if (arqs['xl/sharedStrings.xml']) { const d = new DOMParser().parseFromString(arqs['xl/sharedStrings.xml'], 'application/xml'); [...d.getElementsByTagName('*')].filter((e) => e.localName === 'si').forEach((si) => ss.push([...si.getElementsByTagName('*')].filter((e) => e.localName === 't').map((t) => t.textContent || '').join(''))); } const rels = {}; if (arqs['xl/_rels/workbook.xml.rels']) { const d = new DOMParser().parseFromString(arqs['xl/_rels/workbook.xml.rels'], 'application/xml'); [...d.getElementsByTagName('*')].filter((e) => e.localName === 'Relationship').forEach((r) => { const id = r.getAttribute('Id'); let t = (r.getAttribute('Target') || '').replace(/^\/+/, ''); if (!t.startsWith('xl/')) t = 'xl/' + t; if (id) rels[id] = t; }); } const wb = new DOMParser().parseFromString(arqs['xl/workbook.xml'], 'application/xml'); const sheets = [...wb.getElementsByTagName('*')].filter((e) => e.localName === 'sheet'); const blocosTurmas = []; sheets.forEach((sh, idx) => { const nomeAba = (sh.getAttribute('name') || ('Aba ' + (idx + 1))).trim(); const rId = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || ''; const sXml = arqs[rels[rId] || ('xl/worksheets/sheet' + (idx + 1) + '.xml')]; if (!sXml) return; const sd = new DOMParser().parseFromString(sXml, 'application/xml'); const mat = []; [...sd.getElementsByTagName('*')].filter((e) => e.localName === 'row').forEach((row) => { const ln = []; let cur = 0; [...row.childNodes].filter((n) => n.nodeType === 1 && n.localName === 'c').forEach((c) => { const ref = c.getAttribute('r') || ''; const ci = ref ? colLetraParaIndice(ref) : cur; const tp = c.getAttribute('t') || ''; let v = ''; if (tp === 'inlineStr') v = [...c.getElementsByTagName('*')].filter((e) => e.localName === 't').map((t) => t.textContent || '').join(''); else { const ve = [...c.childNodes].find((n) => n.nodeType === 1 && n.localName === 'v'); const rv = ve ? (ve.textContent || '') : ''; v = tp === 's' ? (ss[parseInt(rv, 10)] ?? '') : rv; } if (ci >= 0) { ln[ci] = String(v).trim(); cur = ci + 1; } }); if (ln.some((x) => x && x.length > 0)) mat.push(ln); }); if (mat.length < 2) return; const hdr = mat[0]; let colAl = hdr.findIndex((h) => /\b(aluno|nome|estudante)\b/.test(semAc(h || ''))); if (colAl === -1) colAl = 0; const blocos = []; let bl = { disciplina: '', livres: [], colRec: -1 }; const temN = (ci) => { for (let r = 1; r < mat.length; r++) { if (extrairValorNotaXlsx(mat[r]?.[ci]) !== null) return true; } return false; }; for (let c = 0; c < hdr.length; c++) { if (c === colAl) continue; const rh = (hdr[c] || '').trim(); if (!rh) continue; const hn = semAc(rh); if (/\b(media|total|faltas|situacao)\b/.test(hn)) continue; if (/recupera/.test(hn)) { bl.colRec = c; continue; } const ehD = /^(bio|biologia|fis|fisica|quim|quimica|cien|ciencias|mat|matematica|hist|historia|geo|geografia|port|portugues|ing|ingles|art|arte|ed\.?\s*fisica|fil|filosofia|soc|sociologia)$/i.test(hn) && !temN(c); if (ehD) { if (bl.livres.length > 0 || bl.colRec !== -1) blocos.push(bl); bl = { disciplina: rh, livres: [], colRec: -1 }; continue; } bl.livres.push({ nome: rh, col: c }); } if (bl.livres.length > 0 || bl.colRec !== -1) blocos.push(bl); blocos.forEach((b) => { const c1 = b.livres[0] || null; const c2 = b.livres[1] || null; const alunos = []; for (let r = 1; r < mat.length; r++) { const row = mat[r] || []; const na = (row[colAl] || '').trim(); if (!na || semAc(na) === 'aluno') continue; alunos.push({ nome: na, nomeNorm: semAc(na).replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim(), nota1: c1 ? extrairValorNotaXlsx(row[c1.col]) : null, nota2: c2 ? extrairValorNotaXlsx(row[c2.col]) : null, rec: b.colRec !== -1 ? extrairValorNotaXlsx(row[b.colRec]) : null }); } if (alunos.length > 0) blocosTurmas.push({ id: nomeAba + '|' + (b.disciplina || 'GERAL'), aba: nomeAba, turmaNorm: normT(nomeAba), disciplina: b.disciplina, disciplinaNorm: semAc(b.disciplina), tituloOpcao: b.disciplina ? nomeAba + ' (' + b.disciplina + ')' : nomeAba, categoriasLivres: [c1?.nome, c2?.nome].filter(Boolean).slice(0, 2), alunos }); }); }); return blocosTurmas; };

  const getCols = () => [...document.querySelectorAll('div.itens')].filter((el) => vis(el)).map((itensEl, idx) => { const colEl = itensEl.parentElement; const cabEl = colEl?.querySelector('.cabecalho') || colEl?.firstElementChild; const tituloEl = cabEl?.querySelector('.titulo') || cabEl; const titulo = (tituloEl?.innerText || tituloEl?.textContent || '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim(); const primeiroInput = itensEl.querySelector('input.seeTextField'); const tn = semAc(titulo); const cn = (colEl?.className || '').toLowerCase(); return { indice: idx, colEl, itensEl, titulo, tituloNorm: tn, temInput: Boolean(primeiroInput), ehRecuperacao: cn.includes('listaderecuperacao') || tn.includes('recupera'), ehBloco: tn.includes('bloco'), ehMediaFinal: tn.includes('media bimestral final') || tn.includes('media final'), ehMediaBim: tn.includes('media bimestral') && !tn.includes('final') }; });
  const getColsLivres = () => getCols().filter((c) => c.temInput && !c.ehRecuperacao && !c.ehBloco);
  const getAlunos = () => { const colAlunos = document.querySelector('.listaDeAlunos .itens') || document.querySelectorAll('div.itens')[0]; if (!colAlunos) return []; return [...colAlunos.querySelectorAll('.item')].map((itemEl) => { const matricula = (itemEl.getAttribute('data-matricula') || '').trim(); const bloqueado = itemEl.getAttribute('data-bloqueado') === 'True'; const nomeDiv = itemEl.querySelector('.aluno'); const bruto = (nomeDiv ? nomeDiv.textContent : itemEl.textContent) || ''; const limpo = bruto.replace(/^\s*\d+\s*[-–.)]?\s*/, '').replace(/\s+/g, ' ').trim(); const nomeNorm = semAc(limpo).replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim(); const tokens = nomeNorm.split(' ').filter((w) => w.length >= 2); return { matricula, bloqueado, nome: limpo, nomeNorm, tokens }; }).filter((a) => a.matricula && a.nomeNorm); };
  const acharAluno = (alEx, lista) => { const ativos = lista.filter((a) => !a.bloqueado); const ex = ativos.find((a) => a.nomeNorm === alEx.nomeNorm); if (ex) return ex; const exT = alEx.nomeNorm.split(' ').filter((w) => w.length >= 2); if (exT.length < 2) return null; let mel = null, sc = 0; for (const a of ativos) { if (a.tokens.length < 2 || a.tokens[0] !== exT[0]) continue; const setA = new Set(a.tokens); const com = exT.filter((t) => setA.has(t)).length; const r = com / Math.max(exT.length, a.tokens.length); if (r >= 0.75 && r > sc) { sc = r; mel = a; } } return mel; };
  const digitar = async (inp, dig) => { if (!inp || inp.disabled || inp.readOnly) return false; const it = inp.closest('.item'); if (it && (it.getAttribute('data-bloqueado') === 'True' || it.getAttribute('data-bloqueado-nota') === 'True')) return false; inp.focus(); inp.value = ''; await esperar(45); for (const ch of dig) { const code = ch.charCodeAt(0); const ant = inp.value; inp.dispatchEvent(new KeyboardEvent('keydown', { key: ch, code: 'Digit' + ch, keyCode: code, which: code, bubbles: true })); inp.dispatchEvent(new KeyboardEvent('keypress', { key: ch, charCode: code, keyCode: code, which: code, bubbles: true })); if (inp.value === ant) inp.value = ant + ch; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new KeyboardEvent('keyup', { key: ch, code: 'Digit' + ch, keyCode: code, which: code, bubbles: true })); await esperar(45); } inp.dispatchEvent(new Event('change', { bubbles: true })); inp.blur(); inp.style.backgroundColor = '#bbf7d0'; await esperar(55); return true; };

  const acharModalItemAvaliacao = () => [...document.querySelectorAll('.ui-dialog')].filter((d) => !d.closest('#siap-aux-box, #siap-pause-float, #m3-modal') && vis(d)).find((d) => /item da avaliacao/i.test(semAc(d.textContent)) || (d.querySelector('select.seeSelect') && d.querySelector('input.seeTextField'))) || null;
  const clicarBotaoMaisAvLivres = () => {
    const lbl = [...document.querySelectorAll('span, div, a, button')].filter((el) => !el.closest('#siap-aux-box, #siap-pause-float, #m3-modal') && vis(el)).find((el) => /^av\.?\s*livres?$/i.test((el.textContent || '').trim()) && el.children.length <= 2);
    if (!lbl) return false;
    let anc = lbl;
    for (let k = 0; k < 4 && anc; k++) {
      const cands = [...anc.querySelectorAll('.controle.adicionar, .adicionar, [class*="add" i], [class*="mais" i], [title*="adicionar" i], [title*="novo" i], a, button, input[type="button"], input[type="image"]')];
      const btn = cands.find((x) => vis(x) && !desab(x) && x !== lbl);
      if (btn) { btn.click(); return true; }
      if (anc.nextElementSibling && vis(anc.nextElementSibling) && !desab(anc.nextElementSibling)) { anc.nextElementSibling.click(); return true; }
      anc = anc.parentElement;
    }
    return false;
  };
  const selecionarModeloNoModal = async (dlg) => {
    const sel = dlg.querySelector('select.seeSelect') || dlg.querySelector('select');
    if (!sel) return true;
    const ehInvalido = () => !sel.value || sel.value === '0' || /selecione/i.test(sel.options[sel.selectedIndex]?.text || '');
    if (ehInvalido()) {
      const idxValido = [...sel.options].findIndex((o) => o.value && o.value !== '0' && !/selecione/i.test(o.text || ''));
      if (idxValido === -1) return false;
      sel.selectedIndex = idxValido;
      sel.value = sel.options[idxValido].value;
    }
    sel.focus();
    if (typeof window.jQuery === 'function') window.jQuery(sel).val(sel.value).trigger('change');
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    sel.blur();
    await esperar(300);
    return !ehInvalido();
  };
  const preencherEConfirmarItemAvaliacao = async (dlg, nomeCat) => {
    const modeloOk = await selecionarModeloNoModal(dlg);
    if (!modeloOk) return false;
    const inp = dlg.querySelector('input.seeTextField') || dlg.querySelector('input[type="text"]');
    if (!inp) return false;
    inp.focus(); inp.value = '';
    await esperar(80);
    inp.value = nomeCat;
    if (typeof window.jQuery === 'function') window.jQuery(inp).val(nomeCat).trigger('input').trigger('change');
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    inp.blur();
    await esperar(300);
    const btnConf = [...(dlg.querySelector('.ui-dialog-buttonpane') || dlg).querySelectorAll('button')].find((b) => vis(b) && !desab(b) && semAc(b.textContent) === 'confirmar');
    if (!btnConf) return false;
    btnConf.click();
    for (let t = 0; t < 24; t++) {
      await esperar(250);
      if (!acharModalItemAvaliacao() && !emPost()) break;
    }
    return true;
  };

  const destacar = () => { const cols = getCols(); const colMed = cols.find((c) => c.ehMediaFinal) || cols.find((c) => c.ehMediaBim) || cols.filter((c) => c.tituloNorm.includes('media')).pop(); const out = []; getAlunos().filter((a) => !a.bloqueado).forEach((al) => { const itA = document.querySelector('.listaDeAlunos .itens .item[data-matricula="' + CSS.escape(al.matricula) + '"]'); const itM = colMed?.itensEl?.querySelector('.item[data-matricula="' + CSS.escape(al.matricula) + '"]'); const m = parseN(itM?.querySelector('input')?.value ?? itM?.textContent); if (itA) { itA.style.outline = ''; itA.style.backgroundColor = ''; } if (itM) { itM.style.outline = ''; itM.style.backgroundColor = ''; } if (m !== null && m > 0 && m < 6.0) { out.push({ mat: al.matricula, nome: al.nome, media: m }); if (itA) { itA.style.outline = '2px solid #dc2626'; itA.style.backgroundColor = '#fef2f2'; } if (itM) { itM.style.outline = '2px solid #dc2626'; itM.style.backgroundColor = '#fee2e2'; } } }); return out; };
  const ajustarParaSeis = async (listaMats) => { const cols = getCols(); const colRec = cols.find((c) => c.temInput && c.ehRecuperacao); const colMed = cols.find((c) => c.ehMediaFinal) || cols.find((c) => c.ehMediaBim) || cols.filter((c) => c.tituloNorm.includes('media')).pop(); if (!colRec) return []; const aj = []; for (const mat of listaMats) { const inp = colRec.itensEl.querySelector('.item[data-matricula="' + CSS.escape(mat) + '"] input.seeTextField'); if (!inp || inp.disabled || inp.readOnly) continue; for (const v of [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10]) { await digitar(inp, String(Math.round(v * 10))); await esperar(650); const cur = parseN(colMed?.itensEl?.querySelector('.item[data-matricula="' + CSS.escape(mat) + '"] input')?.value ?? colMed?.itensEl?.querySelector('.item[data-matricula="' + CSS.escape(mat) + '"]')?.textContent); if (cur !== null && cur >= 6.0) break; } aj.push(mat); } destacar(); return aj; };

  let enviandoSige = false;
  const clicarSimEnvioSige = () => { const btnSim = document.getElementById('cphFuncionalidade_cphCampos_btnSim'); if (btnSim && vis(btnSim) && !desab(btnSim)) { btnSim.click(); return true; } return false; };
  const reenviarERetornarConferencia = async (restantes) => {
    if (enviandoSige) return;
    enviandoSige = true;
    try {
      const c = lerJ(sessionStorage, K_CONF, null);
      if (!c?.ativo) return;
      c.lista = c.lista || [];
      let it = c.lista.find((x) => x.idx === c.idx);
      if (!it) { it = { idx: c.idx, rot: c.turmas?.[c.idx]?.rot || ('Turma ' + (c.idx + 1)), conteudos: 'OK', frequencia: 'OK', notas: '' }; c.lista.push(it); }
      if (!it.conteudos) it.conteudos = 'OK';
      if (!it.frequencia) it.frequencia = 'OK';
      it.notas = restantes.length ? restantes.map((r) => r.nome + ' (' + r.media.toFixed(1) + ')').join(', ') : 'OK (nenhum estudante abaixo de 6,0)';
      c.fase = null; c.retornandoNotasParaLista = true; c.aguardandoVolta = true; c.esp = Date.now() + 2600;
      salJ(sessionStorage, K_CONF, c);
      const btnEnv = document.getElementById('cphFuncionalidade_cphCampos_btnEnviarBoletim');
      if (btnEnv && vis(btnEnv) && !desab(btnEnv)) { btnEnv.click(); await esperar(1100); }
      for (let t = 0; t < 4; t++) { if (clicarSimEnvioSige()) break; await esperar(450); }
      await esperar(2400);
      if (!location.pathname.toLowerCase().includes('diarioescolarlistagem.aspx')) {
        const btnVolt = document.getElementById('cphFuncionalidade_btnCancelar');
        if (btnVolt && vis(btnVolt) && !desab(btnVolt)) btnVolt.click();
      }
    } finally { enviandoSige = false; }
  };

  const abrirModalEscolha = (pend, onConcluir) => { document.getElementById('m3-modal')?.remove(); const m = document.createElement('div'); m.id = 'm3-modal'; m.style.cssText = 'position:fixed;right:24px;top:80px;width:355px;max-height:74vh;background:#fff;border:2px solid #6d28d9;border-radius:10px;padding:10px;z-index:100000;font-family:system-ui,sans-serif;font-size:12px;overflow-y:auto;box-shadow:0 12px 30px rgba(0,0,0,.28);'; m.innerHTML = '<div style="font-weight:700;color:#6d28d9;margin-bottom:6px;">Médias &lt; 6,0 (' + pend.length + ') — Escolha p/ Recuperação</div><div style="margin:6px 0;">' + pend.map((p) => '<label style="display:flex;gap:6px;padding:3px 0;border-bottom:1px dashed #e2e8f0;"><input type="checkbox" class="m3-chk" value="' + p.mat + '" checked><span>' + p.nome + ' (' + p.media.toFixed(1) + ')</span></label>').join('') + '</div><div style="display:flex;gap:6px;"><button id="m3-fechar" style="flex:1;padding:6px;cursor:pointer;">Não ajustar (manter destaque)</button><button id="m3-aj" style="flex:1;padding:6px;background:#16a34a;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Ajustar selecionados</button></div>'; document.body.appendChild(m); let fin = false; const concluir = async () => { if (fin) return; fin = true; m.remove(); const rest = destacar(); if (onConcluir) await onConcluir(rest); }; document.getElementById('m3-fechar').onclick = () => concluir(); document.getElementById('m3-aj').onclick = async () => { const sel = [...m.querySelectorAll('.m3-chk:checked')].map((c) => c.value); await ajustarParaSeis(sel); await concluir(); }; };

  const prefs = lerJ(localStorage, K_PREFS, { notasCriarCat: true });
  let ocup = false, tratouConf = false;
  const css = document.createElement('style'); css.textContent = '#siap-aux-box{position:fixed;right:16px;bottom:16px;width:365px;background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;z-index:99999;font-family:system-ui,sans-serif;font-size:12.5px;color:#1e293b;box-shadow:0 8px 24px rgba(15,23,42,.22);} #siap-aux-box.minimizado #m3-corpo{display:none;} .m3-ajuda{display:none;font-size:11px;background:#f5f3ff;border:1px solid #ddd6fe;color:#5b21b6;border-radius:6px;padding:7px 8px;margin-bottom:6px;line-height:1.4;}'; document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'siap-aux-box';
  box.innerHTML = '<div id="m3-hdr" style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;margin:-10px -10px 8px -10px;background:#6d28d9;color:#fff;border-radius:9px 9px 0 0;font-weight:700;cursor:move;"><span>3. Notas (Av. Livres v2.11)</span><span style="display:inline-flex;gap:4px;align-items:center;"><button type="button" id="m3-help" title="Ajuda" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(255,255,255,0.22);color:#fff;font-weight:700;cursor:pointer;">?</button><button type="button" id="m3-rst" title="Destravar estado" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(255,255,255,0.18);color:#fff;font-weight:700;cursor:pointer;">↺</button><button type="button" id="m3-min" title="Minimizar" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(255,255,255,0.18);color:#fff;font-weight:700;cursor:pointer;">−</button><button type="button" id="m3-x" title="Fechar" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(220,38,38,0.88);color:#fff;font-weight:700;cursor:pointer;">×</button></span></div>' +
    '<div id="m3-corpo"><div id="m3-ajuda" class="m3-ajuda"><b>Dicas:</b><br>• Carregue o .xlsx com abas por turma/disciplina.<br>• O lançamento preenche 1ª coluna, aguarda e preenche a 2ª.<br>• Médias &lt; 6,0 são destacadas para escolher Recuperação.<br>• Arraste pelo título roxo ou use <b>↺</b> para destravar.</div><div id="m3-inf" style="font-size:11px;background:#f1f5f9;padding:6px;border-radius:6px;margin-bottom:6px;"></div>' +
    '<div style="display:flex;gap:6px;margin-bottom:6px;"><label style="flex:1;padding:6px;border:1px solid #cbd5e1;border-radius:5px;text-align:center;font-weight:600;cursor:pointer;">Escolher planilha .xlsx<input type="file" id="m3-file" accept=".xlsx" style="display:none;"></label><button id="m3-clr" title="Remover planilha" style="padding:6px 10px;background:#fee2e2;color:#991b1b;border:1px solid #fecaca;border-radius:5px;cursor:pointer;">X</button></div>' +
    '<div id="m3-xinf" style="font-size:11px;color:#475569;margin-bottom:4px;"></div>' +
    '<select id="m3-sel" style="width:100%;height:28px;margin-bottom:6px;display:none;"></select>' +
    '<label id="m3-lcat" style="display:none;gap:6px;align-items:center;font-size:12px;margin-bottom:6px;"><input type="checkbox" id="m3-cat" ' + (prefs.notasCriarCat ? 'checked' : '') + '>Criar até 2 colunas de Av. Livre antes de digitar</label>' +
    '<div id="m3-bgrp" style="display:none;gap:6px;margin-bottom:6px;"><button id="m3-bcat" style="flex:1;padding:6px;cursor:pointer;">Só criar Av. Livres</button><button id="m3-bimp" style="flex:1;padding:6px;background:#16a34a;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Importar (1ª depois 2ª)</button></div>' +
    '<button id="m3-bdest" style="width:100%;padding:7px;background:#7c3aed;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Destacar &lt; 6,0 e escolher p/ Recuperação</button>' +
    '<div id="m3-st" style="margin-top:6px;font-weight:600;color:#15803d;">Pronto</div></div>';
  document.body.appendChild(box);
  tornarArrastavel(box, document.getElementById('m3-hdr'), 'm3_notas');
  document.getElementById('m3-help').addEventListener('click', (e) => { e.stopPropagation(); alternarBalaoAjuda(document.getElementById('m3-ajuda')); }, true);
  document.getElementById('m3-rst').addEventListener('click', (e) => { e.stopPropagation(); ocup = false; enviandoSige = false; tratouConf = false; document.getElementById('m3-st').textContent = 'Estado resetado.'; }, true);

  const syncMin = () => { const m = lerJ(sessionStorage, K_MIN, {}).m3_notas; box.classList.toggle('minimizado', Boolean(m)); document.getElementById('m3-min').textContent = m ? '+' : '−'; };
  syncMin();
  document.getElementById('m3-min').addEventListener('click', (e) => { e.stopPropagation(); const stM = lerJ(sessionStorage, K_MIN, {}); stM.m3_notas = !stM.m3_notas; salJ(sessionStorage, K_MIN, stM); syncMin(); }, true);
  document.getElementById('m3-x').addEventListener('click', (e) => { e.stopPropagation(); box.style.display = 'none'; }, true);

  const selEl = document.getElementById('m3-sel'), stEl = document.getElementById('m3-st');
  const renderXlsx = () => { const x = lerJ(localStorage, K_XLSX, null); const xinf = document.getElementById('m3-xinf'); if (!x?.blocos?.length) { xinf.textContent = 'Nenhuma planilha .xlsx carregada.'; selEl.style.display = 'none'; document.getElementById('m3-lcat').style.display = 'none'; document.getElementById('m3-bgrp').style.display = 'none'; return; } xinf.textContent = 'Planilha: ' + x.nomeArquivo + ' (' + x.blocos.length + ' aba(s))'; selEl.style.display = 'block'; document.getElementById('m3-lcat').style.display = 'flex'; document.getElementById('m3-bgrp').style.display = 'flex'; selEl.innerHTML = ''; const tN = normT(document.getElementById(IDS_DIARIO.turma)?.value || ''); const dN = semAc(document.getElementById(IDS_DIARIO.disciplina)?.value || ''); let auto = 0; const cs = x.blocos.filter((b) => b.turmaNorm === tN); if (cs.length === 1) auto = x.blocos.indexOf(cs[0]); else if (cs.length > 1) { const pd = cs.find((b) => b.disciplinaNorm && (dN.includes(b.disciplinaNorm) || b.disciplinaNorm.includes(dN))); auto = x.blocos.indexOf(pd || cs[0]); } x.blocos.forEach((b, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = b.tituloOpcao + ' [' + b.categoriasLivres.join(' + ') + ']'; if (i === auto) o.selected = true; selEl.appendChild(o); }); };
  renderXlsx();

  document.getElementById('m3-file').onchange = async (e) => { const f = e.target.files?.[0]; if (!f) return; try { stEl.textContent = 'Lendo planilha...'; const blocos = await parsearPlanilhaNotasXlsx(await f.arrayBuffer()); salJ(localStorage, K_XLSX, { nomeArquivo: f.name, blocos }); renderXlsx(); stEl.textContent = 'Carregado: ' + f.name; } catch (err) { stEl.textContent = 'Erro: ' + err.message; } finally { e.target.value = ''; } };
  document.getElementById('m3-clr').onclick = () => { salJ(localStorage, K_XLSX, null); renderXlsx(); stEl.textContent = 'Planilha removida.'; };
  document.getElementById('m3-cat').onchange = (e) => salJ(localStorage, K_PREFS, { ...prefs, notasCriarCat: e.target.checked });
  document.getElementById('m3-bdest').onclick = () => { const p = destacar(); stEl.textContent = p.length ? (p.length + ' abaixo de 6,0.') : 'Nenhum abaixo de 6,0.'; if (p.length) abrirModalEscolha(p); };

  const digColuna = async (bloco, nCol) => {
    const colsL = getColsLivres();
    const cats = bloco.categoriasLivres || [];
    const nome = cats[nCol - 1];
    const col = (nome && colsL.find((c) => c.tituloNorm === semAc(nome) || c.tituloNorm.includes(semAc(nome)))) || colsL[nCol - 1];
    if (!col) return 0;
    const alS = getAlunos();
    let okCount = 0;
    stEl.textContent = 'Preenchendo ' + nCol + 'ª coluna (' + (col.titulo || 'Av. Livre') + ')...';
    for (const ax of bloco.alunos) {
      const as = acharAluno(ax, alS);
      if (!as) continue;
      const nObj = nCol === 1 ? ax.nota1 : ax.nota2;
      const inp = col.itensEl?.querySelector('.item[data-matricula="' + CSS.escape(as.matricula) + '"] input.seeTextField');
      if (nObj && inp && await digitar(inp, nObj.inteiroSiap)) okCount++;
      await esperar(100);
    }
    return okCount;
  };

  const rodarFluxoNotas = async (apenasCat) => {
    if (ocup) return;
    const bloco = lerJ(localStorage, K_XLSX, null)?.blocos?.[parseInt(selEl.value, 10)];
    if (!bloco) { stEl.textContent = 'Carregue uma planilha .xlsx.'; return; }
    ocup = true;
    try {
      const deveCriar = apenasCat || document.getElementById('m3-cat').checked;
      const cats = (bloco.categoriasLivres || []).slice(0, 2);
      if (deveCriar && cats.length) {
        for (let i = 0; i < cats.length; i++) {
          const nomeCat = cats[i];
          const colsA = getColsLivres();
          if (colsA.some((c) => c.tituloNorm === semAc(nomeCat) || c.tituloNorm.includes(semAc(nomeCat)))) continue;
          let dlg = acharModalItemAvaliacao();
          if (!dlg) {
            stEl.textContent = 'Abrindo Av. Livre para "' + nomeCat + '"...';
            if (!clicarBotaoMaisAvLivres()) { stEl.textContent = 'Botão + de Av. Livres não encontrado.'; return; }
            for (let t = 0; t < 12; t++) { await esperar(200); dlg = acharModalItemAvaliacao(); if (dlg) break; }
          }
          if (!dlg) { stEl.textContent = 'Modal Item da Avaliação não abriu.'; return; }
          stEl.textContent = 'Selecionando modelo e confirmando "' + nomeCat + '"...';
          const confOk = await preencherEConfirmarItemAvaliacao(dlg, nomeCat);
          if (!confOk) { stEl.textContent = 'Falha ao selecionar Modelo ou confirmar "' + nomeCat + '".'; return; }
          stEl.textContent = 'Aguardando criação de "' + nomeCat + '"...';
          await esperar(3200);
        }
      }
      if (apenasCat) { stEl.textContent = 'Categorias criadas!'; return; }
      const n1 = await digColuna(bloco, 1);
      stEl.textContent = '1ª coluna concluída (' + n1 + ' nota(s)). Aguardando antes da 2ª...';
      await esperar(2200);
      const n2 = await digColuna(bloco, 2);
      stEl.textContent = '2ª coluna concluída (' + (n1 + n2) + ' nota(s)). Aguardando médias...';
      await esperar(3400);
      const pend = destacar();
      stEl.textContent = 'Concluído (' + (n1 + n2) + ' nota(s)) • ' + pend.length + ' < 6,0.';
      if (pend.length) abrirModalEscolha(pend);
    } finally { ocup = false; }
  };

  document.getElementById('m3-bcat').onclick = () => rodarFluxoNotas(true);
  document.getElementById('m3-bimp').onclick = () => rodarFluxoNotas(false);

  setInterval(() => {
    const colsL = getColsLivres();
    document.getElementById('m3-inf').textContent = (document.getElementById(IDS_DIARIO.turma)?.value || '?') + ' • ' + (document.getElementById(IDS_DIARIO.disciplina)?.value || '?') + ' | Av. Livres: ' + colsL.length + '/2';
    if (enviandoSige) { clicarSimEnvioSige(); return; }
    if (ocup || emPost()) return;
    const c = lerJ(sessionStorage, K_CONF, null);
    if (c?.ativo && !c.pausado && c.fase === 'NOTAS' && Date.now() >= (c.esp || 0) && !tratouConf) {
      tratouConf = true;
      const p = destacar();
      if (!p.length) { reenviarERetornarConferencia([]); return; }
      stEl.textContent = p.length + ' estudante(s) < 6,0 destacado(s). Escolha na caixa...';
      abrirModalEscolha(p, async (rest) => { await reenviarERetornarConferencia(rest); });
    }
  }, 850);
})();
