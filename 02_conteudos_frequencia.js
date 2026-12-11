// ==UserScript==
// @name         02 - SIAP GO - Conteudos e Frequencia (v2.1)
// @namespace    siap-go-modular
// @version      2.1
// @description  Executa Conteudos e Frequencia com encadeamento, clique forcado no dia quando as bolinhas ainda nao carregaram e nao intercepta retorno de Notas.
// @match        *://*.educacao.go.gov.br/*
// @match        *://siap.educacao.go.gov.br/*
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  const K_CONF = 'siap_m4_conferencia_v1';
  const K_ENCADEAR = 'siap_m2_encadear_v1';
  const K_EXEC = 'siap_m2_robo_exec_v1';
  const K_FREQ = 'siap_m2_robo_freq_v1';
  const K_MIN = 'siap_mod_min_v1';
  const IDS_DIARIO = {
    anoLetivo: 'cphFuncionalidade_cphCampos_txtAnoLetivo',
    turma: 'cphFuncionalidade_cphCampos_txtTurma',
    bimestre: 'cphFuncionalidade_cphCampos_txtBimestre',
    disciplina: 'cphFuncionalidade_cphCampos_txtDisciplina',
    mesSelect: 'selectMesCalendarioMensal',
    dataSelecionada: 'cphFuncionalidade_cphCampos_txtDataSelecionada',
    lstAulasDia: 'cphFuncionalidade_cphCampos_LstAulasDiaSelecionado',
    btnMaterialApoio: 'cphFuncionalidade_cphCampos_BtnMaterialApoio',
    txtLivre: 'cphFuncionalidade_cphCampos_TxtConteudoLivreExecutado',
    btnFrequencia: 'cphFuncionalidade_cphCampos_BtnFrequencia',
    btnNotas: 'cphFuncionalidade_cphCampos_BtnNotas',
    btnRetornar: 'cphFuncionalidade_btnRetornar',
    btnSalvar: 'cphFuncionalidade_btnAlterar'
  };
  const P = location.pathname.toLowerCase();
  const EH_EXEC = P.includes('conteudoprogramaticoedicao.aspx');
  const EH_FREQ = P.includes('frequenciaalunoedicao.aspx');
  if (!EH_EXEC && !EH_FREQ) return;
  const semAcentos = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const lerJSON = (st, k, d) => { try { const r = st.getItem(k); return r ? JSON.parse(r) : d; } catch { return d; } };
  const salvarJSON = (st, k, v) => { if (v == null) st.removeItem(k); else st.setItem(k, JSON.stringify(v)); };
  const emPostBackAsync = () => { try { return Boolean(window.Sys?.WebForms?.PageRequestManager?.getInstance?.()?.get_isInAsyncPostBack?.()); } catch { return false; } };
  const estaVisivel = (el) => { if (!el) return false; const st = window.getComputedStyle(el); return st.display !== 'none' && st.visibility !== 'hidden' && el.offsetParent !== null; };
  const estaDesabilitado = (el) => !el || el.disabled || el.classList.contains('aspNetDisabled');
  const dispararChangeSelect = (selectEl, valor) => { selectEl.value = valor; if (typeof window.jQuery === 'function') window.jQuery(selectEl).val(valor).trigger('change'); else selectEl.dispatchEvent(new Event('change', { bubbles: true })); };
  const parseRgb = (str) => { const m = (str || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i); return m ? { r: parseInt(m[1], 10), g: parseInt(m[2], 10), b: parseInt(m[3], 10) } : null; };
  const obterMesAnoCalendario = () => {
    const hoje = new Date(); const selMes = document.getElementById(IDS_DIARIO.mesSelect);
    const dataTxt = (document.getElementById(IDS_DIARIO.dataSelecionada)?.value || '').trim();
    const anoTxt = (document.getElementById(IDS_DIARIO.anoLetivo)?.value || '').trim();
    let mes = selMes && selMes.selectedIndex >= 0 ? selMes.selectedIndex + 1 : 0;
    if (!mes && dataTxt.includes('/')) mes = parseInt(dataTxt.split('/')[1], 10) || 0;
    if (!mes) mes = hoje.getMonth() + 1;
    let ano = parseInt(anoTxt, 10) || 0;
    if (!ano && dataTxt.includes('/')) ano = parseInt(dataTxt.split('/')[2], 10) || 0;
    if (!ano) ano = hoje.getFullYear();
    return { mes, ano, nomeMes: selMes && selMes.selectedIndex >= 0 ? selMes.options[selMes.selectedIndex].textContent.trim() : ('Mês ' + mes) };
  };
  const descreverPeriodo = (modoPre) => {
    const { nomeMes, ano } = obterMesAnoCalendario();
    return modoPre ? ('início do ano até ' + nomeMes + '/' + ano) : (nomeMes + '/' + ano);
  };
  const analisarCalendarioDiario = (tipoTela, modoPreConselho = false) => {
    const hoje = new Date(); const anoHoje = hoje.getFullYear(); const mesHoje = hoje.getMonth() + 1; const diaHoje = hoje.getDate();
    const { mes: mesFallback, ano: anoFallback } = obterMesAnoCalendario(); const mapa = new Map();
    [...document.querySelectorAll('td.dialog.letivo')].forEach((td) => { if (!estaVisivel(td)) return; const dia = parseInt((td.textContent || '').trim(), 10); if (!(dia >= 1 && dia <= 31) || mapa.has(dia)) return; let ano = anoFallback, mes = mesFallback; const canonica = (td.getAttribute('data-canonica') || '').trim(); if (/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(canonica)) { const p = canonica.split('/').map((n) => parseInt(n, 10)); ano = p[0]; mes = p[1]; } const rgb = parseRgb(getComputedStyle(td).backgroundColor); const ehVerde = Boolean(rgb && rgb.g > 150 && rgb.g > rgb.r + 40 && rgb.g > rgb.b + 40); let jaLancado = ehVerde; if (tipoTela === 'EXECUCAO' && td.hasAttribute('data-executado')) jaLancado = td.getAttribute('data-executado') === 'True'; const ehFuturo = !modoPreConselho && ((ano > anoHoje) || (ano === anoHoje && mes > mesHoje) || (ano === anoHoje && mes === mesHoje && dia > diaHoje)); const status = jaLancado ? 'LANCADO' : (ehFuturo ? 'FUTURO' : 'FALTANTE'); mapa.set(dia, { dia, td, status }); });
    const todos = [...mapa.values()].sort((a, b) => a.dia - b.dia);
    return { todos, lancados: todos.filter((d) => d.status === 'LANCADO'), faltantes: todos.filter((d) => d.status === 'FALTANTE'), futuros: todos.filter((d) => d.status === 'FUTURO') };
  };
  const encontrarBotaoSalvarDiario = () => { const b = document.getElementById(IDS_DIARIO.btnSalvar); if (b && estaVisivel(b) && !estaDesabilitado(b)) return b; return [...document.querySelectorAll('form input[type="submit"], form button')].find((el) => !el.closest('#siap-aux-box, #siap-pause-float') && estaVisivel(el) && !estaDesabilitado(el) && semAcentos(el.value || el.innerText || '') === 'salvar') || null; };
  const confirmOrig = window.confirm.bind(window);
  window.confirm = (msg) => { const s = lerJSON(sessionStorage, EH_EXEC ? K_EXEC : K_FREQ, null); const c = lerJSON(sessionStorage, K_CONF, null); const enc = lerJSON(sessionStorage, K_ENCADEAR, null); return (s?.ativo || c?.ativo || enc?.ativo) ? true : confirmOrig(msg); };
  const temConteudoRealizado = () => [...document.querySelectorAll('input[id*="GrdConteudoRealizado_Button1"]')].some(estaVisivel);
  const temMaterialRealizado = () => [...document.querySelectorAll('input[id*="GrdMaterialApoioRealizado_BtnRemoverMaterialApoio"]')].some(estaVisivel);
  const obterBotoesExecutarConteudo = () => [...document.querySelectorAll('input[id*="grdPlanejado_Button1"]')].filter((btn) => estaVisivel(btn) && !estaDesabilitado(btn) && /executar/i.test(btn.value || ''));
  const obterBotaoNenhumMaterialApoio = () => { for (const btn of document.querySelectorAll('input[id*="GrdMaterialApoio_BtnMarcarRealizadoMaterialApoio"]')) { const txt = semAcentos(btn.closest('tr')?.innerText || ''); if ((txt.includes('nenhum material de apoio utilizado') || txt.includes('nenhum material')) && estaVisivel(btn) && !estaDesabilitado(btn) && /executar/i.test(btn.value || '')) return btn; } return null; };
  const obterItensAlunosFrequencia = () => { const itens = [...document.querySelectorAll('div.itens > div.item')].filter(estaVisivel); return { todos: itens, ativos: itens.filter((el) => el.getAttribute('data-bloqueado') !== 'True'), bloqueados: itens.filter((el) => el.getAttribute('data-bloqueado') === 'True') }; };
  const temControlesFrequenciaProntos = () => obterItensAlunosFrequencia().ativos.some((item) => [...item.querySelectorAll('.controle')].some((ctrl) => estaVisivel(ctrl) && !estaDesabilitado(ctrl)));
  const garantirTodosAtivosPresentes = () => { let alt = 0; obterItensAlunosFrequencia().ativos.forEach((item) => { [...item.querySelectorAll('.controle')].filter(estaVisivel).forEach((ctrl) => { const sig = semAcentos(ctrl.className + ' ' + (ctrl.title || '') + ' ' + (ctrl.textContent || '')); if (/\b(p|presente|presenca)\b/.test(sig)) return; for (let t = 0; t < 2; t++) { ctrl.click(); alt++; if (/\b(p|presente|presenca)\b/.test(semAcentos(ctrl.className + ' ' + (ctrl.title || '') + ' ' + (ctrl.textContent || '')))) break; } }); }); return alt; };
  const avancarAbaEncadeada = () => { const enc = lerJSON(sessionStorage, K_ENCADEAR, null); if (!enc?.ativo) return false; if (EH_EXEC) { const bf = document.getElementById(IDS_DIARIO.btnFrequencia); if (bf && estaVisivel(bf) && !estaDesabilitado(bf)) { enc.etapa = 'FREQUENCIA'; enc.esp = Date.now() + 1400; salvarJSON(sessionStorage, K_ENCADEAR, enc); bf.click(); return true; } } const bn = document.getElementById(IDS_DIARIO.btnNotas); if (bn && estaVisivel(bn) && !estaDesabilitado(bn)) { salvarJSON(sessionStorage, K_ENCADEAR, null); bn.click(); return true; } salvarJSON(sessionStorage, K_ENCADEAR, null); return false; };
  const avancarConferencia = (statusEtapa) => {
    const c = lerJSON(sessionStorage, K_CONF, null);
    if (!c?.ativo || c.retornandoNotasParaLista) return;
    c.lista = c.lista || [];
    let it = c.lista.find((x) => x.idx === c.idx);
    if (!it) { it = { idx: c.idx, rot: c.turmas?.[c.idx]?.rot || ('Turma ' + (c.idx + 1)), conteudos: '', frequencia: '', notas: '' }; c.lista.push(it); }
    const periodo = descreverPeriodo(c.modo === 'PRE_CONSELHO');
    if (EH_EXEC) it.conteudos = statusEtapa + ' (' + periodo + ')';
    else it.frequencia = statusEtapa + ' (' + periodo + ')';
    if (EH_EXEC) { const bf = document.getElementById(IDS_DIARIO.btnFrequencia); if (bf && estaVisivel(bf) && !estaDesabilitado(bf)) { c.fase = 'FREQUENCIA'; c.esp = Date.now() + 1400; salvarJSON(sessionStorage, K_CONF, c); bf.click(); return; } }
    const bn = document.getElementById(IDS_DIARIO.btnNotas); if (bn && estaVisivel(bn) && !estaDesabilitado(bn)) { c.fase = 'NOTAS'; c.esp = Date.now() + 1400; salvarJSON(sessionStorage, K_CONF, c); bn.click(); return; }
    c.aguardandoVolta = true; c.esp = Date.now() + 1400; salvarJSON(sessionStorage, K_CONF, c); document.getElementById(IDS_DIARIO.btnRetornar)?.click();
  };
  const css = document.createElement('style'); css.textContent = '#siap-aux-box{position:fixed;right:16px;bottom:16px;width:355px;background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;z-index:99999;font-family:system-ui,sans-serif;font-size:12.5px;color:#1e293b;box-shadow:0 8px 24px rgba(15,23,42,.22);} #siap-aux-box.minimizado #m2-corpo{display:none;}'; document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'siap-aux-box'; const hoje = new Date().getDate();
  box.innerHTML = '<div id="m2-hdr" style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;margin:-10px -10px 8px -10px;background:' + (EH_EXEC ? '#0f766e' : '#4338ca') + ';color:#fff;border-radius:9px 9px 0 0;font-weight:700;cursor:move;"><span>2. ' + (EH_EXEC ? 'Conteúdos' : 'Frequência') + ' (v2.1)</span><span style="display:inline-flex;gap:4px;align-items:center;"><button type="button" id="m2-min" title="Minimizar" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(255,255,255,0.18);color:#fff;font-weight:700;cursor:pointer;">−</button><button type="button" id="m2-x" title="Fechar" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(220,38,38,0.88);color:#fff;font-weight:700;cursor:pointer;">×</button></span></div>' +
    '<div id="m2-corpo"><div id="m2-inf" style="font-size:11px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:6px;margin-bottom:6px;"></div><div id="m2-prog" style="display:none;padding:6px;border-radius:6px;background:#eef2ff;color:#1e3a8a;font-weight:600;margin-bottom:6px;"></div><button id="m2-parar" style="display:none;width:100%;padding:6px;margin-bottom:6px;background:#dc2626;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">PARAR</button><div id="m2-cfg" style="display:flex;flex-direction:column;gap:6px;">' + (EH_EXEC ? '<input id="m2-obs" placeholder="Conteúdo livre opcional" style="height:28px;border:1px solid #cbd5e1;border-radius:5px;padding:4px 8px;font-size:12px;"><button id="m2-seq" style="padding:7px;background:#0f766e;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Sequência: Conteúdo ➔ Frequência ➔ Notas</button><button id="m2-falt" style="padding:6px;background:#16a34a;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Só executar faltantes até hoje</button><button id="m2-dia" style="padding:6px;background:#0284c7;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Executar dia selecionado</button>' : '<button id="m2-seq" style="padding:7px;background:#4338ca;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Lançar faltantes e ir p/ Notas ➔</button><button id="m2-prox" style="padding:6px;background:#4f46e5;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Salvar este dia e abrir próximo faltante</button><button id="m2-falt" style="padding:6px;background:#16a34a;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Só lançar faltantes até hoje (100% presença)</button>') + '<div style="display:flex;gap:4px;align-items:center;"><span>Do dia:</span><input id="m2-ini" type="number" min="1" max="31" value="1" style="width:52px;height:26px;"><span>até:</span><input id="m2-fim" type="number" min="1" max="31" value="' + hoje + '" style="width:52px;height:26px;"><button id="m2-lote" style="flex:1;padding:5px;cursor:pointer;">Lançar</button></div></div><div id="m2-st" style="margin-top:6px;font-weight:600;color:#15803d;">Pronto</div></div>';
  document.body.appendChild(box);
  const chM = EH_EXEC ? 'm2_exec' : 'm2_freq';
  const syncM = () => { const m = lerJSON(sessionStorage, K_MIN, {})[chM]; box.classList.toggle('minimizado', Boolean(m)); document.getElementById('m2-min').textContent = m ? '+' : '−'; };
  syncM();
  document.getElementById('m2-min').addEventListener('click', (e) => { e.stopPropagation(); const sM = lerJSON(sessionStorage, K_MIN, {}); sM[chM] = !sM[chM]; salvarJSON(sessionStorage, K_MIN, sM); syncM(); }, true);
  document.getElementById('m2-x').addEventListener('click', (e) => { e.stopPropagation(); box.style.display = 'none'; }, true);
  const kRobo = EH_EXEC ? K_EXEC : K_FREQ;
  const parar = (m, err = false, limparEnc = true) => { salvarJSON(sessionStorage, kRobo, null); if (limparEnc) salvarJSON(sessionStorage, K_ENCADEAR, null); document.getElementById('m2-parar').style.display = 'none'; document.getElementById('m2-prog').style.display = 'none'; document.getElementById('m2-cfg').style.display = 'flex'; const st = document.getElementById('m2-st'); st.style.color = err ? '#b91c1c' : '#15803d'; st.textContent = m; };
  document.getElementById('m2-parar').onclick = () => parar('Interrompido.', true, true);
  const iniciarFila = (dias, modo = 'LOTE', diaUnico = 0) => { salvarJSON(sessionStorage, kRobo, { ativo: true, modo, diaUnico, etapa: modo === 'DIA_ATUAL' ? 'SLOT' : 'DIA', fila: dias, idx: 0, slot: 0, clicC: false, clicM: false, abriuM: false, diaClicado: 0, tentativasBolinhas: 0, salvos: 0, puladas: 0, obs: document.getElementById('m2-obs')?.value.trim() || '', esp: 0, iniT: Date.now() }); };
  document.getElementById('m2-seq').onclick = () => { salvarJSON(sessionStorage, K_ENCADEAR, { ativo: true, etapa: EH_EXEC ? 'CONTEUDO' : 'FREQUENCIA', esp: 0 }); const f = analisarCalendarioDiario(EH_EXEC ? 'EXECUCAO' : 'FREQUENCIA', false).faltantes.map((d) => d.dia); if (!f.length) { avancarAbaEncadeada(); return; } iniciarFila(f, 'LOTE'); };
  document.getElementById('m2-falt').onclick = () => { salvarJSON(sessionStorage, K_ENCADEAR, null); const f = analisarCalendarioDiario(EH_EXEC ? 'EXECUCAO' : 'FREQUENCIA', false).faltantes.map((d) => d.dia); if (!f.length) return parar('Nenhum dia faltante até hoje.'); iniciarFila(f, 'LOTE'); };
  document.getElementById('m2-lote').onclick = () => { salvarJSON(sessionStorage, K_ENCADEAR, null); const i = parseInt(document.getElementById('m2-ini').value, 10) || 1; const f = parseInt(document.getElementById('m2-fim').value, 10) || 31; const dias = analisarCalendarioDiario(EH_EXEC ? 'EXECUCAO' : 'FREQUENCIA', false).todos.filter((d) => d.status !== 'FUTURO' && d.dia >= i && d.dia <= f).map((d) => d.dia); if (!dias.length) return parar('Nenhum dia letivo no intervalo.', true); iniciarFila(dias, 'LOTE'); };
  if (EH_EXEC) document.getElementById('m2-dia').onclick = () => { salvarJSON(sessionStorage, K_ENCADEAR, null); const d = parseInt((document.getElementById(IDS_DIARIO.dataSelecionada)?.value || '').split('/')[0], 10); if (!d) return parar('Selecione um dia.', true); iniciarFila([d], 'DIA_ATUAL', d); };
  if (!EH_EXEC) document.getElementById('m2-prox').onclick = () => { salvarJSON(sessionStorage, K_ENCADEAR, null); const d = parseInt((document.getElementById(IDS_DIARIO.dataSelecionada)?.value || '').split('/')[0], 10); const bs = encontrarBotaoSalvarDiario(); if (!d || !bs) return parar('Dia ou botão Salvar indisponível.', true); salvarJSON(sessionStorage, K_FREQ, { ativo: true, modo: 'SALVAR_PROX', diaAtual: d, salvos: 0, esp: Date.now() + 1400, iniT: Date.now() }); bs.click(); };
  setInterval(() => {
    const c = lerJSON(sessionStorage, K_CONF, null); const enc = lerJSON(sessionStorage, K_ENCADEAR, null);
    if (c?.ativo && c.retornandoNotasParaLista && !emPostBackAsync()) { const ret = document.getElementById(IDS_DIARIO.btnRetornar); if (ret && estaVisivel(ret)) ret.click(); return; }
    const modoPre = Boolean(c?.ativo && c.modo === 'PRE_CONSELHO');
    const cal = analisarCalendarioDiario(EH_EXEC ? 'EXECUCAO' : 'FREQUENCIA', modoPre);
    document.getElementById('m2-inf').textContent = 'Feitos: ' + (cal.lancados.map((d) => d.dia).join(', ') || 'nenhum') + ' | Faltantes: ' + (cal.faltantes.map((d) => d.dia).join(', ') || 'nenhum');
    if (emPostBackAsync()) return;
    let st = lerJSON(sessionStorage, kRobo, null); const faseConf = EH_EXEC ? 'CONTEUDO' : 'FREQUENCIA';
    if (enc?.ativo && enc.etapa === faseConf && !st?.ativo && Date.now() >= (enc.esp || 0)) { const f = cal.faltantes.map((d) => d.dia); if (f.length) { iniciarFila(f, 'LOTE'); return; } avancarAbaEncadeada(); return; }
    if (c?.ativo && !c.pausado && !c.retornandoNotasParaLista && c.fase === faseConf && !st?.ativo && Date.now() >= (c.esp || 0)) { const f = cal.faltantes.map((d) => d.dia); if (f.length) { iniciarFila(f, 'LOTE'); return; } const sm = document.getElementById(IDS_DIARIO.mesSelect); if (modoPre && sm && sm.selectedIndex > 0) { c.esp = Date.now() + 1500; salvarJSON(sessionStorage, K_CONF, c); dispararChangeSelect(sm, sm.options[sm.selectedIndex - 1].value); return; } avancarConferencia('OK'); return; }
    st = lerJSON(sessionStorage, kRobo, null); if (!st?.ativo) return;
    document.getElementById('m2-parar').style.display = 'block'; document.getElementById('m2-prog').style.display = 'block'; document.getElementById('m2-cfg').style.display = 'none';
    document.getElementById('m2-prog').textContent = st.modo === 'SALVAR_PROX' ? ('Salvando dia ' + st.diaAtual + '...') : ('Dia ' + (st.fila?.[st.idx] || '?') + ' (' + (st.idx + 1) + '/' + st.fila.length + ') • Salvos: ' + st.salvos);
    if (Date.now() < (st.esp || 0)) return;
    if (Date.now() - st.iniT > 35000) return parar('Tempo limite atingido.', true, true);
    if (st.modo === 'SALVAR_PROX') { const prox = cal.faltantes.find((d) => d.dia > st.diaAtual) || cal.faltantes[0]; if (prox) (prox.td.querySelector('div') || prox.td).click(); parar(prox ? ('Salvo dia ' + st.diaAtual + ' → aberto dia ' + prox.dia) : ('Salvo dia ' + st.diaAtual)); return; }
    if (st.idx >= st.fila.length) { const tot = st.salvos; parar('Concluído! ' + tot + ' salvo(s).', false, false); if (enc?.ativo && enc.etapa === faseConf) { avancarAbaEncadeada(); return; } if (c?.ativo && c.fase === faseConf) { const sm = document.getElementById(IDS_DIARIO.mesSelect); if (modoPre && sm && sm.selectedIndex > 0) { c.esp = Date.now() + 1500; salvarJSON(sessionStorage, K_CONF, c); dispararChangeSelect(sm, sm.options[sm.selectedIndex - 1].value); } else avancarConferencia('OK (' + tot + ' lançado(s))'); } return; }
    const diaAlvo = st.fila[st.idx]; const dia2 = String(diaAlvo).padStart(2, '0') + '/'; const selD = (document.getElementById(IDS_DIARIO.dataSelecionada)?.value || '').trim();
    const precisaClicarDiaFreq = !EH_EXEC && !temControlesFrequenciaProntos() && st.diaClicado !== diaAlvo;
    if (!selD.startsWith(dia2) || precisaClicarDiaFreq) {
      const cel = cal.todos.find((d) => d.dia === diaAlvo && d.status !== 'FUTURO');
      if (cel) {
        st.diaClicado = diaAlvo;
        st.tentativasBolinhas = 0;
        st.esp = Date.now() + 1400;
        st.iniT = Date.now();
        salvarJSON(sessionStorage, kRobo, st);
        (cel.td.querySelector('div') || cel.td).click();
      } else {
        st.idx++;
        st.diaClicado = 0;
        salvarJSON(sessionStorage, kRobo, st);
      }
      return;
    }
    if (EH_EXEC) {
      const selA = document.getElementById(IDS_DIARIO.lstAulasDia); if (selA && selA.options.length > 0 && st.slot < selA.options.length && selA.selectedIndex !== st.slot) { st.esp = Date.now() + 1200; st.iniT = Date.now(); salvarJSON(sessionStorage, kRobo, st); selA.selectedIndex = st.slot; dispararChangeSelect(selA, selA.value); return; }
      if (!temConteudoRealizado()) { const bc = obterBotoesExecutarConteudo()[0]; if (bc && !st.clicC) { st.clicC = true; st.esp = Date.now() + 1400; st.iniT = Date.now(); salvarJSON(sessionStorage, kRobo, st); bc.click(); return; } }
      if (!temMaterialRealizado()) { const bm = obterBotaoNenhumMaterialApoio(); if (bm && !st.clicM) { st.clicM = true; st.esp = Date.now() + 1400; st.iniT = Date.now(); salvarJSON(sessionStorage, kRobo, st); bm.click(); return; } const bo = document.getElementById(IDS_DIARIO.btnMaterialApoio); if (bo && estaVisivel(bo) && !st.abriuM) { st.abriuM = true; st.esp = Date.now() + 1200; st.iniT = Date.now(); salvarJSON(sessionStorage, kRobo, st); bo.click(); return; } }
      if (st.obs) { const tl = document.getElementById(IDS_DIARIO.txtLivre); if (tl && !tl.value.trim()) { tl.value = st.obs; tl.dispatchEvent(new Event('change', { bubbles: true })); } }
      const bs = encontrarBotaoSalvarDiario();
      if (bs) { st.salvos++; st.slot++; if (!selA || st.slot >= selA.options.length) { st.idx++; st.slot = 0; } st.clicC = false; st.clicM = false; st.abriuM = false; st.esp = Date.now() + 1600; st.iniT = Date.now(); salvarJSON(sessionStorage, kRobo, st); bs.click(); }
      else { st.idx++; st.slot = 0; salvarJSON(sessionStorage, kRobo, st); }
    } else {
      if (!temControlesFrequenciaProntos()) {
        st.tentativasBolinhas = (st.tentativasBolinhas || 0) + 1;
        if (st.tentativasBolinhas <= 8) {
          document.getElementById('m2-prog').textContent = 'Aguardando bolinhas de presença do dia ' + diaAlvo + ' (' + st.tentativasBolinhas + '/8)...';
          st.esp = Date.now() + 700;
          salvarJSON(sessionStorage, kRobo, st);
          return;
        }
        st.idx++;
        st.diaClicado = 0;
        st.tentativasBolinhas = 0;
        salvarJSON(sessionStorage, kRobo, st);
        return;
      }
      garantirTodosAtivosPresentes();
      const bs = encontrarBotaoSalvarDiario();
      if (bs) {
        st.salvos++;
        st.idx++;
        st.diaClicado = 0;
        st.tentativasBolinhas = 0;
        st.esp = Date.now() + 1600;
        st.iniT = Date.now();
        salvarJSON(sessionStorage, kRobo, st);
        bs.click();
      } else {
        st.idx++;
        st.diaClicado = 0;
        salvarJSON(sessionStorage, kRobo, st);
      }
    }
  }, 950);
})();
