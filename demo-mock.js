/* Demonstração estática (GitHub Pages): substitui o backend do Apps Script
   por dados fictícios no navegador. Sem senha, webhook ou dado real. */
(function () {
  'use strict';
  var HOJE = new Date().toISOString().slice(0, 10);
  var MES = HOJE.slice(0, 7);
  function d(dias) { var x = new Date(); x.setDate(x.getDate() + dias); return x.toISOString().slice(0, 10); }
  var SHIFTS = ['Noturno', 'Diurno', 'Misto'];
  var CARGOS = ['Motorista', 'Motorista Sênior', 'Auxiliar de carga', 'Ajudante geral', 'Auxiliar administrativo', 'Administrativo', 'Analista de logística', 'Supervisor de frota', 'Gerente de operações', 'Mecânico', 'Auxiliar de manutenção', 'Atendente', 'Vigia / Porteiro', 'Auxiliar de limpeza'];
  var PRICES = { trucks: [{ name: 'Caminhão Grande', caixas: '36', pct: 0.63 }, { name: 'Caminhão Baú', caixas: '24', pct: 0.54 }, { name: 'Furgões / Vans', caixas: '10', pct: 0.7 }], products: [{ name: 'Acessórios', custo: 120, venda: 200 }, { name: 'Alimentos', custo: 80, venda: 150 }, { name: 'Bebidas', custo: 70, venda: 140 }, { name: 'Eletrônicos', custo: 200, venda: 350 }, { name: 'Frutas', custo: 50, venda: 90 }, { name: 'Medicamentos', custo: 280, venda: 600 }] };
  var veiculos = [
    { id: 'v1', name: 'Caminhão Baú 01', nome: 'Caminhão Baú 01', plate: 'ABC1D23', placa: 'ABC1D23', status: 'Disponível', proxManut: d(18), obs: 'Revisão em dia (demo)', motoristas: ['Carlos Exemplo'], custoMes: 850, custoTotal: 4200, n: 3 },
    { id: 'v2', name: 'Furgão 02', nome: 'Furgão 02', plate: 'DEF4G56', placa: 'DEF4G56', status: 'Em rota', proxManut: d(32), obs: 'Entregas na região metropolitana (demo)', motoristas: ['Maria Exemplo'], custoMes: 620, custoTotal: 3100, n: 2 },
    { id: 'v3', name: 'Caminhão Grande 03', nome: 'Caminhão Grande 03', plate: 'HIJ7K89', placa: 'HIJ7K89', status: 'Manutenção', proxManut: d(2), obs: 'Troca de óleo e freios (demo)', motoristas: [], custoMes: 1450, custoTotal: 6800, n: 4 }
  ];
  var members = [
    { id: 'm1', nome: 'Carlos Exemplo', name: 'Carlos Exemplo', status: 'Motorista', cargo: 'Motorista', turno: 'Diurno', telefone: '(00) 90000-0001', conta: '0001', idPassaporte: '1001', dataAdmissao: '2025-01-10', patente: '', adv: 0, veiculos: [{ name: 'Caminhão Baú 01', plate: 'ABC1D23' }], thumb: '', acesso: { usuario: 'carlos.demo', perfil: 'funcionario', ativo: true }, hist: [] },
    { id: 'm2', nome: 'Maria Exemplo', name: 'Maria Exemplo', status: 'Motorista Sênior', cargo: 'Motorista Sênior', turno: 'Diurno', telefone: '(00) 90000-0002', conta: '0002', idPassaporte: '1002', dataAdmissao: '2024-06-03', patente: '', adv: 0, veiculos: [{ name: 'Furgão 02', plate: 'DEF4G56' }], thumb: '', acesso: { usuario: 'maria.demo', perfil: 'funcionario', ativo: true }, hist: [] },
    { id: 'm3', nome: 'João Exemplo', name: 'João Exemplo', status: 'Auxiliar de carga', cargo: 'Auxiliar de carga', turno: 'Noturno', telefone: '(00) 90000-0003', conta: '0003', idPassaporte: '1003', dataAdmissao: '2025-08-18', patente: '', adv: 0, veiculos: [], thumb: '', acesso: null, hist: [] },
    { id: 'm4', nome: 'Ana Exemplo', name: 'Ana Exemplo', status: 'Gerente de operações', cargo: 'Gerente de operações', turno: 'Misto', telefone: '(00) 90000-0004', conta: '0004', idPassaporte: '1004', dataAdmissao: '2023-03-01', patente: '', adv: 0, veiculos: [], thumb: '', acesso: { usuario: 'ana.demo', perfil: 'admin', ativo: true }, hist: [] }
  ];
  var candidates = [
    { id: 'c1', nome: 'Pedro Candidato', vaga: 'Motorista', turno: 'Diurno', status: 'Novo', criadoEm: d(-1), data: d(-1), nota: 'CNH categoria D (demo)', telefone: '(00) 90000-0010', temCurriculo: false },
    { id: 'c2', nome: 'Luísa Candidata', vaga: 'Auxiliar administrativo', turno: 'Misto', status: 'Entrevista', criadoEm: d(-4), data: d(-4), nota: 'Entrevista agendada (demo)', telefone: '(00) 90000-0011', temCurriculo: true },
    { id: 'c3', nome: 'Rafael Candidato', vaga: 'Ajudante geral', turno: 'Noturno', status: 'Aprovado', criadoEm: d(-9), data: d(-9), nota: 'Documentação pendente (demo)', telefone: '(00) 90000-0012', temCurriculo: true }
  ];
  var empresas = [
    { id: 'e1', nome: 'Cliente Exemplo LTDA', name: 'Cliente Exemplo LTDA', status: 'Ativo', freteEntrega: 350, valorEntrega: 350, entregasMes: 18, recebidoMes: 6300, valor: 1750, valorSemanal: 1750, dia: 6, diaSemana: 6, ultimo: '2026-12-12', total: 7000, historico: [], valorSemanal: 1750, diaRecebimento: 5, ultimoRecebimento: d(-2), totalRecebido: 9660, proximo: d(5), proximoValor: 1750 },
    { id: 'e2', nome: 'Distribuidora Demo SA', name: 'Distribuidora Demo SA', status: 'Ativo', freteEntrega: 280, valorEntrega: 280, entregasMes: 12, recebidoMes: 3360, valor: 1750, valorSemanal: 1750, dia: 6, diaSemana: 6, ultimo: '2026-12-12', total: 7000, historico: [], valorSemanal: 1750, diaRecebimento: 5, ultimoRecebimento: d(-2), totalRecebido: 9660, proximo: d(5), proximoValor: 1750 }
  ];
  var gastos = [
    { id: 'g1', data: d(-1), categoria: 'Combustível', valor: 450, veiculo: 'Caminhão Baú 01', descricao: 'Abastecimento (demo)' },
    { id: 'g2', data: d(-3), categoria: 'Manutenção', valor: 890, veiculo: 'Caminhão Grande 03', descricao: 'Freios (demo)' },
    { id: 'g3', data: d(-5), categoria: 'Pedágio', valor: 132.5, veiculo: 'Furgão 02', descricao: 'Pedágios da semana (demo)' },
    { id: 'g4', data: d(-8), categoria: 'Combustível', valor: 520, veiculo: 'Furgão 02', descricao: 'Abastecimento (demo)' }
  ];
  var entradas = [
    { id: 'en1', data: d(-2), empresa: 'Cliente Exemplo LTDA', valor: 1750, descricao: '5 entregas (demo)' },
    { id: 'en2', data: d(-6), empresa: 'Distribuidora Demo SA', valor: 1120, descricao: '4 entregas (demo)' }
  ];
  var reembolsos = [
    { id: 'r1', membroId: 'm1', nome: 'Carlos Exemplo', categoria: 'Combustível', valor: 120, status: 'Pendente', criadoEm: d(-1), data: d(-1), descricao: 'Combustível em rota (demo)', temFoto: false },
    { id: 'r2', membroId: 'm2', nome: 'Maria Exemplo', categoria: 'Pedágio', valor: 46.8, status: 'Aprovado', criadoEm: d(-4), data: d(-4), descricao: 'Pedágio (demo)', temFoto: false }
  ];
  var ocorrs = [{ id: 'o1', tipo: 'Atraso', titulo: 'Atraso em entrega', descricao: 'Trânsito intenso (demo)', status: 'Aberta', data: d(-1), criadoEm: d(-1), nome: 'Carlos Exemplo' }];
  var solics = [{ id: 's1', tipo: 'Folga', nome: 'João Exemplo', descricao: 'Folga programada (demo)', status: 'Pendente', data: d(5), criadoEm: d(-1) }];
  var avisos = [{ id: 'a1', titulo: 'Reunião de operações', texto: 'Alinhamento semanal da frota (demo).', data: HOJE, criadoEm: HOJE, autor: 'Ana Exemplo' }];
  var log = [{ id: 'l1', data: HOJE, quando: HOJE, acao: 'Demonstração iniciada', quem: 'Sistema', detalhe: 'Dados fictícios carregados no navegador.' }];
  var acessos = members.filter(function (m) { return m.acesso; }).map(function (m) { return { membroId: m.id, nome: m.nome, usuario: m.acesso.usuario, perfil: m.acesso.perfil, ativo: true }; });
  var CATS = ['Combustível', 'Manutenção', 'Pedágio', 'Alimentação', 'Hospedagem', 'Outros'];
  function pub() {
    return { empresa: 'Transportadora Exemplo', nome: 'Transportadora Exemplo', shifts: SHIFTS, cargos: CARGOS, prices: PRICES, veiculos: veiculos, vehicles: veiculos, stats: { veiculos: veiculos.length, motoristas: 2, entregas: 30, empresas: empresas.length }, entregas: 30, motoristas: 2, vagas: CARGOS, demo: true };
  }
  function cfg() {
    var wh = {}; ['rh', 'cur', 'pre', 'emp', 'reemb', 'oco', 'avi', 'log'].forEach(function (k) { wh[k] = { url: '', modo: '', ultimo: null }; });
    return { success: true, webhooks: wh, botOk: false, mencoes: { rh: '', cur: '', reemb: '', oco: '' }, empresaCfg: { nome: 'Transportadora Exemplo', empresa: 'Transportadora Exemplo' }, vehicles: veiculos, veiculos: veiculos, shifts: SHIFTS, cargos: CARGOS, cor: 'azul', adminUser: 'demo', senhaPadrao: false, prices: PRICES, demo: true };
  }
  function semanas() {
    var out = [];
    for (var i = 7; i >= 0; i--) { var ini = d(-7 * i - 6), fim = d(-7 * i); out.push({ ini: ini, fim: fim, label: ini.slice(8) + '/' + ini.slice(5, 7), recebido: 2400 + i * 180, gasto: 1100 + i * 90, recebidoOp: 2400 + i * 180, gastoOp: 1100 + i * 90 }); }
    return out;
  }
  function financeiro() {
    return { success: true, empresas: empresas, gastos: gastos, entradas: entradas, reembolsos: reembolsos, semanas: semanas(), recebidoSemana: 2870, recebidoMes: 9660, recebidoMesOp: 9660, gastoMes: 1992.5, saldoMes: 7667.5, caixa: 25000, aReceber: 1750, empresasAtivas: 2, reembPend: 120, cats: CATS, categorias: CATS, demo: true ,kpis:{esperadoSemana:3150,ativos:2,recebidoSemana:2870,aReceber:1750,gastoSemana:582.5,gastoSemanaOp:582.5,lucroSemana:2287.5,recebidoMes:9660,gastoMes:1992.5,gastoMesOp:1992.5,ajusteMesGasto:0,lucroMes:7667.5},estimativa:{semanasRestantes:2,receitaProjetada:6300,gastoProjetado:1200,lucroProjetado:5100,receitaMesProjetada:15960,gastoMesProjetado:3192.5,lucroMesProjetado:12767.5},catMes:{'Combustível':970,'Manutenção':890,'Pedágio':132.5},caixa:{saldo:25000,entradasMes:9660,saidasMes:1992.5,recebidoMes:9660,gastoMes:1992.5},semanas:semanas().map(function(x,i){return{ini:x.ini,fim:x.fim,label:x.label,recebido:2100+i*120,gasto:380+i*25};}),fin:{kpis:{esperadoSemana:3150,ativos:2,recebidoSemana:2870,aReceber:1750,gastoSemana:582.5,gastoSemanaOp:582.5,lucroSemana:2287.5,recebidoMes:9660,gastoMes:1992.5,gastoMesOp:1992.5,ajusteMesGasto:0,lucroMes:7667.5},estimativa:{semanasRestantes:2,receitaProjetada:6300,gastoProjetado:1200,lucroProjetado:5100},catMes:{'Combustível':970,'Manutenção':890,'Pedágio':132.5},caixa:{saldo:25000,entradasMes:9660,saidasMes:1992.5},semanas:semanas().map(function(x,i){return{ini:x.ini,fim:x.fim,label:x.label,recebido:2100+i*120,gasto:380+i*25};}),empresas:empresas,reembPend:120,aReceber:1750,recebidoSemana:2870,recebidoMes:9660,gastoMes:1992.5,saldoMes:7667.5,caixa:25000,empresasAtivas:2,reembPend:120},financeiro:{kpis:{esperadoSemana:3150,ativos:2,recebidoSemana:2870,aReceber:1750,gastoSemana:582.5,gastoSemanaOp:582.5,lucroSemana:2287.5,recebidoMes:9660,gastoMes:1992.5,gastoMesOp:1992.5,ajusteMesGasto:0,lucroMes:7667.5},estimativa:{semanasRestantes:2,receitaProjetada:6300,gastoProjetado:1200,lucroProjetado:5100},catMes:{'Combustível':970,'Manutenção':890,'Pedágio':132.5},caixa:{saldo:25000,entradasMes:9660,saidasMes:1992.5},semanas:semanas().map(function(x,i){return{ini:x.ini,fim:x.fim,label:x.label,recebido:2100+i*120,gasto:380+i*25};}),empresas:empresas,reembPend:120,aReceber:1750,recebidoSemana:2870,recebidoMes:9660,gastoMes:1992.5,saldoMes:7667.5,caixa:25000,empresasAtivas:2,reembPend:120}};
  }
  function tudo(extra) {
    var base = { success: true, message: 'Demonstração: alteração salva apenas neste navegador.', members: members, candidates: candidates, veiculos: veiculos, vehicles: veiculos, empresas: empresas, gastos: gastos, entradas: entradas, reembolsos: reembolsos, ocorrs: ocorrs, solics: solics, avisos: avisos, acessos: acessos, log: log, demo: true };
    if (extra) Object.keys(extra).forEach(function (k) { base[k] = extra[k]; });
    return base;
  }
  function dispatch(nome, args) {
    args = args || [];
    switch (nome) {
      case 'boot': return { pub: pub(), adm: cfg(), token: 'demo-token', demo: true };
      case 'getPublicConfig': return pub();
      case 'entrar': return { success: true, tipo: 'admin', token: 'demo-token', cfg: cfg(), message: 'Demonstração: acesso liberado sem senha.' };
      case 'getConfig': case 'salvarConfig': return cfg();
      case 'getPainel': return tudo({ areas: ['rh', 'ops', 'fin', 'adm'], alertas: [{ area: 'ops', titulo: 'Manutenção próxima', texto: 'Caminhão Grande 03 entra em manutenção (demo).', nivel: 'aviso' }], solicPend: 1, ocorrAbertas: 1, ausentes: [], frotaManut: [veiculos[2]], recebidoMes: 9660, gastoMes: 1992.5, saldoMes: 7667.5, caixa: 25000, entregasMes: 30, fin: {kpis:{esperadoSemana:3150,ativos:2,recebidoSemana:2870,aReceber:1750,gastoSemana:582.5,gastoSemanaOp:582.5,lucroSemana:2287.5,recebidoMes:9660,gastoMes:1992.5,gastoMesOp:1992.5,ajusteMesGasto:0,lucroMes:7667.5},estimativa:{semanasRestantes:2,receitaProjetada:6300,gastoProjetado:1200,lucroProjetado:5100},catMes:{'Combustível':970,'Manutenção':890,'Pedágio':132.5},caixa:{saldo:25000,entradasMes:9660,saidasMes:1992.5},semanas:semanas().map(function(x,i){return{ini:x.ini,fim:x.fim,label:x.label,recebido:2100+i*120,gasto:380+i*25};}),empresas:empresas,reembPend:120,aReceber:1750, recebidoSemana: 2870, recebidoMes: 9660, gastoMes: 1992.5, saldoMes: 7667.5, caixa: 25000, empresasAtivas: 2, reembPend: 120 } });
      case 'getFrota': return { success: true, veiculos: veiculos, vehicles: veiculos, status: ['Disponível', 'Em rota', 'Manutenção', 'Indisponível'] };
      case 'getMembers': return { success: true, members: members, uso: 12 };
      case 'getCandidates': return { success: true, candidates: candidates };
      case 'getFinanceiro': return financeiro();
      case 'getGastos': return { success: true, gastos: gastos, cats: CATS };
      case 'getCaixa': return { success: true, caixa: 25000, estimativa: { valor: 32667.5, receita: 9660, gasto: 1992.5, saldo: 7667.5 }, hist: [{ data: d(-30), valor: 21000 }, { data: d(-15), valor: 23500 }, { data: HOJE, valor: 25000 }], entradas: entradas, cats: CATS };
      case 'getAnalise': return { success: true, mes: MES, metas: { receita: 15000, gasto: 6000 }, receita: 9660, gastoCat: { 'Combustível': 970, 'Manutenção': 890, 'Pedágio': 132.5 }, veiculos: veiculos.map(function (v) { return { nome: v.name, mes: v.custoMes, total: v.custoTotal, n: v.n }; }), resumoSemVeic: { total: 0, n: 0 }, cats: CATS };
      case 'getLog': return { success: true, log: log };
      case 'getNotificacoes': { var itens = [{ tipo: 'ocorrencia', titulo: 'Ocorrência aberta', det: 'Atraso em entrega (demo)', dest: 'ocorrencias', ts: Date.now() }, { tipo: 'solicitacao', titulo: 'Solicitação pendente', det: 'Folga programada (demo)', dest: 'solicitacoes', ts: Date.now() }]; return { success: true, itens: itens, notificacoes: itens, total: itens.length }; }
      case 'getUso': return { success: true, uso: 12, percentual: 12, bytes: 120000, total: 1000000, arquivaveis: 0, itens: [] };
      case 'getSaude': return { success: true, ok: true, status: 'ok', demo: true, webhooks: {} };
      case 'avisosListar': return { success: true, avisos: avisos };
      case 'ocorrListar': return { success: true, ocorrs: ocorrs, tipos: ['Atraso', 'Avarias', 'Acidente', 'Outros'] };
      case 'reembListar': return { success: true, reembolsos: reembolsos, quem: 'Admin Demo' };
      case 'solicListar': return { success: true, solics: solics };
      case 'listarAcessos': return { success: true, acessos: acessos };
      case 'funcPortal': case 'funcMeus': return { success: true, membro: members[0], member: members[0], reembolsos: reembolsos, solics: solics, avisos: avisos };
      case 'addMember': if (args[1]) { args[1].id = 'm' + Date.now(); members.push(args[1]); } return tudo();
      case 'addCandidate': case 'submitCandidate': if (args[0]) { args[0].id = 'c' + Date.now(); args[0].status = args[0].status || 'Novo'; candidates.unshift(args[0]); } return tudo();
      case 'deleteMember': members = members.filter(function (m) { return m.id !== args[1]; }); return tudo();
      case 'deleteCandidate': candidates = candidates.filter(function (c) { return c.id !== args[1]; }); return tudo();
      case 'gerarContrato': case 'contratoPdf': return { success: true, message: 'Demonstração: nenhum PDF é gerado no site estático.', url: '', pdf: '' };
      case 'testWebhook': return { success: true, message: 'Demonstração: webhooks desativados no site estático.' };
      default: return tudo();
    }
  }
  function runner(ok, fail) {
    return new Proxy({}, {
      get: function (_, prop) {
        if (prop === 'withSuccessHandler') return function (fn) { return runner(fn, fail); };
        if (prop === 'withFailureHandler') return function (fn) { return runner(ok, fn); };
        if (prop === 'withUserObject') return function () { return runner(ok, fail); };
        return function () {
          var args = Array.prototype.slice.call(arguments);
          setTimeout(function () {
            try { var r = dispatch(String(prop), args); if (ok) ok(r); }
            catch (e) { if (fail) fail(e); }
          }, 30);
        };
      }
    });
  }
  window.google = window.google || {};
  window.google.script = { run: runner(null, null), host: { close: function () {}, setHeight: function () {}, setWidth: function () {}, editor: { focus: function () {} } } };
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('div');
    b.textContent = 'Demonstração estática — dados fictícios, sem senha e sem backend. O sistema completo roda no Google Apps Script.';
    b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#0f3d5c;color:#fff;font:13px/1.4 system-ui,sans-serif;text-align:center;padding:7px 12px;box-shadow:0 -2px 10px rgba(0,0,0,.25)';
    document.body.appendChild(b);
  });
})();
