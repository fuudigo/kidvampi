// ==UserScript==
// @name         02 - SIAP GO - Conteudos e Frequencia (v2.0 - Painel e Funcoes)
// @namespace    siap-go-modular
// @version      2.0
// @description  Painel flutuante e automacao de Conteudos e Frequencia no SIAP-GO.
// @match        *://*.educacao.go.gov.br/*
// @match        *://siap.educacao.go.gov.br/*
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const K_EXEC = 'siap_aux_robo_execucao';
  const K_FREQ = 'siap_aux_robo_frequencia';
  const K_CONF = 'siap_m4_conferencia_v1';
  const K_MIN = 'siap_mod_min_v1';
  const K_POS = 'siap_mod_pos_v1';

  const P = location.pathname.toLowerCase();
  const EH_EXEC = P.includes('conteudoprogramaticoedicao.aspx');
  const EH_FREQ = P.includes('frequenciaalunoedicao.aspx');
  if (!EH_EXEC && !EH_FREQ) return;

  const IDS = {
    anoLetivo: 'cphFuncionalidade_cphCampos_txtAnoLetivo',
    turma: 'cphFuncionalidade_cphCampos_txtTurma',
    bimestre: 'cphFuncionalidade_cphCampos_txtBimestre',
    mesSelect: 'selectMesCalendarioMensal',
    dataSelecionada: 'cphFuncionalidade_cphCampos_txtDataSelecionada',
    lstAulasDia: 'cphFuncionalidade_cphCampos_LstAulasDiaSelecionado',
    btnMaterialApoio: 'cphFuncionalidade_cphCampos_BtnMaterialApoio',
    txtLivre: 'cphFuncionalidade_cphCampos_TxtConteudoLivreExecutado',
    btnSalvar: 'cphFuncionalidade_btnAlterar'
  };

  const lerJ = (st, k, d) => {
    try {
      const r = st.getItem(k);
      return r ? JSON.parse(r) : d;
    } catch {
      return d;
    }
  };
  const salJ = (st, k, v) => {
    if (v == null) st.removeItem(k);
    else st.setItem(k, JSON.stringify(v));
  };
  const semAc = (s) => (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  const lerE = () => lerJ(sessionStorage, K_EXEC, null);
  const salE = (v) => salJ(sessionStorage, K_EXEC, v);
  const lerF = () => lerJ(sessionStorage, K_FREQ, null);
  const salF = (v) => salJ(sessionStorage, K_FREQ, v);

  const emPost = () => {
    try {
      return Boolean(window.Sys?.WebForms?.PageRequestManager?.getInstance?.()?.get_isInAsyncPostBack?.());
    } catch {
      return false;
    }
  };
  const vis = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
  };
  const desab = (el) => !el || el.disabled || el.classList.contains('aspNetDisabled');
  const dispSel = (sel, val) => {
    sel.value = val;
    if (typeof window.jQuery === 'function') window.jQuery(sel).val(val).trigger('change');
    else sel.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const rgb = (str) => {
    const m = (str || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    return m ? { r: +m[1], g: +m[2], b: +m[3] } : null;
  };

  const cal = (tipo) => {
    const h = new Date();
    const selM = document.getElementById(IDS.mesSelect);
    const dt = (document.getElementById(IDS.dataSelecionada)?.value || '').trim();
    const an = (document.getElementById(IDS.anoLetivo)?.value || '').trim();
    let mes = selM?.selectedIndex >= 0 ? selM.selectedIndex + 1 : (dt.includes('/') ? +dt.split('/')[1] : h.getMonth() + 1);
    let ano = +an || (dt.includes('/') ? +dt.split('/')[2] : h.getFullYear());
    const mp = new Map();
    [...document.querySelectorAll('td.dialog.letivo')].filter(vis).forEach((td) => {
      const dia = parseInt((td.textContent || '').trim(), 10);
      if (!(dia >= 1 && dia <= 31) || mp.has(dia)) return;
      const can = (td.getAttribute('data-canonica') || '').trim();
      if (/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(can)) {
        const p = can.split('/').map(Number);
        ano = p[0];
        mes = p[1];
      }
      const cRgb = rgb(getComputedStyle(td).backgroundColor);
      let lanc = Boolean(cRgb && cRgb.g > 150 && cRgb.g > cRgb.r + 40 && cRgb.g > cRgb.b + 40);
      if (tipo === 'EXEC' && td.hasAttribute('data-executado')) lanc = td.getAttribute('data-executado') === 'True';
      const fut = (ano > h.getFullYear()) ||
        (ano === h.getFullYear() && mes > h.getMonth() + 1) ||
        (ano === h.getFullYear() && mes === h.getMonth() + 1 && dia > h.getDate());
      mp.set(dia, { dia, td, status: lanc ? 'LANCADO' : (fut ? 'FUTURO' : 'FALTANTE') });
    });
    const todos = [...mp.values()].sort((a, b) => a.dia - b.dia);
    return {
      todos,
      lancados: todos.filter((d) => d.status === 'LANCADO'),
      faltantes: todos.filter((d) => d.status === 'FALTANTE'),
      futuros: todos.filter((d) => d.status === 'FUTURO')
    };
  };

  const btnSalvarD = () => {
    const b = document.getElementById(IDS.btnSalvar);
    if (b && vis(b) && !desab(b)) return b;
    return [...document.querySelectorAll('form input[type="submit"], form button')].find(
      (el) => !el.closest('#siap-aux-box, #siap-pause-float') && vis(el) && !desab(el) && semAc(el.value || el.innerText || '') === 'salvar'
    ) || null;
  };

  const voltarConferencia = (pend) => {
    const c = lerJ(sessionStorage, K_CONF, null);
    if (!c?.ativo) return false;
    c.lista = c.lista || [];
    let it = c.lista.find((x) => x.idx === c.idx);
    if (!it) {
      it = { idx: c.idx, rot: c.turmas?.[c.idx]?.rot || ('Turma ' + (c.idx + 1)), conteudos: '', frequencia: '', notas: '' };
      c.lista.push(it);
    }
    if (EH_EXEC) it.conteudos = pend;
    if (EH_FREQ) it.frequencia = pend;
    c.fase = null;
    c.aguardandoVolta = true;
    c.esp = Date.now() + 900;
    salJ(sessionStorage, K_CONF, c);
    const ret = [...document.querySelectorAll('a, input, button')].find(
      (el) => !el.closest('#siap-aux-box, #siap-pause-float') && vis(el) && !desab(el) && /retornar|voltar/i.test(semAc(el.value || el.innerText || el.id || ''))
    );
    if (ret) {
      ret.click();
      return true;
    }
    return false;
  };

  const origConf = window.confirm.bind(window);
  window.confirm = (m) => ((lerE()?.ativo || lerF()?.ativo) ? true : origConf(m));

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
        box.style.left = Math.max(8, Math.min(window.innerWidth - r.width - 8, mv.clientX - ox)) + 'px';
        box.style.top = Math.max(8, Math.min(window.innerHeight - 44, mv.clientY - oy)) + 'px';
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

  const montarPainel = () => {
    if (document.getElementById('siap-aux-box')) return;

    const css = document.createElement('style');
    css.id = 'siap-m2-style';
    css.textContent = `
      #siap-aux-box {
        position: fixed;
        right: 16px;
        bottom: 16px;
        width: 350px;
        background: #fff;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        padding: 10px;
        z-index: 99999;
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 12.5px;
        color: #1e293b;
        box-shadow: 0 8px 24px rgba(15, 23, 42, .22);
        box-sizing: border-box;
      }
      #siap-aux-box * { box-sizing: border-box; }
      #siap-aux-box.minimizado #m2-corpo { display: none; }
      .m2-ajuda {
        display: none;
        font-size: 11px;
        background: #f0fdfa;
        border: 1px solid #99f6e4;
        color: #115e59;
        border-radius: 6px;
        padding: 7px 8px;
        margin-bottom: 6px;
        line-height: 1.4;
      }
    `;
    document.head.appendChild(css);

    const box = document.createElement('div');
    box.id = 'siap-aux-box';
    box.innerHTML =
      '<div id="m2-hdr" style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;margin:-10px -10px 8px -10px;background:' + (EH_EXEC ? '#0f766e' : '#4338ca') + ';color:#fff;border-radius:9px 9px 0 0;font-weight:700;cursor:move;">' +
        '<span>2. ' + (EH_EXEC ? 'Conteúdos' : 'Frequência') + ' (v2.0)</span>' +
        '<span style="display:inline-flex;gap:4px;align-items:center;">' +
          '<button type="button" id="m2-help" title="Ajuda" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(255,255,255,0.22);color:#fff;font-weight:700;cursor:pointer;">?</button>' +
          '<button type="button" id="m2-rst" title="Destravar estado" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(255,255,255,0.18);color:#fff;font-weight:700;cursor:pointer;">↺</button>' +
          '<button type="button" id="m2-min" title="Minimizar" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(255,255,255,0.18);color:#fff;font-weight:700;cursor:pointer;">−</button>' +
          '<button type="button" id="m2-x" title="Fechar" style="width:20px;height:20px;line-height:16px;padding:0;border:1px solid rgba(255,255,255,0.4);border-radius:4px;background:rgba(220,38,38,0.88);color:#fff;font-weight:700;cursor:pointer;">×</button>' +
        '</span>' +
      '</div>' +
      '<div id="m2-corpo">' +
        '<div id="m2-ajuda" class="m2-ajuda"><b>Dicas:</b><br>• Dias futuros ficam bloqueados automaticamente.<br>• Use <b>↺</b> para destravar caso a tela atualize no meio do lote.</div>' +
        '<div id="m2-inf" style="font-size:11px;background:#f1f5f9;padding:6px;border-radius:6px;margin-bottom:6px;"></div>' +
        '<div id="m2-mapa" style="font-size:11px;background:#f8fafc;border:1px solid #e2e8f0;padding:6px;border-radius:6px;margin-bottom:6px;"></div>' +
        (EH_EXEC
          ? '<input id="m2-obs" placeholder="Conteúdo livre opcional" style="width:100%;height:28px;margin-bottom:6px;padding:4px 8px;">' +
            '<button id="m2-falt" style="width:100%;padding:6px;margin-bottom:5px;background:#16a34a;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Executar faltantes até hoje</button>' +
            '<button id="m2-dia" style="width:100%;padding:6px;margin-bottom:5px;background:#0284c7;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Executar dia selecionado</button>'
          : '<button id="m2-dprox" style="width:100%;padding:6px;margin-bottom:5px;background:#4f46e5;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Salvar este dia e abrir próximo faltante</button>' +
            '<button id="m2-falt" style="width:100%;padding:6px;margin-bottom:5px;background:#16a34a;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;">Lançar faltantes até hoje (100% presença)</button>') +
        '<div style="display:flex;gap:5px;align-items:center;margin-bottom:6px;"><span>Do:</span><input id="m2-ini" type="number" min="1" max="31" value="1" style="width:52px;"><span>até:</span><input id="m2-fim" type="number" min="1" max="31" value="' + new Date().getDate() + '" style="width:52px;"><button id="m2-lot" style="flex:1;padding:5px;cursor:pointer;">Lançar</button></div>' +
        '<button id="m2-parar" style="width:100%;padding:6px;background:#dc2626;color:#fff;border:none;border-radius:5px;font-weight:700;cursor:pointer;display:none;">PARAR</button>' +
        '<div id="m2-st" style="margin-top:6px;font-weight:600;color:#15803d;">Pronto</div>' +
      '</div>';

    (document.body || document.documentElement).appendChild(box);

    const pKey = EH_EXEC ? 'm2_exec' : 'm2_freq';
    tornarArrastavel(box, document.getElementById('m2-hdr'), pKey);

    document.getElementById('m2-help').addEventListener('click', (e) => {
      e.stopPropagation();
      const aj = document.getElementById('m2-ajuda');
      if (aj) aj.style.display = aj.style.display === 'block' ? 'none' : 'block';
    }, true);

    document.getElementById('m2-rst').addEventListener('click', (e) => {
      e.stopPropagation();
      salE(null);
      salF(null);
      const st = document.getElementById('m2-st');
      if (st) st.textContent = 'Estado resetado.';
    }, true);

    const syncMin2 = () => {
      const m = lerJ(sessionStorage, K_MIN, {})[pKey];
      box.classList.toggle('minimizado', Boolean(m));
      const bMin = document.getElementById('m2-min');
      if (bMin) bMin.textContent = m ? '+' : '−';
    };
    syncMin2();

    document.getElementById('m2-min').addEventListener('click', (e) => {
      e.stopPropagation();
      const stM = lerJ(sessionStorage, K_MIN, {});
      stM[pKey] = !stM[pKey];
      salJ(sessionStorage, K_MIN, stM);
      syncMin2();
    }, true);

    document.getElementById('m2-x').addEventListener('click', (e) => {
      e.stopPropagation();
      box.style.display = 'none';
    }, true);

    let tratouConf = false;
    const getAtivosFreq = () => [...document.querySelectorAll('div.itens > div.item')].filter((el) => vis(el) && el.getAttribute('data-bloqueado') !== 'True');
    const marcarTodosPresentes = () => {
      let alt = 0;
      getAtivosFreq().forEach((it) => {
        [...it.querySelectorAll('.controle')].filter(vis).forEach((ctrl) => {
          if (/\b(p|presente|presenca)\b/.test(semAc(ctrl.className + ' ' + (ctrl.title || '') + ' ' + (ctrl.textContent || '')))) return;
          ctrl.click();
          alt++;
        });
      });
      return alt;
    };
    const temContReal = () => [...document.querySelectorAll('input[id*="GrdConteudoRealizado_Button1"]')].some(vis);
    const temMatReal = () => [...document.querySelectorAll('input[id*="GrdMaterialApoioRealizado_BtnRemoverMaterialApoio"]')].some(vis);
    const btnNenhumMat = () => {
      for (const b of document.querySelectorAll('input[id*="GrdMaterialApoio_BtnMarcarRealizadoMaterialApoio"]')) {
        if (semAc(b.closest('tr')?.innerText || '').includes('nenhum material') && vis(b) && !desab(b)) return b;
      }
      return null;
    };

    const iniciarLote = (dias, modo) => {
      const obs = document.getElementById('m2-obs')?.value?.trim() || '';
      if (EH_EXEC) salE({ ativo: true, modo, etapa: modo === 'DIA_ATUAL' ? 'SLOT' : 'DIA', dias, iD: 0, iS: 0, cC: false, cM: false, aM: false, ok: 0, pul: 0, obs, esp: 0, t0: Date.now() });
      else salF({ ativo: true, modo: 'LOTE', etapa: 'DIA', dias, iD: 0, ok: 0, esp: 0, t0: Date.now() });
    };

    document.getElementById('m2-falt').onclick = () => {
      const c = cal(EH_EXEC ? 'EXEC' : 'FREQ');
      const stEl = document.getElementById('m2-st');
      if (!c.faltantes.length) {
        if (stEl) stEl.textContent = 'Tudo lançado até hoje!';
        return;
      }
      iniciarLote(c.faltantes.map((d) => d.dia), 'LOTE');
    };

    document.getElementById('m2-lot').onclick = () => {
      const ini = +document.getElementById('m2-ini').value || 1;
      const fim = +document.getElementById('m2-fim').value || 31;
      const dias = cal(EH_EXEC ? 'EXEC' : 'FREQ').todos.filter((d) => d.status !== 'FUTURO' && d.dia >= ini && d.dia <= fim).map((d) => d.dia);
      if (dias.length) iniciarLote(dias, 'LOTE');
    };

    if (EH_EXEC) {
      document.getElementById('m2-dia').onclick = () => {
        const d = parseInt((document.getElementById(IDS.dataSelecionada)?.value || '').split('/')[0], 10);
        if (d) iniciarLote([d], 'DIA_ATUAL');
      };
    }

    if (EH_FREQ) {
      document.getElementById('m2-dprox').onclick = () => {
        const d = parseInt((document.getElementById(IDS.dataSelecionada)?.value || '').split('/')[0], 10);
        const bs = btnSalvarD();
        if (d && bs) {
          salF({ ativo: true, modo: 'SALVAR_PROX', etapa: 'SALVAR_PROX', diaAtual: d, ok: 0, esp: Date.now() + 1400, t0: Date.now() });
          bs.click();
        }
      };
    }

    document.getElementById('m2-parar').onclick = () => {
      salE(null);
      salF(null);
      const stEl = document.getElementById('m2-st');
      if (stEl) stEl.textContent = 'Parado.';
    };

    setInterval(() => {
      if (!document.getElementById('siap-aux-box')) montarPainel();
      const cObj = cal(EH_EXEC ? 'EXEC' : 'FREQ');
      const infEl = document.getElementById('m2-inf');
      const mapaEl = document.getElementById('m2-mapa');
      const pararEl = document.getElementById('m2-parar');
      const stEl = document.getElementById('m2-st');

      if (infEl) {
        infEl.textContent = (document.getElementById(IDS.turma)?.value || '?') + ' (' + (document.getElementById(IDS.bimestre)?.value || '?') + ') • ' + (document.getElementById(IDS.dataSelecionada)?.value || '?');
      }
      if (mapaEl) {
        mapaEl.innerHTML = '<b>Lançados:</b> ' + (cObj.lancados.map((d) => d.dia).join(', ') || 'nenhum') + '<br><b>Faltantes:</b> ' + (cObj.faltantes.map((d) => d.dia).join(', ') || 'nenhum');
      }

      const st = EH_EXEC ? lerE() : lerF();
      const conf = lerJ(sessionStorage, K_CONF, null);
      if (pararEl) pararEl.style.display = st?.ativo ? 'block' : 'none';

      if (conf?.ativo && !conf.pausado && !st?.ativo && conf.fase === (EH_EXEC ? 'CONTEUDO' : 'FREQUENCIA') && Date.now() >= (conf.esp || 0) && !tratouConf) {
        tratouConf = true;
        if (EH_FREQ) marcarTodosPresentes();
        const pend = cObj.faltantes.length ? ('Faltantes: ' + cObj.faltantes.map((d) => d.dia).join(', ')) : 'OK';
        if (voltarConferencia(pend)) return;
      }

      if (!st?.ativo || emPost() || Date.now() < (st.esp || 0)) return;
      if (Date.now() - st.t0 > 26000) {
        salE(null);
        salF(null);
        if (stEl) stEl.textContent = 'Pausado por tempo.';
        return;
      }
      if (EH_FREQ && st.modo === 'SALVAR_PROX') {
        const px = cObj.faltantes.find((d) => d.dia > st.diaAtual) || cObj.faltantes[0];
        salF(null);
        if (px) (px.td.querySelector('div') || px.td).click();
        if (stEl) stEl.textContent = px ? ('Dia ' + st.diaAtual + ' salvo -> dia ' + px.dia) : ('Dia ' + st.diaAtual + ' salvo.');
        return;
      }
      if (st.etapa === 'DIA') {
        if (st.iD >= st.dias.length) {
          salE(null);
          salF(null);
          if (stEl) stEl.textContent = 'Concluído (' + st.ok + ' salvo(s)).';
          return;
        }
        const dAlvo = st.dias[st.iD];
        if ((document.getElementById(IDS.dataSelecionada)?.value || '').trim().startsWith(String(dAlvo).padStart(2, '0') + '/')) {
          st.etapa = EH_EXEC ? 'SLOT' : 'PREENCHER_FREQ';
          st.iS = 0;
          st.t0 = Date.now();
          (EH_EXEC ? salE : salF)(st);
          return;
        }
        const cel = cObj.todos.find((d) => d.dia === dAlvo && d.status !== 'FUTURO');
        if (!cel) {
          st.iD++;
          st.t0 = Date.now();
          (EH_EXEC ? salE : salF)(st);
          return;
        }
        st.esp = Date.now() + 1300;
        st.t0 = Date.now();
        (EH_EXEC ? salE : salF)(st);
        (cel.td.querySelector('div') || cel.td).click();
        return;
      }
      if (EH_FREQ && st.etapa === 'PREENCHER_FREQ') {
        if (!getAtivosFreq().length) {
          salF(null);
          return;
        }
        marcarTodosPresentes();
        const bs = btnSalvarD();
        if (!bs) {
          salF(null);
          return;
        }
        st.ok++;
        st.iD++;
        st.etapa = 'DIA';
        st.esp = Date.now() + 1600;
        st.t0 = Date.now();
        salF(st);
        bs.click();
        return;
      }
      if (EH_EXEC && st.etapa === 'SLOT') {
        const sa = document.getElementById(IDS.lstAulasDia);
        const tot = sa ? sa.options.length : 0;
        if (!tot || st.iS >= tot) {
          if (st.modo === 'DIA_ATUAL') {
            salE(null);
            if (stEl) stEl.textContent = 'Dia concluído (' + st.ok + ').';
          } else {
            st.iD++;
            st.iS = 0;
            st.etapa = 'DIA';
            st.t0 = Date.now();
            salE(st);
          }
          return;
        }
        if (sa.selectedIndex !== st.iS) {
          st.esp = Date.now() + 1200;
          st.t0 = Date.now();
          salE(st);
          sa.selectedIndex = st.iS;
          dispSel(sa, sa.value);
          return;
        }
        st.cC = false;
        st.cM = false;
        st.aM = false;
        st.etapa = (temContReal() && temMatReal()) ? (btnSalvarD() ? 'SALVAR_EXEC' : 'PROX_SLOT') : (temContReal() ? 'MAT' : 'CONT');
        if (st.etapa === 'PROX_SLOT') {
          st.pul++;
          st.iS++;
          st.etapa = 'SLOT';
        }
        st.t0 = Date.now();
        salE(st);
        return;
      }
      if (EH_EXEC && st.etapa === 'CONT') {
        if (temContReal()) {
          st.etapa = 'MAT';
          st.t0 = Date.now();
          salE(st);
          return;
        }
        const bc = [...document.querySelectorAll('input[id*="grdPlanejado_Button1"]')].filter((b) => vis(b) && !desab(b));
        if (!bc.length) {
          st.pul++;
          st.iS++;
          st.etapa = 'SLOT';
          salE(st);
          return;
        }
        st.cC = true;
        st.esp = Date.now() + 1400;
        st.t0 = Date.now();
        salE(st);
        bc[0].click();
        return;
      }
      if (EH_EXEC && st.etapa === 'MAT') {
        if (temMatReal()) {
          if (st.obs) {
            const tl = document.getElementById(IDS.txtLivre);
            if (tl && !tl.value.trim()) {
              tl.value = st.obs;
              tl.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
          st.etapa = 'SALVAR_EXEC';
          st.t0 = Date.now();
          salE(st);
          return;
        }
        const bn = btnNenhumMat();
        if (!bn) {
          const ba = document.getElementById(IDS.btnMaterialApoio);
          if (ba && vis(ba) && !st.aM) {
            st.aM = true;
            st.esp = Date.now() + 1200;
            st.t0 = Date.now();
            salE(st);
            ba.click();
          }
          return;
        }
        st.cM = true;
        st.esp = Date.now() + 1400;
        st.t0 = Date.now();
        salE(st);
        bn.click();
        return;
      }
      if (EH_EXEC && st.etapa === 'SALVAR_EXEC') {
        const bs = btnSalvarD();
        if (!bs) return;
        st.ok++;
        st.iS++;
        st.etapa = 'SLOT';
        st.esp = Date.now() + 1600;
        st.t0 = Date.now();
        salE(st);
        bs.click();
      }
    }, 950);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', montarPainel, { once: true });
  } else {
    montarPainel();
  }
})();
