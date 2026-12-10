// ==UserScript==
// @name         SIAP-GO Assistente (Pacote Modular)
// @namespace    siap-go-pacote
// @version      1.0.0
// @description  Carrega os modulos de Planejamento, Conteudos/Frequencia, Notas e Conferencia no SIAP-GO com atualizacao centralizada.
// @author       Hasley Rodrigo Pereira
// @match        *://*.educacao.go.gov.br/*
// @match        *://siap.educacao.go.gov.br/*
// @updateURL    https://raw.githubusercontent.com/fuudigo/kidvampi/main/siap_assistente_goias.user.js
// @downloadURL  https://raw.githubusercontent.com/fuudigo/kidvampi/main/siap_assistente_goias.user.js
// @grant        none
// ==/UserScript==

(() => {
  'use strict';

  const BASE_URL = 'https://raw.githubusercontent.com/fuudigo/kidvampi/main/';
  const MODULOS = [
    '01_planejamento.js',
    '02_conteudos_frequencia.js',
    '03_notas.js',
    '04_conferencia.js'
  ];

  const carregarModulo = async (arquivo) => {
    const url = `${BASE_URL}${arquivo}?v=${Date.now()}`;
    const resp = await fetch(url, { cache: 'no-store' });
    if (!resp.ok) throw new Error(`Falha ao carregar ${arquivo} (${resp.status})`);
    const codigo = await resp.text();
    const fn = new Function(codigo);
    fn();
  };

  (async () => {
    for (const mod of MODULOS) {
      try {
        await carregarModulo(mod);
      } catch (err) {
        console.warn(`[SIAP-GO Pacote] Erro em ${mod}:`, err);
      }
    }
  })();
})();
