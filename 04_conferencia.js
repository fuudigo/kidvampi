// ==UserScript==
// @name         04 - SIAP GO - Conferencia (Fluxo Conteudos -> Frequencia -> Notas v2.3)
// @namespace    siap-go-modular
// @version      2.3
// @description  Percorre Conteudos -> Frequencia -> Notas na mesma turma antes de avancar para a proxima turma.
// @match        *://*.educacao.go.gov.br/*
// @match        *://siap.educacao.go.gov.br/*
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  const K_CONF = 'siap_m4_conferencia_v1'; const K_CHK = 'siap_m4_checklist_selecao_v1';
  const P = location.pathname.toLowerCase();
  const EH_LISTA = P.includes('diarioescolarlistagem.aspx');
  const EH_ERRO_SERVIDOR = /server error in '\/' application|nullreferenceexception|cancelarclick/i.test(document.body?.innerText || '');
  const lerJ = (st, k, d) => { try { const r = st.getItem(k); return r ? JSON.parse(r) : d; } catch { return d; } };
  const salJ = (st, k, v) => { if (v == null) st.removeItem(k); else st.setItem(k, JSON.stringify(v)); };
  const ler = () => lerJ(sessionStorage, K_CONF, null); const sal = (v) => salJ(sessionStorage, K_CONF, v);
  const lerChk = () => lerJ(sessionStorage, K_CHK, null); const salChk = (v) => salJ(sessionStorage, K_CHK, v);
  const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden'; };
  const emPost = () => { try { return Boolean(window.Sys?.WebForms?.PageRequestManager?.getInstance?.()?.get_isInAsyncPostBack?.()); } catch { return false; } };
  const dispSel = (sel, val) => { sel.value = val; if (window.jQuery) window.jQuery(sel).val(val).trigger('change'); else sel.dispatchEvent(new Event('change', { bubbles: true })); };
  const K_MIN = 'siap_mod_min_v1';
  const K_POS = 'siap_mod_pos_v1';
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

  const formatarRelatorioTexto = (c) => (c?.lista || []).map((x) => x.rot + '\n- Conteúdos: ' + (x.conteudos || 'OK') + '\n- Frequência: ' + (x.frequencia || 'OK') + '\n- Notas: ' + (x.notas || 'OK')).join('\n\n');
  const abrirRelatorioFinal = (c) => { document.getElementById('m4-relatorio')?.remove(); const lista = c?.lista || []; const blocosHtml = lista.map((x) => '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;margin-bottom:8px;line-height:1.45;"><div style="font-weight:700;color:#1e3a8a;margin-bottom:3px;">' + x.rot + '</div><div><b>Conteúdos:</b> ' + (x.conteudos || 'OK') + '</div><div><b>Frequência:</b> ' + (x.frequencia || 'OK') + '</div><div><b>Notas:</b> ' + (x.notas || 'OK') + '</div></div>').join(''); const r = document.createElement('div'); r.id = 'm4-relatorio'; r.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:540px;max-width:92vw;max-height:82vh;background:#fff;border:2px solid #1e3a8a;border-radius:12px;padding:14px;z-index:100001;font-family:system-ui,sans-serif;font-size:12.5px;color:#1e293b;box-shadow:0 16px 40px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:10px;'; r.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:8px;"><b style="font-size:14px;color:#1e3a8a;">Relatório — ' + ((c?.modo === 'PRE_CONSELHO') ? 'Pré-Conselho' : 'Conferir') + '</b><span style="display:inline-flex;gap:6px;"><button id="m4-rel-cp" style="border:1px solid #93c5fd;background:#eff6ff;color:#1e3a8a;border-radius:5px;padding:4px 9px;font-weight:700;cursor:pointer;">Copiar texto</button><button id="m4-rel-x" style="border:none;background:#dc2626;color:#fff;border-radius:5px;padding:4px 9px;font-weight:700;cursor:pointer;">Fechar</button></span></div><div style="overflow-y:auto;">' + (blocosHtml || '<div style="color:#64748b;">Nenhuma turma registrada.</div>') + '</div>'; document.body.appendChild(r); document.getElementById('m4-rel-x').onclick = () => r.remove(); document.getElementById('m4-rel-cp').onclick = () => { const txt = formatarRelatorioTexto(c); if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt); document.getElementById('m4-rel-cp').textContent = 'Copiado!'; }; };

  const montarFlutuantePausa = () => { if (document.getElementById('siap-pause-float')) return; const fl = document.createElement('div'); fl.id = 'siap-pause-float'; fl.style.cssText = 'position:fixed;left:16px;bottom:16px;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:8px;padding:6px 8px;z-index:100000;font-family:system-ui,sans-serif;font-size:11.5px;box-shadow:0 6px 18px rgba(0,0,0,.28);display:none;align-items:center;gap:6px;'; fl.innerHTML = '<span id="m4-fl-lbl" style="font-weight:700;color:#fbbf24;">Conferência</span><button id="m4-fl-pausar" style="padding:3px 8px;border:none;border-radius:4px;background:#f59e0b;color:#0f172a;font-weight:700;cursor:pointer;">PAUSAR</button><button id="m4-fl-cont" style="display:none;padding:3px 8px;border:none;border-radius:4px;background:#16a34a;color:#fff;font-weight:700;cursor:pointer;">Continuar</button><button id="m4-fl-parar" style="display:none;padding:3px 8px;border:none;border-radius:4px;background:#dc2626;color:#fff;font-weight:700;cursor:pointer;">PARAR</button>'; document.body.appendChild(fl); document.getElementById('m4-fl-pausar').onclick = () => { const c = ler(); if (c?.ativo) sal({ ...c, pausado: true }); }; document.getElementById('m4-fl-cont').onclick = () => { const c = ler(); if (c?.ativo) sal({ ...c, pausado: false, esp: Date.now() + 400 }); }; document.getElementById('m4-fl-parar').onclick = () => { const c = ler(); const encerrado = { ...(c || {}), ativo: false, pausado: false, retornandoNotasParaLista: false }; sal(encerrado); if (EH_LISTA) abrirRelatorioFinal(encerrado); else location.href = location.origin + '/DiarioEscolarListagem.aspx'; }; };
  montarFlutuantePausa();

  if (EH_ERRO_SERVIDOR) { const c = ler(); if (c?.ativo && !c.pausado) { c.aguardandoVolta = true; c.retornandoNotasParaLista = false; c.esp = Date.now() + 1200; sal(c); setTimeout(() => { location.href = location.origin + '/DiarioEscolarListagem.aspx'; }, 900); } return; }
  setInterval(() => { const c = ler(); const fl = document.getElementById('siap-pause-float'); if (fl) { if (c?.ativo) { fl.style.display = 'flex'; const paus = Boolean(c.pausado); document.getElementById('m4-fl-pausar').style.display = paus ? 'none' : 'inline-block'; document.getElementById('m4-fl-cont').style.display = paus ? 'inline-block' : 'none'; document.getElementById('m4-fl-parar').style.display = paus ? 'inline-block' : 'none'; document.getElementById('m4-fl-lbl').textContent = paus ? 'Pausado' : ((c.modo === 'PRE_CONSELHO') ? 'Pré-Conselho' : 'Conferir'); } else fl.style.display = 'none'; } }, 400);
  if (!EH_LISTA) return;

  const getTurmas = () => [...(document.getElementById('cphFuncionalidade_gdvListagem')?.querySelectorAll('tr') || [])].slice(1).map((tr, i) => { const td = tr.querySelectorAll('td'); const cmdEl = tr.querySelector('[href*="Select$"], [onclick*="Select$"]'); const fonteCmd = (cmdEl?.getAttribute('href') || cmdEl?.getAttribute('onclick') || tr.getAttribute('onclick') || ''); const m = fonteCmd.match(/Select\$\d+/i); const rot = [td[7]?.innerText, td[6]?.innerText, td[5]?.innerText].map((x) => (x || '').trim()).filter(Boolean).join(' - ') || ('Linha ' + (i + 1)); return { i, key: i + '|' + rot, cmd: m ? m[0] : ('Select$' + i), rot }; });
  const acionarSelecaoLinha = (alvo) => { const tr = document.getElementById('cphFuncionalidade_gdvListagem')?.querySelectorAll('tr')?.[alvo.i + 1]; const linkSel = tr?.querySelector('a[href*="Select$"], input[onclick*="Select$"], [onclick*="Select$"]'); if (linkSel) { linkSel.click(); return; } if (typeof window.__doPostBack === 'function') { window.__doPostBack('ctl00$ctl00$cphFuncionalidade$gdvListagem', alvo.cmd); return; } tr?.click(); };

  const acionarModuloDiario = (c) => {
    const bCont = document.getElementById('cphFuncionalidade_btnAuxiliar1') || document.getElementById('cphFuncionalidade_cphCampos_BtnConteudo') || document.getElementById('cphFuncionalidade_cphCampos_BtnConteudos');
    const bFreq = document.getElementById('cphFuncionalidade_btnAuxiliar2') || document.getElementById('cphFuncionalidade_cphCampos_BtnFrequencia');
    const bNotas = document.getElementById('cphFuncionalidade_btnAuxiliar3') || document.getElementById('cphFuncionalidade_cphCampos_BtnNotas');
    const bEdit = document.getElementById('cphFuncionalidade_btnEditar');
    const prox = c.proximaFase || 'CONTEUDO';
    c.proximaFase = null;
    c.executouFaltantesNestaTurma = false;

    if (prox === 'CONTEUDO') {
      if (bCont && vis(bCont) && !bCont.disabled) { c.fase = 'CONTEUDO'; c.etapa = 'INTERNA'; c.esp = Date.now() + 1600; sal(c); bCont.click(); return true; }
      if (bEdit && vis(bEdit) && !bEdit.disabled) { c.fase = 'CONTEUDO'; c.etapa = 'INTERNA'; c.esp = Date.now() + 1600; sal(c); bEdit.click(); return true; }
      c.proximaFase = 'FREQUENCIA';
    }
    if (prox === 'FREQUENCIA' || c.proximaFase === 'FREQUENCIA') {
      c.proximaFase = null;
      if (bFreq && vis(bFreq) && !bFreq.disabled) { c.fase = 'FREQUENCIA'; c.etapa = 'INTERNA'; c.esp = Date.now() + 1600; sal(c); bFreq.click(); return true; }
      c.proximaFase = 'NOTAS';
    }
    if (prox === 'NOTAS' || c.proximaFase === 'NOTAS') {
      c.proximaFase = null;
      if (bNotas && vis(bNotas) && !bNotas.disabled) { c.fase = 'NOTAS'; c.etapa = 'INTERNA'; c.esp = Date.now() + 1600; sal(c); bNotas.click(); return true; }
    }
    return false;
  };

  const css = document.createElement('style'); css.textContent = '#siap-aux-box{position:fixed;right:16px;bottom:16px;width:365px;background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;z-index:99999;font-family:system-ui,sans-serif;font-size:12px;color:#1e293b;box-shadow:0 8px 24px rgba(15,23,42,.22);} #siap-aux-box.minimizado #m4-corpo{display:none;} .m4-ajuda{display:none;font-size:11px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;border-radius:6px;padding:7px 8px;margin-bottom:6px;line-height:1.4;}'; document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'siap-aux-box';
  box.innerHTML = '<div id="m4-hdr" style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;margin:-10px -10px 8px -10px;background:#1e3a8a;color:#fff;border-radius:9px 9px 0 0;font-weight:700;cursor:move;"><span>4. Conferência (v2.3)</span><span style="display:inline-flex;gap:4px;align-items:center;"><button type="button" id="m4-help" title="Ajuda" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(255,255,255,0.22);color:#fff;font-weight:700;cursor:pointer;">?</button><button type="button" id="m4-rst" title="Destravar estado" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(255,255,255,0.18);color:#fff;font-weight:700;cursor:pointer;">↺</button><button type="button" id="m4-min" title="Minimizar" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(255,255,255,0.18);color:#fff;font-weight:700;cursor:pointer;">−</button><button type="button" id="m4-x" title="Fechar" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(220,38,38,0.88);color:#fff;font-weight:700;cursor:pointer;">×</button></span></div>' +
    '<div id="m4-corpo"><div id="m4-ajuda" class="m4-ajuda"><b>Dicas:</b><br>• Percorre Conteúdos ➔ Frequência ➔ Notas em cada turma.<br>• Use <b>PAUSAR</b> no canto inferior esquerdo para revisar uma turma.<br>• Ao concluir, abra o relatório e clique em <b>Copiar texto</b>.</div><div style="display:flex;justify-content:space-between;font-size:11px;color:#475569;margin-bottom:4px;"><span id="m4-inf"></span><span id="m4-cnt" style="font-weight:600;"></span></div>' +
    '<div style="display:flex;gap:6px;margin-bottom:5px;"><button id="m4-all" style="flex:1;padding:4px;font-size:11px;cursor:pointer;">Marcar todas</button><button id="m4-none" style="flex:1;padding:4px;font-size:11px;cursor:pointer;">Desmarcar todas</button></div>' +
    '<div id="m4-chk-lista" style="max-height:145px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:6px;padding:5px 7px;background:#f8fafc;margin-bottom:7px;display:flex;flex-direction:column;gap:4px;"></div>' +
    '<button id="m4-conf" style="width:100%;padding:7px;margin-bottom:6px;background:#0284c7;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Conferir (mês atual)</button>' +
    '<button id="m4-pre" style="width:100%;padding:7px;margin-bottom:6px;background:#d97706;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Pré-Conselho (desde início do ano)</button>' +
    '<button id="m4-stop" style="width:100%;padding:6px;background:#dc2626;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;display:none;">PARAR</button>' +
    '<button id="m4-ver-rel" style="width:100%;padding:6px;margin-top:4px;background:#eff6ff;color:#1e3a8a;border:1px solid #93c5fd;border-radius:5px;font-size:11.5px;font-weight:700;cursor:pointer;display:none;">Ver último relatório de pendências</button>' +
    '<div id="m4-st" style="margin-top:6px;font-weight:600;color:#1e40af;">Pronto (aguardando clique)</div></div>';
  document.body.appendChild(box);
  tornarArrastavel(box, document.getElementById('m4-hdr'), 'm4_conf');
  document.getElementById('m4-help').addEventListener('click', (e) => { e.stopPropagation(); alternarBalaoAjuda(document.getElementById('m4-ajuda')); }, true);
  document.getElementById('m4-rst').addEventListener('click', (e) => { e.stopPropagation(); sal(null); document.getElementById('m4-st').textContent = 'Estado resetado.'; }, true);
  const syncMin4 = () => { const m = lerJ(sessionStorage, K_MIN, {}).m4_conf; box.classList.toggle('minimizado', Boolean(m)); document.getElementById('m4-min').textContent = m ? '+' : '−'; };
  syncMin4();
  document.getElementById('m4-min').addEventListener('click', (e) => { e.stopPropagation(); const stM = lerJ(sessionStorage, K_MIN, {}); stM.m4_conf = !stM.m4_conf; salJ(sessionStorage, K_MIN, stM); syncMin4(); }, true);
  document.getElementById('m4-x').addEventListener('click', (e) => { e.stopPropagation(); box.style.display = 'none'; }, true);

  const chkBoxEl = document.getElementById('m4-chk-lista'); let ultimoAssinatura = '';
  const salvarMarcacoesAtuais = () => { const marcadas = [...chkBoxEl.querySelectorAll('input.m4-turma-chk:checked')].map((x) => x.dataset.key); salChk(marcadas); const tot = chkBoxEl.querySelectorAll('input.m4-turma-chk').length; document.getElementById('m4-cnt').textContent = marcadas.length + '/' + tot + ' marcadas'; };
  const sincronizarChecklist = () => { const ts = getTurmas(); const sig = ts.map((t) => t.key).join('||'); if (sig === ultimoAssinatura) return; ultimoAssinatura = sig; if (!ts.length) { chkBoxEl.innerHTML = '<span style="color:#64748b;font-size:11px;">Nenhuma turma listada no momento.</span>'; document.getElementById('m4-cnt').textContent = '0/0'; return; } const salvo = lerChk(); const temSalvo = Array.isArray(salvo); chkBoxEl.innerHTML = ''; ts.forEach((t) => { const checked = temSalvo ? salvo.includes(t.key) : true; const lbl = document.createElement('label'); lbl.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11.5px;cursor:pointer;padding:2px 0;border-bottom:1px dashed #e2e8f0;'; lbl.innerHTML = '<input type="checkbox" class="m4-turma-chk" data-key="' + t.key.replace(/"/g, '&quot;') + '" ' + (checked ? 'checked' : '') + ' /><span>' + t.rot + '</span>'; lbl.querySelector('input').addEventListener('change', salvarMarcacoesAtuais); chkBoxEl.appendChild(lbl); }); salvarMarcacoesAtuais(); };
  document.getElementById('m4-all').onclick = () => { chkBoxEl.querySelectorAll('input.m4-turma-chk').forEach((c) => { c.checked = true; }); salvarMarcacoesAtuais(); };
  document.getElementById('m4-none').onclick = () => { chkBoxEl.querySelectorAll('input.m4-turma-chk').forEach((c) => { c.checked = false; }); salvarMarcacoesAtuais(); };
  const obterTurmasMarcadas = () => { const todas = getTurmas(); const keys = new Set([...chkBoxEl.querySelectorAll('input.m4-turma-chk:checked')].map((c) => c.dataset.key)); return todas.filter((t) => keys.has(t.key)); };
  const iniciarFluxo = (modo) => { const sel = obterTurmasMarcadas(); if (!sel.length) { document.getElementById('m4-st').textContent = 'Marque ao menos uma turma após Listar.'; return; } sal({ ativo: true, pausado: false, retornandoNotasParaLista: false, modo, etapa: 'SEL', bim: document.getElementById('cphFuncionalidade_cphCampos_ddlBimestre')?.value || '', turmas: sel, idx: 0, fase: null, faseConcluida: null, proximaFase: 'CONTEUDO', aguardandoVolta: false, executouFaltantesNestaTurma: false, lista: [], esp: Date.now() + 300 }); };
  document.getElementById('m4-conf').onclick = () => iniciarFluxo('NORMAL');
  document.getElementById('m4-pre').onclick = () => iniciarFluxo('PRE_CONSELHO');
  document.getElementById('m4-stop').onclick = () => { const c = ler(); if (c) { const encerrado = { ...c, ativo: false, pausado: false, retornandoNotasParaLista: false }; sal(encerrado); abrirRelatorioFinal(encerrado); } };
  document.getElementById('m4-ver-rel').onclick = () => { const c = ler(); if (c?.lista?.length) abrirRelatorioFinal(c); };

  setInterval(() => {
    sincronizarChecklist();
    const c = ler();
    document.getElementById('m4-inf').textContent = getTurmas().length + ' turma(s) na grade';
    document.getElementById('m4-stop').style.display = c?.ativo ? 'block' : 'none';
    document.getElementById('m4-ver-rel').style.display = (!c?.ativo && c?.lista?.length) ? 'block' : 'none';
    const faseRot = c?.proximaFase || c?.fase || c?.etapa || '';
    document.getElementById('m4-st').textContent = c?.ativo ? (c.pausado ? '[PAUSADO] ' : '[RODANDO] ') + c.modo + ' • ' + (c.idx + 1) + '/' + c.turmas.length + ' (' + faseRot + ')' : (c?.lista?.length ? 'Concluído (' + c.lista.length + ' turma(s))' : 'Pronto (aguardando clique)');
    if (!c?.ativo || c.pausado || emPost() || Date.now() < (c.esp || 0)) return;

    if (c.aguardandoVolta || c.retornandoNotasParaLista) {
      c.aguardandoVolta = false;
      c.retornandoNotasParaLista = false;
      if (c.faseConcluida === 'CONTEUDO') {
        c.proximaFase = 'FREQUENCIA';
        c.etapa = 'ABRIR';
        c.esp = Date.now() + 600;
        sal(c);
        return;
      }
      if (c.faseConcluida === 'FREQUENCIA') {
        c.proximaFase = 'NOTAS';
        c.etapa = 'ABRIR';
        c.esp = Date.now() + 600;
        sal(c);
        return;
      }
      c.faseConcluida = null;
      c.proximaFase = 'CONTEUDO';
      c.idx += 1;
      if (c.idx >= c.turmas.length) {
        const encerrado = { ...c, ativo: false, pausado: false };
        sal(encerrado);
        abrirRelatorioFinal(encerrado);
        return;
      }
      ['cphFuncionalidade_cphCampos_ddlComposicao','cphFuncionalidade_cphCampos_ddlSerie','cphFuncionalidade_cphCampos_ddlTurno','cphFuncionalidade_cphCampos_ddlDisciplina'].forEach((id) => { const s = document.getElementById(id); if (s && !s.disabled) { const z = [...s.options].find((o) => o.value === '0'); if (z) s.value = z.value; } });
      const b = document.getElementById('cphFuncionalidade_cphCampos_ddlBimestre'); if (b && c.bim) dispSel(b, c.bim);
      c.etapa = 'SEL';
      c.esp = Date.now() + 1800;
      sal(c);
      document.getElementById('cphFuncionalidade_btnListar')?.click();
      return;
    }

    const alvo = c.turmas[c.idx];
    if (!alvo) { sal({ ...c, ativo: false }); return; }
    if (c.etapa === 'SEL') { c.etapa = 'ABRIR'; c.esp = Date.now() + 1400; sal(c); acionarSelecaoLinha(alvo); return; }
    if (c.etapa === 'ABRIR') {
      if (!acionarModuloDiario(c)) {
        c.faseConcluida = 'NOTAS';
        c.aguardandoVolta = true;
        c.esp = Date.now() + 500;
        sal(c);
      }
    }
  }, 1000);
})();
