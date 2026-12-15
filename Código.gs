/**
 * Transportadora Exemplo — Backend
 */

var EMPRESA = 'Transportadora Exemplo';
var DEFAULT_PASSWORD = 'DEFINA_A_SENHA_NAS_PROPRIEDADES_DO_SCRIPT';
var DEFAULT_VEHICLES = [{ id: 'v_0', name: 'Burrito Op. 01', plate: '' }, { id: 'v_1', name: 'Caminhão Baú', plate: '' }];
var DEFAULT_SHIFTS = ['Noturno', 'Diurno', 'Misto / Flexível'];
var DEFAULT_CARGOS = ['Motorista Júnior', 'Motorista', 'Motorista Sênior', 'Auxiliar de carga', 'Ajudante geral', 'Auxiliar administrativo', 'Administrativo', 'Analista de logística', 'Supervisor de frota', 'Gerente de operações', 'Mecânico', 'Auxiliar de manutenção', 'Atendente', 'Vigia / Porteiro', 'Auxiliar de limpeza'];
var CAND_STATUS = ['Novo', 'Em análise', 'Entrevista', 'Aprovado', 'Reprovado', 'Contratado'];
var HOOKS = { rh: 'DISCORD_WEBHOOK_URL', cur: 'CAND_WEBHOOK_URL', pre: 'PRICES_WEBHOOK_URL', emp: 'EMP_WEBHOOK_URL', reemb: 'REEMB_WEBHOOK_URL', oco: 'OCO_WEBHOOK_URL', avi: 'AVISOS_WEBHOOK_URL', log: 'LOG_WEBHOOK_URL', arq: 'ARQUIVO_WEBHOOK_URL' };
var HOOK_NOME = { rh: 'RH', cur: 'Currículos', pre: 'Tabela de preços', emp: 'Empresas e contratos', reemb: 'Reembolsos', oco: 'Ocorrências', avi: 'Avisos e relatórios', log: 'Registro de ações', arq: 'Arquivo (backup de registros antigos)' };
var DEFAULT_PRICES = {"trucks":[{"nome":"Caminhão Grande","caixas":36,"pct":0.63},{"nome":"Caminhão Médio","caixas":24,"pct":0.63},{"nome":"Furgões / Vans","caixas":10,"pct":0.7}],"products":[{"nome":"Acessórios","custo":120,"venda":200},{"nome":"Alimentos","custo":80,"venda":150},{"nome":"Bebidas","custo":70,"venda":140},{"nome":"Eletrônicos","custo":200,"venda":350},{"nome":"Frutas","custo":50,"venda":90},{"nome":"Medicamentos","custo":350,"venda":600}]};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle(EMPRESA)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ==================== HELPERS ==================== */
function P_() { return PropertiesService.getScriptProperties(); }
// Credencial da diretoria: "usuario\nsenha" quando há usuário definido, ou só a senha (modo antigo).
function credAdmin_() {
  var pw = P_().getProperty('ADMIN_PASSWORD') || DEFAULT_PASSWORD, u = (P_().getProperty('ADMIN_USER') || '').toLowerCase();
  return u ? u + '\n' + pw : pw;
}
function ok_(s) {
  var c = CacheService.getScriptCache(), user = (P_().getProperty('ADMIN_USER') || 'legacy').toLowerCase();
  var key = 'fails:admin:' + user, n = Number(c.get(key)) || 0;
  if (n >= 8) return false;
  var bom = String(s) === credAdmin_();
  if (bom) c.remove(key); else c.put(key, String(n + 1), 600);
  return bom;
}
function json_(k, fb) { var r = P_().getProperty(k); if (!r) return fb; try { return JSON.parse(r); } catch (e) { return fb; } }
function cut_(t, max) { t = String(t == null ? '' : t).trim(); return t.length > max ? t.substring(0, max - 1) + '…' : t; }
function hookOk_(u) { return /^https:\/\/(canary\.|ptb\.)?(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+/.test(u); }
function hookBase_(k) { return (P_().getProperty(k) || '').split('?')[0].replace(/\/+$/, ''); }
function fmtData_(i) { var m = String(i || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(i || ''); }
function agora_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'); }
function num_(x, max) { x = Number(String(x).replace(',', '.')); return isFinite(x) && x >= 0 ? Math.min(x, max) : 0; }
function rate_() { var c = CacheService.getScriptCache(), n = Number(c.get('rate')) || 0; if (n >= 40) return false; c.put('rate', String(n + 1), 60); return true; }
var _VC = null;
function vehicles_() {
  if (_VC) return _VC;
  var all = P_().getProperties(), ks = Object.keys(all).filter(function (k) { return /^V_\d{4,}$/.test(k); }).sort(), l = [];
  if (ks.length) {
    ks.forEach(function (k) { try { var v = JSON.parse(all[k]); if (v && v.name) l.push(v); } catch (e) {} });
  } else {
    try { var legacy = all['VEHICLES_CONFIG']; l = legacy != null ? (JSON.parse(legacy) || []) : DEFAULT_VEHICLES.slice(); }
    catch (e) { l = DEFAULT_VEHICLES.slice(); }
  }
  var seen = {};
  _VC = l.map(function (v, i) {
    var id = String(v.id || ('v_' + i)); if (seen[id]) id += '_' + i; seen[id] = true;
    return { id: id, name: cut_(v.name, 60), plate: cut_(v.plate || '', 12).toUpperCase(),
      status: v.status || 'Disponível', proxManut: v.proxManut || '', obs: cut_(v.obs || '', 200) };
  }).filter(function (v) { return !!v.name; });
  return _VC;
}
function gravaVeiculos_(l) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var p = P_(), all = p.getProperties(), novo = {};
    l.forEach(function (v, i) { novo['V_' + ('0000' + i).slice(-4)] = JSON.stringify(v); });
    Object.keys(all).forEach(function (k) { if (/^V_\d{4,}$/.test(k) && !(k in novo)) p.deleteProperty(k); });
    if (Object.keys(novo).length) p.setProperties(novo, false);
    p.deleteProperty('VEHICLES_CONFIG'); _VC = null;
    if (vehicles_().length !== l.length) throw new Error('A frota não foi gravada integralmente. Tente novamente.');
  } finally { lock.releaseLock(); }
}
function cargos_() {
  var l = json_('CARGOS_CONFIG', DEFAULT_CARGOS);
  if (!(l instanceof Array)) l = DEFAULT_CARGOS.slice();
  var i = l.indexOf('Estagiário');
  if (i >= 0) l.splice(i, 1, 'Motorista Júnior');
  if (l.indexOf('Motorista Júnior') < 0) l.unshift('Motorista Júnior');
  var unicos = [];
  l.forEach(function (x) { x = cut_(x, 40); if (x && unicos.indexOf(x) < 0) unicos.push(x); });
  if (JSON.stringify(unicos) !== JSON.stringify(l)) P_().setProperty('CARGOS_CONFIG', JSON.stringify(unicos));
  return unicos;
}
function placaDe_(nome) { var l = vehicles_(); for (var i = 0; i < l.length; i++) if (l[i].name === nome) return l[i].plate || ''; return ''; }
function veicComPlaca_(nome) {
  nome = cut_(nome, 60);
  if (!nome) return '';
  var pl = placaDe_(nome);
  return pl ? nome + ' (' + pl + ')' : nome;
}
function cget_(k) { var c = CacheService.getScriptCache(), n = Number(c.get(k + ':n')); if (!n) return null; var ks = [], i; for (i = 0; i < n; i++) ks.push(k + ':' + i); var m = c.getAll(ks), s = ''; for (i = 0; i < ks.length; i++) { if (m[ks[i]] == null) return null; s += m[ks[i]]; } try { return JSON.parse(s); } catch (e) { return null; } }
function cput_(k, o, ttl) { try { var s = JSON.stringify(o), SZ = 30000, n = Math.ceil(s.length / SZ), parts = {}; for (var i = 0; i < n; i++) parts[k + ':' + i] = s.substr(i * SZ, SZ); parts[k + ':n'] = String(n); CacheService.getScriptCache().putAll(parts, ttl || 90); } catch (e) {} }
function inv_() { try { CacheService.getScriptCache().removeAll(['pub:n', 'painel:n', 'fin:n', 'cand:n', 'mem:n']); } catch (e) {} }
var NAO_ = { success: false, error: 'Senha de administrador incorreta.', message: 'Senha incorreta.' };

/* ==================== DISCORD API ==================== */
function dc_(url, method, body, headers) {
  var r;
  for (var i = 0; i < 3; i++) {
    var o = { method: method, muteHttpExceptions: true };
    if (body !== undefined && body !== null) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
    if (headers) o.headers = headers;
    r = UrlFetchApp.fetch(url, o);
    if (r.getResponseCode() !== 429) return r;
    var w = 3; try { w = Math.min(5, Number(JSON.parse(r.getContentText()).retry_after) || 3); } catch (e) {}
    Utilities.sleep(w * 1000 + 500);
  }
  return r;
}
function fetchDiscordRetry_(url, opts) {
  var r;
  for (var i = 0; i < 3; i++) {
    r = UrlFetchApp.fetch(url, opts);
    if (r.getResponseCode() !== 429) return r;
    var espera = 2;
    try { espera = Math.min(5, Math.max(1, Number(JSON.parse(r.getContentText()).retry_after) || 2)); } catch (e) {}
    Utilities.sleep(espera * 1000 + 250);
  }
  return r;
}
function errCode_(r) { try { return JSON.parse(r.getContentText()).code || 0; } catch (e) { return 0; } }
function errTxt_(r) { var m = ''; try { m = JSON.parse(r.getContentText()).message || ''; } catch (e) { m = cut_(r.getContentText(), 120); } return 'Discord ' + r.getResponseCode() + (m ? ': ' + m : ''); }
function nota_(chave, ok, txt) { try { P_().setProperty('WH_' + chave, JSON.stringify({ ok: ok, t: agora_(), m: cut_(txt, 200) })); } catch (e) {} }

function postar_(emb, rec, chave) {
  var b = hookBase_(chave), embs = emb instanceof Array ? emb : [emb];
  if (!b) return { msgId: rec.msgId || '', threadId: rec.threadId || '', erro: 'Webhook não configurado.' };
  try {
    if (rec.msgId) {
      var r = dc_(b + '/messages/' + rec.msgId + (rec.threadId ? '?thread_id=' + rec.threadId : ''), 'patch', { embeds: embs });
      var c = r.getResponseCode();
      if (c === 200) { nota_(chave, true, 'Registro editado.'); return { msgId: rec.msgId, threadId: rec.threadId || '' }; }
      if (c !== 404) { nota_(chave, false, errTxt_(r)); return { msgId: rec.msgId, threadId: rec.threadId || '', erro: errTxt_(r) }; }
    }
    var modo = P_().getProperty('WHMODE_' + chave) || 'forum', ordem = modo === 'forum' ? ['forum', 'canal'] : ['canal', 'forum'], ult = null;
    for (var i = 0; i < 2; i++) {
      var m = ordem[i], body = { embeds: embs };
      if (m === 'forum') body.thread_name = cut_(rec.threadName || embs[0].title || 'Registro', 100);
      var mn = rec.aviso ? mencao_(chave, rec.aviso) : null; if (mn) { body.content = mn.content; body.allowed_mentions = mn.allowed_mentions; }
      var r2 = dc_(b + '?wait=true', 'post', body), c2 = r2.getResponseCode();
      if (c2 < 300) {
        var j = {}; try { j = JSON.parse(r2.getContentText()); } catch (e) {}
        P_().setProperty('WHMODE_' + chave, m); nota_(chave, true, m === 'forum' ? 'Tópico criado.' : 'Mensagem criada.');
        return { msgId: j.id || '', threadId: m === 'forum' ? (j.channel_id || j.id || '') : '' };
      }
      var code = errCode_(r2); ult = r2;
      if ((m === 'forum' && code === 220003) || (m === 'canal' && code === 220001)) continue;
      break;
    }
    nota_(chave, false, errTxt_(ult));
    return { msgId: '', threadId: '', erro: errTxt_(ult) };
  } catch (e) { nota_(chave, false, String(e)); return { msgId: rec.msgId || '', threadId: rec.threadId || '', erro: 'Exceção: ' + e }; }
}
function mencao_(chave, txt) { var id = P_().getProperty('MENCAO_' + chave); if (!id || !/^\d{15,22}$/.test(id)) return null; return { content: '<@&' + id + '> ' + txt, allowed_mentions: { roles: [id] } }; }
function desarquivar_(threadId) { var tk = P_().getProperty('BOT_TOKEN'); if (!tk || !threadId) return false; try { return dc_('https://discord.com/api/v10/channels/' + threadId, 'patch', { archived: false }, { Authorization: 'Bot ' + tk }).getResponseCode() === 200; } catch (e) { return false; } }
// Envia o aviso de ATUALIZAÇÃO. Devolve '' se deu certo ou o texto do erro (que aparece na tela e em Configurações > Discord).
function evento_(chave, threadId, emb) {
  var b = hookBase_(chave); if (!b) return 'Webhook não configurado.';
  var url = b + (threadId ? '?thread_id=' + threadId : ''), body = { embeds: [emb], allowed_mentions: { parse: [] } }, r = null, desarq = false;
  try {
    Utilities.sleep(600); // respiro após a edição da ficha, evita o limite de envios (429) do Discord
    for (var i = 0; i < 3; i++) {
      r = dc_(url, 'post', body);
      var c = r.getResponseCode();
      if (c < 300) return '';
      if (threadId && !desarq && /archiv/i.test(r.getContentText())) { desarq = true; if (desarquivar_(threadId)) continue; }
      if (c >= 500) { Utilities.sleep(1200); continue; }
      break;
    }
    var e = errTxt_(r); nota_(chave, false, 'Aviso de atualização: ' + e); return e;
  } catch (x) { nota_(chave, false, 'Aviso de atualização: ' + x); return 'Exceção: ' + x; }
}
function apagarMsg_(chave, msgId, threadId) { var b = hookBase_(chave); if (!b || !msgId) return; try { dc_(b + '/messages/' + msgId + (threadId ? '?thread_id=' + threadId : ''), 'delete'); } catch (e) {} }
function renomear_(threadId, nome) { var tk = P_().getProperty('BOT_TOKEN'); if (!tk || !threadId) return false; try { return dc_('https://discord.com/api/v10/channels/' + threadId, 'patch', { name: cut_(nome, 100) }, { Authorization: 'Bot ' + tk }).getResponseCode() === 200; } catch (e) { return false; } }
function apagarTopico_(threadId) { var tk = P_().getProperty('BOT_TOKEN'); if (!tk || !threadId) return false; try { var c = dc_('https://discord.com/api/v10/channels/' + threadId, 'delete', null, { Authorization: 'Bot ' + tk }).getResponseCode(); return c === 200 || c === 204 || c === 404; } catch (e) { return false; } }

/* ==================== CONFIGURAÇÃO ==================== */
function getPublicConfig() { var c = cget_('pub'); if (c) return c; c = pubCalc_(); cput_('pub', c, 120); return c; }
function boot(sessao) {
  var r = { pub: getPublicConfig(), adm: null, token: '' };
  if (sessao) {
    var s = lerSessao_(sessao), token = sessao;
    if (!s && typeof sessao === 'string' && sessao.indexOf('TSP1_') !== 0 && ok_(sessao)) token = criarSessao_('admin', P_().getProperty('ADMIN_USER') || '', '', '', true);
    s = lerSessao_(token);
    if (s && s.tipo === 'admin') { var g = getConfig({ token: token }); if (g.success) { r.adm = g; r.token = token; } }
  }
  return r;
}
function pubCalc_() {
  var all = P_().getProperties(), ent = 0, mot = 0, v = vehicles_();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('E_') === 0) { try { if (JSON.parse(all[k]).status === 'Ativo') ent++; } catch (e) {} }
    else if (k.indexOf('M_') === 0) { try { var m = JSON.parse(all[k]); if (m.status !== 'Demitido' && (/^Motorista/i.test(m.status) || /^Estagi/i.test(m.status))) mot++; } catch (e) {} }
  });
  return { empresa: EMPRESA, vehicles: v.map(function (x) { return { id: x.id, name: x.name, plate: x.plate || '' }; }), shifts: json_('SHIFTS_CONFIG', DEFAULT_SHIFTS),
    cargos: cargos_(), cor: P_().getProperty('TEMA_COR') || 'azul', stats: { contratos: ent, motoristas: mot, frota: v.length } };
}
function getConfig(senha) {
  if (!okP_(senha, 'adm')) return NAO_;
  var p = P_(), c = getPublicConfig(), wh = {};
  Object.keys(HOOKS).forEach(function (k) { var ch = HOOKS[k]; wh[k] = { url: p.getProperty(ch) || '', modo: p.getProperty('WHMODE_' + ch) || '', ultimo: json_('WH_' + ch, null) }; });
  return { success: true, webhooks: wh, botOk: !!p.getProperty('BOT_TOKEN'), mencoes: { rh: p.getProperty('MENCAO_' + HOOKS.rh) || '', cur: p.getProperty('MENCAO_' + HOOKS.cur) || '', reemb: p.getProperty('MENCAO_' + HOOKS.reemb) || '', oco: p.getProperty('MENCAO_' + HOOKS.oco) || '' }, empresaCfg: cfgEmpresa_(), vehicles: vehicles_(), shifts: c.shifts, cargos: c.cargos,
    cor: p.getProperty('TEMA_COR') || 'azul', adminUser: p.getProperty('ADMIN_USER') || '', senhaPadrao: !p.getProperty('ADMIN_PASSWORD'), prices: normPrices_(json_('PRICES_CONFIG', DEFAULT_PRICES)) };
}
function salvarConfig_i_(senha, o) {
  try {
    if (!okP_(senha, 'adm')) return NAO_;
    var p = P_(); o = o || {}; inv_();
    if (o.webhooks) { for (var k in o.webhooks) { var ch = HOOKS[k]; if (!ch) continue; var v = String(o.webhooks[k] || '').trim(); if (v && !hookOk_(v)) return { success: false, message: 'URL inválida no webhook de ' + HOOK_NOME[k] + '.' }; if (v !== (p.getProperty(ch) || '')) { p.setProperty(ch, v); p.deleteProperty('WHMODE_' + ch); p.deleteProperty('WH_' + ch); if (k === 'pre') { p.deleteProperty('PRICES_MSGS'); } if (k === 'log') p.deleteProperty('LOG_TID'); } } }
    if (o.mencoes) { for (var mk in o.mencoes) { var mch = HOOKS[mk]; if (!mch || mk === 'pre' || mk === 'emp') continue; var mv = String(o.mencoes[mk] || '').trim(); if (mv && !/^\d{15,22}$/.test(mv)) return { success: false, message: 'ID de cargo inválido.' }; if (mv) p.setProperty('MENCAO_' + mch, mv); else p.deleteProperty('MENCAO_' + mch); } }
    if (o.cor !== undefined) { if (['azul', 'vermelho', 'amarelo', 'verde', 'roxo', 'laranja'].indexOf(o.cor) < 0) return { success: false, message: 'Cor inválida.' }; p.setProperty('TEMA_COR', o.cor); }
    if (o.novoUsuario !== undefined) {
      var nu = String(o.novoUsuario).trim().toLowerCase();
      if (!userOk_(nu)) return { success: false, message: 'Usuário da diretoria: 3 a 30 caracteres (letras minúsculas, números, ponto, hífen ou _).' };
      if (p.getProperty('U_' + nu)) return { success: false, message: 'Esse usuário já é de um funcionário.' };
      p.setProperty('ADMIN_USER', nu); revogarSessoes_('admin', null, senha && senha.token ? senha.token : '');
    }
    if (o.ceo !== undefined) p.setProperty('CEO_NOME', cut_(o.ceo, 80));
    if (o.ceoId !== undefined) p.setProperty('CEO_ID', cut_(o.ceoId, 40));
    if (o.removerBot) p.deleteProperty('BOT_TOKEN');
    if (o.bot && String(o.bot).trim()) p.setProperty('BOT_TOKEN', String(o.bot).trim().replace(/^Bot\s+/i, ''));
    if (o.novaSenha) { var s = String(o.novaSenha).trim(); if (s.length < 8) return { success: false, message: 'A nova senha precisa de ao menos 8 caracteres.' }; p.setProperty('ADMIN_PASSWORD', s); revogarSessoes_('admin', null, senha && senha.token ? senha.token : ''); }
    if (o.vehicles instanceof Array) {
      var antV = vehicles_(), vs = [], nomes = {}, placas = {};
      if (!o.vehicles.length && antV.length) return { success: false, message: 'A lista da frota chegou vazia. Nada foi apagado; recarregue a tela e tente novamente.' };
      if (o.vehicles.length > 100) return { success: false, message: 'O limite é de 100 veículos.' };
      o.vehicles.forEach(function (x) {
        x = x || {}; var n = cut_(x.name, 60), pl = cut_(x.plate, 12).toUpperCase();
        if (!n) throw new Error('Todo veículo precisa ter um nome.');
        var nk = n.toLowerCase(), pk = pl.replace(/[^A-Z0-9]/g, '');
        if (nomes[nk]) throw new Error('Veículo duplicado: ' + n + '.');
        if (pk && placas[pk]) throw new Error('Placa duplicada: ' + pl + '.');
        nomes[nk] = true; if (pk) placas[pk] = true;
        var ex = antV.filter(function (y) { return y.id === x.id || y.name.toLowerCase() === nk; })[0] || {};
        vs.push({ id: ex.id || String(x.id || ('v_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12))),
          name: n, plate: pl, status: ex.status || 'Disponível', proxManut: ex.proxManut || '', obs: ex.obs || '' });
      });
      gravaVeiculos_(vs);
    }
    if (o.shifts) p.setProperty('SHIFTS_CONFIG', JSON.stringify(o.shifts.map(function (x) { return cut_(x, 40); }).filter(String)));
    if (o.cargos) { var cs = []; o.cargos.forEach(function (x) { x = cut_(x, 40); if (x && x !== 'Demitido' && cs.indexOf(x) < 0) cs.push(x); }); if (!cs.length) return { success: false, message: 'Informe ao menos um cargo.' }; p.setProperty('CARGOS_CONFIG', JSON.stringify(cs)); }
    inv_();
    return { success: true, message: 'Configurações salvas.' };
  } catch (e) { return { success: false, message: 'Erro ao salvar: ' + e }; }
}
function testarWebhookUnico(senha, k) {
  if (!okP_(senha, 'adm')) return NAO_;
  var ch = HOOKS[k]; if (!ch) return { success: false, message: 'Webhook desconhecido.' };
  if (!hookBase_(ch)) return { success: false, message: 'Webhook de ' + HOOK_NOME[k] + ' não configurado.' };
  var emb = { author: { name: EMPRESA.toUpperCase() + ' · TESTE' }, title: 'Teste de conexão', description: 'Mensagem de teste. Pode ser apagada.', color: 3447003, timestamp: new Date().toISOString() };
  var r = postar_(emb, { msgId: '', threadId: '', threadName: 'Teste de conexão' }, ch);
  if (r.erro) return { success: false, message: HOOK_NOME[k] + ': ' + r.erro };
  var modo = P_().getProperty('WHMODE_' + ch);
  apagarMsg_(ch, r.msgId, r.threadId);
  return { success: true, message: HOOK_NOME[k] + ': funcionando (canal ' + (modo === 'forum' ? 'de fórum, cria tópicos' : 'de texto comum') + ').' };
}

/* ==================== FICHAS RH ==================== */
var RE_IMG = /^data:image\/(png|jpe?g|webp);base64,(.+)$/;
function statusOk_(s) { return s === 'Demitido' || s === 'Estagiário' || s === 'Motorista' || cargos_().indexOf(s) >= 0; }
function corM_(s) { return s === 'Demitido' ? 9807270 : (/^Estagi/i.test(s) || /^Motorista Júnior$/i.test(s)) ? 3447003 : 3066993; }
function titulo_(m) { var base = m.nome + ' - ' + m.idPassaporte; if (!P_().getProperty('BOT_TOKEN')) return cut_(base, 100); var t = m.status === 'Demitido' ? 'DEMITIDO' : m.adv >= 2 ? '2° ADVERTÊNCIA' : m.adv === 1 ? 'ADVERTÊNCIA' : String(m.status).toUpperCase(); return cut_('[' + t + '] ' + base, 100); }
// Data de entrada fixa (não muda sozinha como o "tempo de casa"), com o dia da semana
function entradaTxt_(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return ''; var d = new Date(+m[1], +m[2] - 1, +m[3]); return m[3] + '/' + m[2] + '/' + m[1] + ' (' + DIAS_SEM[d.getDay()].replace('-feira', '').toLowerCase() + ')'; }
function embed_(m, editada) {
  var v = function (x, fb) { return cut_(x, 1000) || fb; }, dem = m.status === 'Demitido', cargo = dem ? (m.ultimoCargo || m.cargo || '—') : m.status, entrada = entradaTxt_(m.dataAdmissao);
  var veic = (m.veiculos || []).length ? m.veiculos.map(function (x) { var pl = placaDe_(x.name) || x.plate; return '• ' + x.name + (pl ? ' — placa ' + pl : ''); }).join('\n') : 'Nenhum veículo designado';
  var adv = !m.adv ? 'Nenhuma' : m.adv === 1 ? '**1ª ativa**' : '**2ª ativa**';
  var cnh = m.cnhRegularizada ? 'Regularizada' + (m.cnhValidade ? ' · até ' + fmtData_(m.cnhValidade) : '') : '**Pendente**';
  var f = [
    { name: 'ID / Passaporte', value: v(m.idPassaporte, '—'), inline: true }, { name: 'Entrou em', value: v(entrada, '—'), inline: true }, { name: 'Turno', value: v(m.turno, '—'), inline: true },
    { name: 'Contato / Discord', value: v(m.telefone, '—'), inline: true }, { name: 'Patente', value: v(m.patente, '—'), inline: true }, { name: 'Conta bancária', value: v(m.conta, '—'), inline: true },
    { name: 'CNH', value: cnh, inline: true }, { name: 'Advertências', value: adv, inline: true },
    { name: 'Veículos designados', value: v(veic, '—'), inline: false },
    { name: 'Acidentes com a frota', value: v(m.acidentes, 'Nenhum registro'), inline: false }, { name: 'Anotações do RH', value: v(m.anotacoes, 'Sem observações'), inline: false }];
  if (m.hist && m.hist.length) f.push({ name: 'Histórico recente', value: v(m.hist.slice(0, 3).map(function (h) { return '`' + h + '`'; }).join('\n'), '—'), inline: false });
  return { author: autor_('GESTÃO DE PESSOAL'), title: 'Ficha funcional — ' + m.nome, color: corM_(m.status), description: '**' + String(cargo).toUpperCase() + '** · ' + (dem ? 'Desligado' : 'Ativo'), fields: f,
    footer: { text: EMPRESA + ' | Gestão de Pessoal' + (m.criadoEm ? ' · criada em ' + dh_(m.criadoEm) : '') + (editada ? ' · atualizada em ' + agora_() : '') }, timestamp: new Date().toISOString() };
}
function enviar_(m, foto, editar, ant) {
  var match = String(foto || '').match(RE_IMG);
  if (!match && m.fotoTipo === 'anexo' && !editar) { match = String(P_().getProperty('P_' + m.id) || '').match(RE_IMG); if (!match) m.fotoTipo = 'nenhuma'; }
  var emb = embed_(m, editar), body = { embeds: [emb] }, opts = { method: editar ? 'patch' : 'post', muteHttpExceptions: true };
  if (!editar) { body.thread_name = titulo_(m); var mn = mencao_(HOOKS.rh, 'Nova ficha: ' + m.nome + ' (' + m.status + ')'); if (mn) { body.content = mn.content; body.allowed_mentions = mn.allowed_mentions; } }
  if (match) { m.fotoTipo = 'anexo'; emb.thumbnail = { url: 'attachment://foto.jpg' }; if (editar) body.attachments = [{ id: 0, filename: 'foto.jpg' }]; opts.payload = { payload_json: JSON.stringify(body), 'files[0]': Utilities.newBlob(Utilities.base64Decode(match[2]), 'image/jpeg', 'foto.jpg') }; } else { if (m.fotoTipo === 'anexo') emb.thumbnail = { url: 'attachment://foto.jpg' }; else if (/^https?:\/\//.test(m.fotoUrl || '')) emb.thumbnail = { url: m.fotoUrl }; if (editar && ant === 'anexo' && m.fotoTipo !== 'anexo') body.attachments = []; opts.contentType = 'application/json'; opts.payload = JSON.stringify(body); }
  return fetchDiscordRetry_(hookBase_(HOOKS.rh) + (editar ? '/messages/' + m.msgId + '?thread_id=' + m.tid : '?wait=true'), opts);
}
function sync_(m, foto, ant) {
  var base = hookBase_(HOOKS.rh); if (!base) return { success: false, message: 'Webhook do fórum de RH não configurado.' };
  var editar = !!(m.msgId && m.tid), r = enviar_(m, foto, editar, ant), c = r.getResponseCode();
  if (editar && c === 404) { m.msgId = ''; m.tid = ''; return sync_(m, foto, ant); }
  if (c !== 200 && c !== 204) { var code = errCode_(r), msg = errTxt_(r) + (!editar && code === 220003 ? ' — o webhook de RH precisa ser de FÓRUM.' : ''); nota_(HOOKS.rh, false, msg); return { success: false, message: msg }; }
  nota_(HOOKS.rh, true, editar ? 'Ficha editada.' : 'Tópico criado.');
  var t = titulo_(m);
  if (!editar) { try { var j = JSON.parse(r.getContentText()); m.msgId = j.id; m.tid = j.channel_id || j.id; } catch (e) {} m.tituloAtual = t; return { success: true }; }
  if (m.tituloAtual === t || !P_().getProperty('BOT_TOKEN')) return { success: true };
  { if (renomear_(m.tid, t)) { m.tituloAtual = t; return { success: true }; } return { success: false, message: 'Texto atualizado, mas o bot não renomeou o tópico (confira a permissão Gerenciar Tópicos).' }; }
}
function limpar_(d, m) {
  var st = statusOk_(d.status) ? d.status : 'Motorista Júnior'; if (st !== 'Demitido') m.ultimoCargo = st;
  m.status = st; m.cargo = st === 'Demitido' ? (m.ultimoCargo || m.cargo || '') : st; m.ativo = st !== 'Demitido';
  m.adv = Math.max(0, Math.min(2, Number(d.adv) || 0));
  m.idPassaporte = cut_(d.idPassaporte, 40); m.dataAdmissao = cut_(d.dataAdmissao, 10); m.nome = cut_(d.nome, 80); m.telefone = cut_(d.telefone, 60); m.patente = cut_(d.patente, 60); m.turno = cut_(d.turno, 60); m.conta = cut_(d.conta, 60); m.cnhValidade = /^\d{4}-\d{2}-\d{2}$/.test(String(d.cnhValidade || '')) ? d.cnhValidade : ''; m.cnhRegularizada = !!d.cnhRegularizada; m.acidentes = cut_(d.acidentes, 300); m.anotacoes = cut_(d.anotacoes, 800);
  if (d.fotoUrl !== undefined) { var u = String(d.fotoUrl || '').trim(); m.fotoUrl = /^https?:\/\//.test(u) ? u.substring(0, 400) : ''; }
  m.veiculos = (d.veiculos || []).slice(0, 15).map(function (v) { return { name: cut_(v.name, 60), plate: placaDe_(v.name) }; });
  return m;
}
function log_(m, txt) { m.hist = m.hist || []; m.hist.unshift(agora_() + ' — ' + txt); m.hist = m.hist.slice(0, 12); }
function guardar_(m, thumb) { var p = P_(); p.setProperty('M_' + m.id, JSON.stringify(m)); if (m.fotoTipo !== 'anexo') p.deleteProperty('P_' + m.id); else if (thumb && RE_IMG.test(thumb) && thumb.length <= 8500) p.setProperty('P_' + m.id, thumb); inv_(); }
function enviarFichaDiscord_i_(d, senha) { if (!okP_(senha, 'rh')) return { success: false, error: 'Sessão expirada. Entre novamente.' }; return criarFicha_(d); }
function criarFicha_(d) {
  try {
    if (d.status === 'Demitido') d.status = 'Motorista Júnior'; d.adv = 0;
    var m = limpar_(d, { id: 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), criadoEm: new Date().toISOString(), msgId: '', tid: '', fotoTipo: 'nenhuma', fotoUrl: '', hist: [] });
    if (!m.nome || !m.idPassaporte) return { success: false, error: 'Nome e ID são obrigatórios.' };
    if (/^https?:\/\//.test(String(d.fotoUrl || '').trim())) { m.fotoUrl = String(d.fotoUrl).trim().substring(0, 400); m.fotoTipo = 'url'; }
    var r = sync_(m, d.fotoBase64, 'nenhuma'); if (!r.success) return { success: false, error: r.message };
    log_(m, 'Ficha criada (' + m.status + ')'); try { guardar_(m, d.fotoThumb); } catch (e) { return { success: true, message: 'Ficha no Discord, mas NÃO salva em Membros.' }; }
    var pdfErro = '';
    if (m.tid) { pdfErro = enviarContratoMembro_(m); if (!pdfErro) { m.contratoPdfEm = agora_(); try { guardar_(m, d.fotoThumb); } catch (e) {} } }
    return { success: true, discordOk: !pdfErro, message: 'Ficha criada no fórum e salva em Membros.' + (pdfErro ? ' Mas o contrato (PDF) não foi enviado: ' + pdfErro : ' Contrato em PDF enviado ao canal do funcionário.') };
  } catch (e) { return { success: false, error: 'Erro interno: ' + e }; }
}
function getMembers(senha) {
  if (!okP_(senha, 'rh')) return NAO_;
  var ch = cget_('mem'); if (ch) return ch;
  var all = P_().getProperties(), l = [], bytes = 0, ac = {};
  Object.keys(all).forEach(function (k) { bytes += k.length + String(all[k]).length; if (k.indexOf('U_') === 0) { try { var ua = JSON.parse(all[k]); ac[ua.membroId] = { usuario: ua.usuario, perfil: ua.perfil, ativo: ua.ativo !== false }; } catch (e) {} } if (k.indexOf('M_') !== 0) return; try { var m = JSON.parse(all[k]); m.thumb = all['P_' + m.id] || ''; l.push(m); } catch (e) {} });
  l.sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); });
  l.forEach(function (m) { m.acesso = ac[m.id] || null; });
  var rs = { success: true, members: l, uso: Math.min(100, Math.round(bytes / (500 * 1024) * 100)) }; cput_('mem', rs, 120); return rs;
}
function updateMember_i_(senha, id, d, acao) {
  try {
    if (!okP_(senha, 'rh')) return NAO_; d = d || {};
    var raw = P_().getProperty('M_' + id); if (!raw) return { success: false, message: 'Membro não encontrado.' };
    var m = JSON.parse(raw), ant = m.fotoTipo, nota = '', nova = RE_IMG.test(String(d.fotoBase64 || ''));
    if (acao === 'adv+') { if (m.adv >= 2) return { success: false, message: 'Já está na 2ª advertência.' }; m.adv++; nota = 'Advertência aplicada'; }
    else if (acao === 'adv-') { m.adv = Math.max(0, m.adv - 1); nota = 'Advertência removida'; }
    else if (acao === 'demitir') { if (m.status !== 'Demitido') m.ultimoCargo = m.status; m.status = 'Demitido'; m.ativo = false; nota = 'Demitido'; }
    else if (acao === 'readmitir') { m.status = m.ultimoCargo || 'Motorista'; m.cargo = m.status; m.ativo = true; nota = 'Readmitido como ' + m.status; }
    else {
      var antes = m.status + '/' + m.adv; limpar_(d, m);
      if (!m.nome || !m.idPassaporte) return { success: false, message: 'Nome e ID são obrigatórios.' };
      if (!nova && d.removerFoto) { m.fotoTipo = 'nenhuma'; m.fotoUrl = ''; }
      nota = 'Ficha editada' + (antes !== m.status + '/' + m.adv ? ' (' + antes + ' → ' + m.status + '/' + m.adv + ')' : '');
    }
    if (d.motivo) nota += ': ' + cut_(d.motivo, 120);
    log_(m, nota); m.atualizadoEm = new Date().toISOString();
    guardar_(m, nova ? d.fotoThumb : null);
    var r; try { r = sync_(m, d.fotoBase64, ant); } catch (e) { r = { success: false, message: String(e) }; }
    guardar_(m, nova ? d.fotoThumb : null);
    var ev = '', importante = !!acao || (typeof antes !== 'undefined' && antes !== m.status + '/' + m.adv);
    if (r.success && m.tid && importante) ev = evento_(HOOKS.rh, m.tid, evtRH_(m, nota, acao));
    return { success: true, discordOk: r.success && !ev, notificacaoImportante: importante,
      message: !r.success ? 'Dados salvos, mas a ficha no Discord falhou: ' + (r.message || 'erro') :
      ev ? 'Ficha atualizada; o aviso importante falhou: ' + ev :
      importante ? 'Ficha atualizada e aviso importante enviado.' : 'Ficha atualizada sem gerar notificação adicional.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function deleteMember_i_(senha, id, apagarTopico) {
  try {
    if (!okP_(senha, 'rh')) return NAO_;
    var raw = P_().getProperty('M_' + id); if (!raw) return { success: false, message: 'Membro não encontrado.' };
    var m = JSON.parse(raw), extra = '';
    if (apagarTopico && m.tid) { if (!apagarTopico_(m.tid)) apagarMsg_(HOOKS.rh, m.msgId, m.tid); extra = ' Pedido de exclusão no Discord enviado.'; }
    P_().deleteProperty('M_' + id); P_().deleteProperty('P_' + id); delAcessoDe_(id); inv_(); return { success: true, message: 'Membro excluído.' + extra };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function ressincronizarTodos_i_(senha) {
  if (!okP_(senha, 'adm')) return NAO_;
  var n = 0, f = 0, all = P_().getProperties();
  Object.keys(all).forEach(function (k) { if (k.indexOf('M_') !== 0) return; var m = JSON.parse(all[k]), r = sync_(m, '', m.fotoTipo); if (r.success) { n++; P_().setProperty(k, JSON.stringify(m)); } else f++; });
  inv_(); return { success: true, message: n + ' ficha(s) sincronizada(s)' + (f ? ', ' + f + ' com erro.' : '.') };
}

/* ==================== EMPRESAS, CONTRATOS & FINANÇAS ==================== */
var CON_STATUS = ['Ativo', 'Suspenso', 'Encerrado'];
var DIAS_SEM = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
var GASTO_CATS = ['Combustível', 'Manutenção', 'Salários e comissões', 'Pedágio e insumos', 'Multas e advertências', 'Ajuste de caixa', 'Outros'];

function isAjuste_(x) { return !!(x && (x.ajuste || x.categoria === 'Ajuste de caixa')); }
function hojeSP_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function addDias_(iso, n) { var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return ''; var d = new Date(+m[1], +m[2] - 1, +m[3]); d.setDate(d.getDate() + n); return Utilities.formatDate(d, 'America/Sao_Paulo', 'yyyy-MM-dd'); }
function dowSeg_(iso) { var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return 0; var d = new Date(+m[1], +m[2] - 1, +m[3]); return (d.getDay() + 6) % 7; } // 0=seg ... 6=dom
function segundaDe_(iso) { return addDias_(iso, -dowSeg_(iso)); }
function semanaRef_(iso) { var ini = segundaDe_(iso), fim = addDias_(ini, 6); return fmtData_(ini).slice(0, 5) + '–' + fmtData_(fim).slice(0, 5); }
function isoDeT_(t) { var m = String(t).match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
function empresas_() {
  var all = P_().getProperties(), l = [];
  Object.keys(all).forEach(function (k) { if (k.indexOf('E_') === 0) { try { l.push(JSON.parse(all[k])); } catch (e) {} } });
  l.sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); });
  return l;
}
function gastos_() {
  var all = P_().getProperties(), l = [];
  Object.keys(all).forEach(function (k) { if (k.indexOf('G_') === 0) { try { l.push(JSON.parse(all[k])); } catch (e) {} } });
  l.sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); });
  return l;
}
function nomeEmpresa_(e) {
  var base = e.nome + ' — ' + money_(e.valor) + '/semana';
  var tag = e.status === 'Ativo' ? '' : '[' + String(e.status).toUpperCase() + '] ';
  return cut_(P_().getProperty('BOT_TOKEN') ? tag + base : base, 100);
}
function primeiroVencimento_(e) {
  var alvo = Number(e.dia); if (!(alvo >= 0 && alvo <= 6)) alvo = 6;
  var base = e.ultimoPg || (e.criadoEm ? Utilities.formatDate(new Date(e.criadoEm), 'America/Sao_Paulo', 'yyyy-MM-dd') : hojeSP_());
  var d = new Date(String(base) + 'T12:00:00Z'), dia = d.getUTCDay();
  if (e.ultimoPg) {
    var desdeSegunda = (dia + 6) % 7, offsetAlvo = (alvo + 6) % 7;
    d.setUTCDate(d.getUTCDate() - desdeSegunda + 7 + offsetAlvo);
  } else {
    d.setUTCDate(d.getUTCDate() + ((alvo - dia + 7) % 7));
  }
  return d.toISOString().slice(0, 10);
}
function proximoPg_(e) { return fmtData_(primeiroVencimento_(e)); }
function pendenciasSemanais_(e, hoje) {
  var primeiro = primeiroVencimento_(e);
  if (primeiro > hoje) return 0;
  var inicio = new Date(primeiro + 'T12:00:00Z'), fim = new Date(hoje + 'T12:00:00Z');
  return Math.floor((fim.getTime() - inicio.getTime()) / (7 * 864e5)) + 1;
}
function ocorrenciasDiaMes_(dia, ym, inicioIso) {
  var p = String(ym).split('-'), ano = Number(p[0]), mes = Number(p[1]), dias = new Date(ano, mes, 0).getDate(), n = 0;
  for (var d = 1; d <= dias; d++) {
    var iso = ano + '-' + ('0' + mes).slice(-2) + '-' + ('0' + d).slice(-2);
    if ((!inicioIso || iso >= inicioIso) && new Date(Date.UTC(ano, mes - 1, d, 12)).getUTCDay() === Number(dia)) n++;
  }
  return n;
}
function embEmpresa_(e) {
  var v = function (x, fb) { return cut_(x, 900) || fb; }, ult = e.hist && e.hist[0] ? e.hist[0] : null;
  var resumo = [
    '**Número:** #' + (e.numero || '—'),
    '**Serviço:** Entrega de mercadorias',
    '**Status:** ' + (e.status || 'Ativo')
  ].join('\n');
  var partes = '**Contratante:** ' + v(e.nome, '—');
  var cobertura = '**Elegíveis:** Não se aplica\n**Limite de consumo do frete:** Ilimitado';
  var pagamento = [
    '**Valor base semanal:** ' + money_(e.valor),
    '**Frete por entrega:** ' + money_(e.freteEntrega || 0),
    '**Dia de pagamento:** ' + (DIAS_SEM[Number(e.dia)] || 'Sábado'),
    '**Próximo pagamento:** ' + proximoPg_(e)
  ].join('\n');
  var f = [
    { name: 'RESUMO DO CONTRATO', value: resumo, inline: false },
    { name: 'PARTES DO CONTRATO', value: partes, inline: false },
    { name: 'COBERTURA', value: cobertura, inline: false },
    { name: 'PAGAMENTO', value: pagamento, inline: false }
  ];
  if (e.contato || e.endereco) {
    var dados = [];
    if (e.contato) dados.push('**Contato:** ' + v(e.contato, '—'));
    if (e.endereco) dados.push('**Endereço:** ' + v(e.endereco, '—'));
    f.push({ name: 'DADOS DO CONTRATANTE', value: dados.join('\n'), inline: false });
  }
  if (ult) f.push({ name: 'ÚLTIMO RECEBIMENTO', value: money_(ult.v) + ' (' + ult.t + ')', inline: false });
  if (e.obs) f.push({ name: 'OBSERVAÇÕES', value: v(e.obs, ''), inline: false });
  if (e.hist && e.hist.length) f.push({ name: 'HISTÓRICO DE RECEBIMENTOS', value: v(e.hist.slice(0, 5).map(function (h) { return '`' + h.t + '` — ' + money_(h.v) + ' (' + h.ref + ')'; }).join('\n'), '—'), inline: false });
  return {
    author: autor_('CONTRATOS'),
    title: 'Contrato — ' + e.nome,
    description: 'Documento operacional da ' + EMPRESA + '.',
    color: e.status === 'Ativo' ? 3066993 : e.status === 'Suspenso' ? 15105570 : 9807270,
    fields: f,
    footer: { text: EMPRESA + ' | Contratos' + (e.criadoEm ? ' · desde ' + dh_(e.criadoEm) : '') },
    timestamp: new Date().toISOString()
  };
}
function evtPg_(e, valor, ref) {
  return { color: 3066993, author: autor_('CONTRATOS · RECEBIMENTO'), title: 'Pagamento recebido — ' + e.nome, description: 'Recebemos **' + money_(valor) + '** referente à semana **' + ref + '**.', fields: [{ name: 'Contrato', value: money_(e.valor) + '/semana', inline: true }, { name: 'Situação', value: e.status, inline: true }], footer: { text: EMPRESA + ' | Contratos · ' + agora_() }, timestamp: new Date().toISOString() };
}
function syncEmpresa_(e) {
  var r = postar_(embEmpresa_(e), { msgId: e.msgId || '', threadId: e.tid || '', threadName: nomeEmpresa_(e) }, HOOKS.emp);
  e.msgId = r.msgId; e.tid = r.threadId;
  return r;
}
function salvarEmpresa_i_(senha, d) {
  try {
    if (!okP_(senha, 'fin')) return NAO_;
    d = d || {};
    var id = cut_(d.id, 40) || ('e' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36));
    var raw = P_().getProperty('E_' + id), e = raw ? JSON.parse(raw) : { id: id, criadoEm: new Date().toISOString(), hist: [], msgId: '', tid: '', ultimoPg: '' };
    e.numero = cut_(d.numero, 30).replace(/^#\s*/, '');
    e.nome = cut_(d.nome, 80); e.contato = cut_(d.contato, 60); e.endereco = cut_(d.endereco, 140);
    e.valor = Math.round(num_(d.valor, 999999999));
    e.freteEntrega = Math.round(num_(d.freteEntrega, 999999999));
    var dia = Number(d.dia);
    if (!isFinite(dia) || Math.floor(dia) !== dia || dia < 0 || dia > 6) return { success: false, message: 'Selecione um dia de pagamento válido.' };
    e.dia = dia;
    e.status = CON_STATUS.indexOf(d.status) >= 0 ? d.status : 'Ativo';
    e.obs = cut_(d.obs, 300);
    if (!e.numero) return { success: false, message: 'Informe o número do contrato.' };
    if (!e.nome) return { success: false, message: 'Informe o nome da empresa.' };
    if (!e.valor) return { success: false, message: 'Informe o valor base semanal do contrato.' };
    e.atualizadoEm = new Date().toISOString();
    e.discordSyncErro = '';
    // A gravação local termina antes de qualquer chamada externa ao Discord.
    P_().setProperty('E_' + id, JSON.stringify(e));
    inv_();
    return { success: true, id: id, numero: e.numero, message: 'Contrato #' + e.numero + ' salvo. Sincronizando com o Discord…' };
  } catch (err) { return { success: false, message: 'Erro ao salvar: ' + err }; }
}
function sincronizarEmpresaDiscord(senha, id, enviarPdf) {
  try {
    if (!okP_(senha, 'fin')) return NAO_;
    var p = P_(), raw = p.getProperty('E_' + id);
    if (!raw) return { success: false, message: 'Contrato não encontrado.' };
    if (!hookBase_(HOOKS.emp)) return { success: false, message: 'Webhook de Empresas e contratos não está configurado. Confira Configurações > Discord.' };
    var e = JSON.parse(raw), r = syncEmpresa_(e);
    var pdfErro = '';
    if (!r.erro && enviarPdf) { pdfErro = enviarContratoEmpresa_(e); if (!pdfErro) e.contratoPdfEm = agora_(); }
    e.discordSyncErro = r.erro || pdfErro || '';
    e.discordSyncEm = agora_();
    p.setProperty('E_' + id, JSON.stringify(e));
    inv_();
    if (r.erro) return { success: false, message: 'Contrato salvo, mas o Discord recusou o envio: ' + r.erro };
    return { success: true, discordOk: !pdfErro, message: 'Contrato #' + e.numero + ' enviado ao Discord' + (enviarPdf ? (pdfErro ? ', mas o PDF falhou: ' + pdfErro : ' com o PDF do contrato.') : '.') };
  } catch (err) { return { success: false, message: 'Contrato salvo, mas ocorreu erro ao sincronizar com o Discord: ' + err }; }
}
function excluirEmpresa_i_(senha, id, apagarTopico) {
  try {
    if (!okP_(senha, 'fin')) return NAO_;
    var raw = P_().getProperty('E_' + id); if (!raw) return { success: false, message: 'Empresa não encontrada.' };
    var e = JSON.parse(raw), extra = '';
    if (apagarTopico && e.tid) { if (!apagarTopico_(e.tid)) apagarMsg_(HOOKS.emp, e.msgId, e.tid); extra = ' Pedido de exclusão no Discord enviado.'; }
    P_().deleteProperty('E_' + id); inv_();
    return { success: true, message: 'Empresa excluída.' + extra };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}
function registrarRecebimento_i_(senha, id, valor) {
  try {
    if (!okP_(senha, 'fin')) return NAO_;
    var raw = P_().getProperty('E_' + id); if (!raw) return { success: false, message: 'Empresa não encontrada.' };
    var e = JSON.parse(raw);
    if (e.status !== 'Ativo') return { success: false, message: 'O contrato não está ativo (' + e.status + ').' };
    var v = valor !== undefined && valor !== null && String(valor).trim() !== '' ? Math.round(num_(valor, 999999999)) : e.valor;
    if (!v) return { success: false, message: 'Valor inválido.' };
    var hoje = hojeSP_(), ref = semanaRef_(hoje);
    if (e.hist && e.hist[0] && (e.hist[0].data || isoDeT_(e.hist[0].t)) >= segundaDe_(hoje)) return { success: false, message: 'Essa semana já foi recebida (' + e.hist[0].t + ').' };
    e.hist = e.hist || [];
    e.hist.unshift({ t: agora_(), ts: Date.now(), data: hoje, v: v, ref: ref });
    e.hist = e.hist.slice(0, 80);
    e.ultimoPg = hoje;
    P_().setProperty('E_' + id, JSON.stringify(e)); inv_();
    var ev = '';
    if (hookBase_(HOOKS.emp)) { var sr = syncEmpresa_(e); P_().setProperty('E_' + id, JSON.stringify(e)); ev = evento_(HOOKS.emp, e.tid, evtPg_(e, v, ref)); if (!ev && sr.erro) ev = sr.erro; }
    return { success: true, discordOk: !ev, message: 'Recebimento de ' + money_(v) + ' registrado (' + ref + ').' + (ev ? ' Mas o aviso no Discord falhou: ' + ev : '') };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}
function addGasto_i_(senha, d) {
  try {
    if (!okP_(senha, 'fin')) return NAO_;
    d = d || {};
    var g = { id: 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), criadoEm: new Date().toISOString() };
    g.data = /^\d{4}-\d{2}-\d{2}$/.test(String(d.data)) ? d.data : hojeSP_();
    g.descricao = cut_(d.descricao, 120);
    g.categoria = GASTO_CATS.indexOf(d.categoria) >= 0 ? d.categoria : 'Outros';
    g.valor = Math.round(num_(d.valor, 999999999)); g.veiculo = g.categoria === 'Ajuste de caixa' ? '' : cut_(d.veiculo, 60);
    if (g.categoria === 'Ajuste de caixa') g.ajuste = true;
    if (!g.descricao) return { success: false, message: 'Descreva o gasto.' };
    if (!g.valor) return { success: false, message: 'Informe o valor do gasto.' };
    P_().setProperty('G_' + g.id, JSON.stringify(g)); inv_();
    return { success: true, message: 'Gasto de ' + money_(g.valor) + ' registrado.' };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}
function editarGasto_i_(senha, id, d) {
  try {
    if (!okP_(senha, 'fin')) return NAO_;
    var raw = P_().getProperty('G_' + id); if (!raw) return { success: false, message: 'Gasto não encontrado.' };
    var g = JSON.parse(raw); d = d || {};
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(d.data))) g.data = d.data;
    g.descricao = cut_(d.descricao, 120);
    g.categoria = GASTO_CATS.indexOf(d.categoria) >= 0 ? d.categoria : 'Outros';
    g.valor = Math.round(num_(d.valor, 999999999)); g.veiculo = g.categoria === 'Ajuste de caixa' ? '' : cut_(d.veiculo, 60);
    g.ajuste = g.categoria === 'Ajuste de caixa' ? true : false;
    if (!g.descricao) return { success: false, message: 'Descreva o gasto.' };
    if (!g.valor) return { success: false, message: 'Informe o valor do gasto.' };
    g.atualizadoEm = new Date().toISOString();
    P_().setProperty('G_' + id, JSON.stringify(g)); inv_();
    return { success: true, message: 'Gasto atualizado (' + money_(g.valor) + ').' };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}
function excluirGasto_i_(senha, id) {
  if (!okP_(senha, 'fin')) return NAO_;
  P_().deleteProperty('G_' + id); inv_();
  return { success: true, message: 'Gasto excluído.' };
}
/* ==================== EXCLUSÃO EM LOTE ==================== */
function lote_(ids) { return (ids instanceof Array ? ids : []).slice(0, 100).map(function (x) { return String(x).replace(/[^\w-]/g, ''); }).filter(String); }
function excluirEmpresasLote_i_(senha, ids, apagarTopico) {
  try {
    if (!okP_(senha, 'fin')) return NAO_;
    ids = lote_(ids); if (!ids.length) return { success: false, message: 'Nada selecionado.' };
    var p = P_(), n = 0;
    ids.forEach(function (id) {
      var raw = p.getProperty('E_' + id); if (!raw) return;
      var e = {}; try { e = JSON.parse(raw); } catch (x) {}
      if (apagarTopico && e.tid) { if (!apagarTopico_(e.tid)) apagarMsg_(HOOKS.emp, e.msgId, e.tid); Utilities.sleep(300); }
      p.deleteProperty('E_' + id); n++;
    });
    inv_(); return { success: true, message: n + ' contrato(s) excluído(s).' };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}
function excluirGastosLote_i_(senha, ids) {
  try {
    if (!okP_(senha, 'fin')) return NAO_;
    ids = lote_(ids); if (!ids.length) return { success: false, message: 'Nada selecionado.' };
    var p = P_(), n = 0;
    ids.forEach(function (id) { if (p.getProperty('G_' + id)) { p.deleteProperty('G_' + id); n++; } });
    inv_(); return { success: true, message: n + ' gasto(s) excluído(s).' };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}
function deleteMembersLote_i_(senha, ids, apagarTopico) {
  try {
    if (!okP_(senha, 'rh')) return NAO_;
    ids = lote_(ids); if (!ids.length) return { success: false, message: 'Nada selecionado.' };
    var p = P_(), n = 0;
    ids.forEach(function (id) {
      var raw = p.getProperty('M_' + id); if (!raw) return;
      var m = {}; try { m = JSON.parse(raw); } catch (x) {}
      if (apagarTopico && m.tid) { if (!apagarTopico_(m.tid)) apagarMsg_(HOOKS.rh, m.msgId, m.tid); Utilities.sleep(300); }
      p.deleteProperty('M_' + id); p.deleteProperty('P_' + id); delAcessoDe_(id); n++;
    });
    inv_(); return { success: true, message: n + ' ficha(s) excluída(s).' };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}
function deleteCandidatesLote_i_(senha, ids) {
  try {
    if (!okP_(senha, 'rh')) return NAO_;
    ids = lote_(ids); if (!ids.length) return { success: false, message: 'Nada selecionado.' };
    var p = P_(), n = 0;
    ids.forEach(function (id) {
      var raw = p.getProperty('C_' + id); if (!raw) return;
      try { var c = JSON.parse(raw); if (!(c.threadId && apagarTopico_(c.threadId))) apagarMsg_(HOOKS.cur, c.msgId, c.threadId); Utilities.sleep(300); } catch (x) {}
      p.deleteProperty('C_' + id); n++;
    });
    inv_(); return { success: true, message: n + ' candidato(s) excluído(s).' };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}
function getGastos(senha) {
  if (!okP_(senha, 'fin')) return NAO_;
  return { success: true, gastos: gastos_(), cats: GASTO_CATS };
}
function getFinanceiro(senha) {
  if (!okP_(senha, 'fin')) return NAO_;
  var ch = cget_('fin'); if (ch) return ch;
  var empresas = empresas_(), gastos = gastos_(), entradas = entradas_(), reemb = reembolsos_(), hoje = hojeSP_(), segHoje = segundaDe_(hoje), mesAtual = hoje.slice(0, 7);
  var semanas = [];
  for (var i = 7; i >= 0; i--) { var ini = addDias_(segHoje, -7 * i), fim = addDias_(ini, 6); semanas.push({ ini: ini, fim: fim, label: fmtData_(ini).slice(0, 5) + '–' + fmtData_(fim).slice(0, 5), recebido: 0, gasto: 0, recebidoOp: 0, gastoOp: 0 }); }
  function bucket(iso) { for (var x = 0; x < semanas.length; x++) if (iso >= semanas[x].ini && iso <= semanas[x].fim) return x; return -1; }
  var recebidoSemana = 0, recebidoMes = 0, recebidoMesOp = 0;
  empresas.forEach(function (e) {
    if (e.freteEntrega == null) { e.freteEntrega = 0; P_().setProperty('E_' + e.id, JSON.stringify(e)); }
    e.recebidoSemana = false; e.semanasPendentes = 0;
    (e.hist || []).forEach(function (h) {
      var iso = h.data || isoDeT_(h.t), b = bucket(iso);
      if (b >= 0) { semanas[b].recebido += h.v || 0; semanas[b].recebidoOp += h.v || 0; }
      if (iso >= segHoje) { recebidoSemana += h.v || 0; e.recebidoSemana = true; }
      if (String(iso).slice(0, 7) === mesAtual) { recebidoMes += h.v || 0; recebidoMesOp += h.v || 0; }
    });
    if (e.status === 'Ativo') e.semanasPendentes = pendenciasSemanais_(e, hoje);
    e.proximoPg = proximoPg_(e);
  });
  var ajusteMesEntrada = 0;
  entradas.forEach(function (n) {
    var b = bucket(n.data), aj = isAjuste_(n);
    if (b >= 0) { semanas[b].recebido += n.valor || 0; if (!aj) semanas[b].recebidoOp += n.valor || 0; }
    if (n.data >= segHoje) recebidoSemana += n.valor || 0;
    if (String(n.data).slice(0, 7) === mesAtual) {
      recebidoMes += n.valor || 0;
      if (aj) ajusteMesEntrada += n.valor || 0; else recebidoMesOp += n.valor || 0;
    }
  });
  var gastoMes = 0, gastoSemana = 0, gastoMesOp = 0, gastoSemanaOp = 0, ajusteMesGasto = 0;
  gastos.forEach(function (g) {
    var b = bucket(g.data), aj = isAjuste_(g);
    if (b >= 0) { semanas[b].gasto += g.valor || 0; if (!aj) semanas[b].gastoOp += g.valor || 0; }
    if (String(g.data).slice(0, 7) === mesAtual) {
      gastoMes += g.valor || 0;
      if (aj) ajusteMesGasto += g.valor || 0; else gastoMesOp += g.valor || 0;
    }
    if (g.data >= segHoje) { gastoSemana += g.valor || 0; if (!aj) gastoSemanaOp += g.valor || 0; }
  });
  var ativos = empresas.filter(function (e) { return e.status === 'Ativo'; });
  var projecaoMes = ativos.reduce(function (s, e) {
    var inicio = e.criadoEm ? Utilities.formatDate(new Date(e.criadoEm), 'America/Sao_Paulo', 'yyyy-MM-dd') : '';
    return s + (e.valor || 0) * ocorrenciasDiaMes_(e.dia, mesAtual, inicio);
  }, 0);
  var caixa = caixaInfo_(empresas, entradas, gastos);
  var estimativa = estimativaFinanceira_(empresas, gastos, entradas, reemb, caixa, hoje, semanas);
  var rs = {
    success: true, hoje: fmtData_(hoje), semanaAtual: semanaRef_(hoje), empresas: empresas, gastos: gastos.slice(0, 90), semanas: semanas, cats: GASTO_CATS, caixa: caixa, estimativa: estimativa, catMes: gastoPorCat_(mesAtual),
    kpis: {
      ativos: ativos.length, contratos: empresas.length,
      esperadoSemana: ativos.reduce(function (s, e) { return s + (e.valor || 0); }, 0),
      aReceber: ativos.filter(function (e) { return !e.recebidoSemana; }).length,
      recebidoSemana: recebidoSemana, gastoSemana: gastoSemana, gastoSemanaOp: gastoSemanaOp, lucroSemana: recebidoSemana - gastoSemana,
      recebidoMes: recebidoMes, recebidoMesOp: recebidoMesOp, gastoMes: gastoMes, gastoMesOp: gastoMesOp,
      ajusteMesGasto: ajusteMesGasto, ajusteMesEntrada: ajusteMesEntrada,
      lucroMes: recebidoMes - gastoMes, projecaoMes: projecaoMes
    }
  };
  cput_('fin', rs, 60);
  return rs;
}

/* ==================== CURRÍCULOS ==================== */
function nomeCand_(c) { var base = c.nome + ' — ' + (c.vaga || 'Currículo'); return cut_(P_().getProperty('BOT_TOKEN') ? '[' + String(c.status).toUpperCase() + '] ' + base : base, 100); }
function embCand_(c) {
  var v = function (x, fb) { return cut_(x, 900) || fb; }, ix = CAND_FLUXO.indexOf(c.status), aberto = ['Novo', 'Em análise', 'Entrevista', 'Aprovado'].indexOf(c.status) >= 0;
  var resumo = []; if (c.idade) resumo.push(c.idade + ' anos'); resumo.push(c.cnh === 'Sim' ? 'CNH' + (c.categoria ? ' ' + c.categoria : '') : 'Sem CNH'); if (c.turno) resumo.push(c.turno); if (aberto) resumo.push('aguardando há ' + idadeTxt_(c.criadoEm));
  var desc = (c.status === 'Reprovado' ? '**REPROVADO**\nCandidatura encerrada.' : '**' + String(c.status).toUpperCase() + '** `' + barra_(ix, 5) + '` etapa ' + (ix + 1) + ' de 5\n' + fluxo_(CAND_FLUXO, c.status)) + '\nVaga pretendida: **' + v(c.vaga, '—') + '**\n' + resumo.join(' · ');
  var f = [{ name: 'ID / Passaporte', value: v(c.idPassaporte, '—'), inline: true }, { name: 'Contato', value: v(c.contato, '—'), inline: true }, { name: 'Idade', value: v(c.idade, '—'), inline: true },
    { name: 'CNH', value: c.cnh === 'Sim' ? 'Possui' + (c.categoria ? ' · categoria ' + c.categoria : '') : 'Não possui', inline: true }, { name: 'Turno', value: v(c.turno, '—'), inline: true }, { name: 'Vaga', value: v(c.vaga, '—'), inline: true },
    { name: 'Experiência profissional', value: v(c.experiencia, 'Não informada'), inline: false }, { name: 'Sobre o candidato', value: v(c.sobre, '—'), inline: false }];
  if (c.nota) f.push({ name: 'Nota do RH', value: v(c.nota, ''), inline: false });
  return { author: autor_('RECRUTAMENTO'), title: 'Candidato — ' + c.nome, description: desc, color: c.status === 'Reprovado' ? 9807270 : c.status === 'Contratado' ? 3066993 : 3447003, fields: f, footer: { text: EMPRESA + ' | Recrutamento' + (c.criadoEm ? ' · currículo recebido em ' + dh_(c.criadoEm) : '') }, timestamp: new Date().toISOString() };
}
function enviarCurriculo(d) {
  if (!rate_()) return { success: false, error: 'Muitos envios no momento.' };
  try {
    var c = { id: 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), criadoEm: new Date().toISOString(), status: 'Novo', msgId: '', threadId: '', hist: [] };
    c.nome = cut_(d.nome, 80); c.idPassaporte = cut_(d.idPassaporte, 40); c.contato = cut_(d.contato, 60); c.idade = cut_(d.idade, 3); c.vaga = cut_(d.vaga, 40);
    c.cnh = d.cnh === 'Sim' ? 'Sim' : 'Não'; c.categoria = cut_(d.categoria, 10); c.turno = cut_(d.turno, 60); c.experiencia = cut_(d.experiencia, 600); c.sobre = cut_(d.sobre, 500);
    if (!c.nome || !c.idPassaporte || !c.contato) return { success: false, error: 'Informe nome, ID e contato.' };
    if (!d.aceite) return { success: false, error: 'Confirme a declaração.' };
    var r = postar_(embCand_(c), { msgId: '', threadId: '', threadName: nomeCand_(c), aviso: 'Novo currículo: ' + c.nome + ' — ' + (c.vaga || 'sem vaga definida') }, HOOKS.cur);
    c.msgId = r.msgId; c.threadId = r.threadId; P_().setProperty('C_' + c.id, JSON.stringify(c)); inv_();
    return { success: true, message: 'Currículo enviado! O RH entrará em contato.', avisoWebhook: r.erro || '' };
  } catch (e) { return { success: false, error: 'Erro: ' + e }; }
}
function getCandidates(senha) {
  if (!okP_(senha, 'rh')) return NAO_;
  var ch = cget_('cand'); if (ch) return ch;
  var all = P_().getProperties(), l = [];
  Object.keys(all).forEach(function (k) { if (k.indexOf('C_') === 0) { try { l.push(JSON.parse(all[k])); } catch (e) {} } });
  l.sort(function (a, b) { return String(b.criadoEm).localeCompare(String(a.criadoEm)); });
  var rs = { success: true, candidates: l }; cput_('cand', rs, 120); return rs;
}
function updateCandidate_i_(senha, id, d) {
  try {
    if (!okP_(senha, 'rh')) return NAO_;
    var raw = P_().getProperty('C_' + id); if (!raw) return { success: false, message: 'Candidato não encontrado.' };
    var c = JSON.parse(raw), mudou = false, antes = c.status; if (CAND_STATUS.indexOf(d.status) >= 0) { mudou = d.status !== c.status; c.status = d.status; }
    c.nota = cut_(d.nota, 300);
    var r = postar_(embCand_(c), { msgId: c.msgId, threadId: c.threadId, threadName: nomeCand_(c) }, HOOKS.cur);
    c.msgId = r.msgId; c.threadId = r.threadId;
    var ev = '';
    if (mudou) { if (c.threadId) renomear_(c.threadId, nomeCand_(c)); ev = evento_(HOOKS.cur, c.threadId, evtCand_(c, antes, d.nota)); }
    P_().setProperty('C_' + id, JSON.stringify(c)); inv_();
    return { success: true, discordOk: !r.erro && !ev, notificacaoImportante: mudou,
      message: r.erro ? 'Salvo. Discord: ' + r.erro : ev ? 'Salvo e editado, mas o aviso de atualização falhou: ' + ev : mudou ? 'Status atualizado e notificado no Discord.' : 'Ficha do candidato atualizada sem notificação adicional.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function contratarCandidato_i_(senha, id) {
  try {
    if (!okP_(senha, 'rh')) return NAO_;
    var raw = P_().getProperty('C_' + id); if (!raw) return { success: false, message: 'Candidato não encontrado.' };
    var c = JSON.parse(raw), hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
    var r = criarFicha_({ status: 'Motorista Júnior', nome: c.nome, idPassaporte: c.idPassaporte, telefone: c.contato, dataAdmissao: hoje, turno: c.turno, cnhRegularizada: c.cnh === 'Sim', acidentes: 'Nenhum', anotacoes: 'Contratado via currículo (vaga: ' + (c.vaga || '—') + '). ' + (c.experiencia || ''), veiculos: [] });
    if (!r.success) return { success: false, message: r.error || r.message || 'Não foi possível criar a ficha.' };
    var avisoFicha = r.discordOk === false ? ' ' + r.message : '';
    c.status = 'Contratado';
    var r2 = postar_(embCand_(c), { msgId: c.msgId, threadId: c.threadId, threadName: nomeCand_(c) }, HOOKS.cur);
    c.msgId = r2.msgId; c.threadId = r2.threadId; if (c.threadId) renomear_(c.threadId, nomeCand_(c)); var ev = evento_(HOOKS.cur, c.threadId, evtCand_(c, 'Aprovado', ''));
    P_().setProperty('C_' + id, JSON.stringify(c)); inv_();
    return { success: true, discordOk: !ev && r.discordOk !== false, message: 'Contratado! Ficha criada no fórum de RH (troque o cargo em Membros).' + avisoFicha + (ev ? ' Mas o aviso no Discord falhou: ' + ev : '') };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function deleteCandidate_i_(senha, id) {
  if (!okP_(senha, 'rh')) return NAO_;
  var raw = P_().getProperty('C_' + id);
  if (raw) { try { var c = JSON.parse(raw); if (!(c.threadId && apagarTopico_(c.threadId))) apagarMsg_(HOOKS.cur, c.msgId, c.threadId); } catch (e) {} }
  P_().deleteProperty('C_' + id); inv_(); return { success: true, message: 'Candidato excluído.' };
}

/* ==================== DOCUMENTOS EM PDF (CONTRATOS) ==================== */
function h_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function cfgEmpresa_() { var p = P_(); return { ceo: p.getProperty('CEO_NOME') || '', ceoId: p.getProperty('CEO_ID') || '' }; }
function dtIso_(iso) { try { return Utilities.formatDate(new Date(iso), 'America/Sao_Paulo', 'dd/MM/yyyy'); } catch (e) { return ''; } }
function nomeArq_(t) { return String(t || 'documento').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').substring(0, 60) || 'documento'; }
function qd_(rows) { return '<table class="quadro">' + rows.map(function (r) { return '<tr><td class="l">' + h_(r[0]) + '</td><td>' + h_(r[1]) + '</td></tr>'; }).join('') + '</table>'; }
function cl_(titulo, ps) { return '<h2>' + h_(titulo) + '</h2>' + ps.map(function (p) { return '<p>' + p + '</p>'; }).join(''); }
function pdfDoc_(titulo, numeroTxt, corpo, ass) {
  var css = 'body{font-family:Georgia,"Times New Roman",serif;color:#1a1a1a;font-size:11pt;line-height:1.55}' +
    'table{border-collapse:collapse;width:100%}' +
    '.cab td{background-color:#111111;color:#ffc20e;padding:16px 20px}' +
    '.marca{font-size:21pt;font-weight:bold;letter-spacing:3px}' +
    '.sub{font-size:8.5pt;color:#d9d9d9;letter-spacing:2px}' +
    'h1{text-align:center;font-size:15pt;letter-spacing:1px;margin:26px 0 2px 0}' +
    '.num{text-align:center;color:#666666;font-size:10pt;margin-bottom:16px}' +
    '.quadro{margin:12px 0}' +
    '.quadro td{border:1px solid #bbbbbb;padding:6px 10px;font-size:10.5pt}' +
    '.quadro td.l{background-color:#f2efe4;font-weight:bold;width:32%}' +
    'h2{font-size:11pt;margin:18px 0 4px 0;border-bottom:2px solid #ffc20e;padding-bottom:2px;letter-spacing:.5px}' +
    'p{margin:4px 0;text-align:justify}' +
    '.ass td{padding-top:46px;text-align:center;width:50%;font-size:10pt}' +
    '.linha{border-top:1px solid #111111;padding-top:4px;margin:0 14px}' +
    '.rod{margin-top:28px;border-top:1px solid #cccccc;padding-top:6px;font-size:8.5pt;color:#777777;text-align:center}';
  var assin = '<table class="ass"><tr>' + ass.map(function (a) { return '<td><div class="linha"><b>' + h_(a[0]) + '</b><br>' + h_(a[1]) + '</div></td>'; }).join('') + '</tr></table>';
  return '<html><head><meta charset="utf-8"><style>' + css + '</style></head><body>' +
    '<table class="cab"><tr><td><div class="marca">' + h_(EMPRESA.toUpperCase()) + '</div><div class="sub">TRANSPORTE RODOVIÁRIO DE CARGAS · FRETES · LOGÍSTICA</div></td></tr></table>' +
    '<h1>' + h_(titulo) + '</h1><div class="num">' + h_(numeroTxt) + '</div>' + corpo +
    '<p style="margin-top:16px">Emitido em ' + fmtData_(hojeSP_()) + '.</p>' + assin +
    '<div class="rod">' + h_(EMPRESA) + ' · ' + h_(numeroTxt) + ' · documento gerado eletronicamente em ' + agora_() + '</div></body></html>';
}
function htmlParaPdf_(html, nome) {
  try { var b = Utilities.newBlob(html, 'text/html', 'doc.html').getAs('application/pdf'); b.setName(nomeArq_(nome) + '.pdf'); return b; }
  catch (e) { return Utilities.newBlob(html, 'text/html', nomeArq_(nome) + '.html'); } // se a conversão para PDF falhar, envia o documento em HTML
}

function contratoEmpresaPdf_(e) {
  var cf = cfgEmpresa_(), dia = DIAS_SEM[Number(e.dia)] || 'Sábado', nVeic = vehicles_().length;
  var repr = cf.ceo ? h_(cf.ceo) + (cf.ceoId ? ' (ID ' + h_(cf.ceoId) + ')' : '') : 'seu representante legal';
  var frete = Number(e.freteEntrega) > 0 ? ', acrescido de frete de <b>' + money_(e.freteEntrega) + '</b> por entrega realizada' : '. Não há cobrança de frete adicional por entrega';
  var quadro = qd_([
    ['Contrato nº', '#' + (e.numero || '—')], ['Contratada', EMPRESA], ['Contratante', e.nome],
    ['Contato', e.contato || '—'], ['Endereço', e.endereco || '—'], ['Serviço', 'Transporte e entrega de mercadorias'],
    ['Valor base semanal', money_(e.valor)], ['Frete por entrega', money_(e.freteEntrega || 0)],
    ['Dia de pagamento', dia], ['Situação', e.status || 'Ativo'], ['Início da vigência', dtIso_(e.criadoEm) || fmtData_(hojeSP_())]]);
  var corpo = '<p>Pelo presente instrumento particular, de um lado a <b>CONTRATADA</b>, <b>' + h_(EMPRESA) + '</b>, neste ato representada por ' + repr + ', e de outro lado a <b>CONTRATANTE</b>, <b>' + h_(e.nome) + '</b>' + (e.contato ? ', contato ' + h_(e.contato) : '') + (e.endereco ? ', com endereço em ' + h_(e.endereco) : '') + ', ajustam o presente contrato, que se regerá pelas cláusulas e condições abaixo.</p>' + quadro +
    cl_('CLÁUSULA 1ª — DO OBJETO', ['O presente contrato tem por objeto a prestação, pela CONTRATADA, de serviços de transporte rodoviário e entrega de mercadorias à CONTRATANTE, de forma contínua e semanal, com frota própria e motoristas habilitados.']) +
    cl_('CLÁUSULA 2ª — DO VALOR', ['Pelos serviços, a CONTRATANTE pagará à CONTRATADA o valor base semanal de <b>' + money_(e.valor) + '</b>' + frete + '.']) +
    cl_('CLÁUSULA 3ª — DO PAGAMENTO', ['O pagamento será realizado semanalmente, toda <b>' + h_(dia) + '</b>. A falta de pagamento na data combinada poderá acarretar a suspensão das entregas até a regularização, sem prejuízo dos valores devidos.']) +
    cl_('CLÁUSULA 4ª — DAS OBRIGAÇÕES DA CONTRATADA', ['a) executar as entregas com veículos da sua frota (' + nVeic + ' veículo(s) cadastrado(s)) e motoristas com CNH regularizada;', 'b) emitir manifesto de carga em cada viagem, com conferência da mercadoria;', 'c) zelar pela integridade da carga sob sua guarda;', 'd) comunicar imediatamente à CONTRATANTE qualquer atraso, acidente ou ocorrência relevante.']) +
    cl_('CLÁUSULA 5ª — DAS OBRIGAÇÕES DA CONTRATANTE', ['a) disponibilizar as mercadorias e informar corretamente os dados de coleta e entrega;', 'b) efetuar o pagamento no prazo e no valor ajustados;', 'c) comunicar com antecedência qualquer mudança no volume ou na rotina das entregas.']) +
    cl_('CLÁUSULA 6ª — DA RESPONSABILIDADE', ['A CONTRATADA responde por avarias ou extravios comprovadamente ocorridos enquanto a carga estiver sob sua guarda, salvo caso fortuito, força maior ou informação incorreta fornecida pela CONTRATANTE.']) +
    cl_('CLÁUSULA 7ª — DA VIGÊNCIA E DA RESCISÃO', ['O contrato vigora por prazo indeterminado, a partir da data de sua assinatura, podendo ser rescindido por qualquer das partes mediante aviso prévio de 7 (sete) dias, ou imediatamente em caso de descumprimento grave das obrigações aqui previstas.']) +
    cl_('CLÁUSULA 8ª — DAS DISPOSIÇÕES GERAIS', ['Qualquer alteração deverá ser feita por escrito e aceita por ambas as partes. Os casos omissos serão resolvidos de comum acordo. Fica eleito o foro da sede da CONTRATADA para dirimir dúvidas oriundas deste contrato.'].concat(e.obs ? ['<b>Observações:</b> ' + h_(e.obs)] : []));
  var html = pdfDoc_('CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE TRANSPORTE', 'Contrato nº ' + (e.numero || '—'), corpo,
    [[cf.ceo || 'Representante legal', EMPRESA + ' — CONTRATADA'], [e.nome, 'CONTRATANTE']]);
  return htmlParaPdf_(html, 'Contrato-' + (e.numero || 'sem-numero') + '-' + e.nome);
}
function contratoMembroPdf_(m) {
  var cf = cfgEmpresa_(), cargo = m.status === 'Demitido' ? (m.ultimoCargo || m.cargo || '—') : m.status, pr = normPrices_(json_('PRICES_CONFIG', DEFAULT_PRICES));
  var veic = (m.veiculos || []).length ? m.veiculos.map(function (x) { var pl = placaDe_(x.name) || x.plate; return x.name + (pl ? ' (placa ' + pl + ')' : ''); }).join('; ') : 'Nenhum designado até o momento';
  var tabela = pr.trucks.length ? pr.trucks.map(function (t) { return h_(t.nome) + ': <b>' + (Math.round(t.pct * 1000) / 10) + '%</b> do lucro líquido por unidade entregue'; }) : [];
  var repr = cf.ceo ? h_(cf.ceo) + (cf.ceoId ? ' (ID ' + h_(cf.ceoId) + ')' : '') : 'seu representante legal';
  var quadro = qd_([
    ['Contratante', EMPRESA], ['Contratado(a)', m.nome], ['ID / Passaporte', m.idPassaporte || '—'], ['Telefone / Discord', m.telefone || '—'],
    ['Cargo', cargo], ['Patente', m.patente || '—'], ['Turno', m.turno || '—'], ['Data de admissão', fmtData_(m.dataAdmissao) || '—'],
    ['CNH', (m.cnhRegularizada ? 'Regularizada' : 'Pendente de regularização') + (m.cnhValidade ? ' · válida até ' + fmtData_(m.cnhValidade) : '')], ['Conta bancária', m.conta || 'A informar'], ['Veículos designados', veic]]);
  var corpo = '<p>Pelo presente instrumento particular, de um lado a <b>CONTRATANTE</b>, <b>' + h_(EMPRESA) + '</b>, neste ato representada por ' + repr + ', e de outro lado o(a) <b>CONTRATADO(A)</b>, <b>' + h_(m.nome) + '</b>, ID ' + h_(m.idPassaporte || '—') + ', ajustam o presente contrato, nos termos abaixo.</p>' + quadro +
    cl_('CLÁUSULA 1ª — DO OBJETO', ['O presente contrato regula a prestação de serviços do(a) CONTRATADO(A) à CONTRATANTE na função de <b>' + h_(cargo) + '</b>, conforme as atividades operacionais da empresa.']) +
    cl_('CLÁUSULA 2ª — DAS ATIVIDADES E DO TURNO', ['O(A) CONTRATADO(A) atuará no turno <b>' + h_(m.turno || 'a definir') + '</b>, executando o transporte e a entrega de mercadorias, a conferência de carga e o preenchimento do manifesto em cada viagem, seguindo as orientações da diretoria.']) +
    cl_('CLÁUSULA 3ª — DA REMUNERAÇÃO', ['A remuneração do(a) CONTRATADO(A) corresponde a um percentual do lucro líquido de cada unidade entregue, conforme a Tabela de Preços vigente da empresa, que pode ser atualizada pela CONTRATANTE.'].concat(tabela.map(function (t) { return '• ' + t; })).concat(['O pagamento será feito na conta bancária informada: <b>' + h_(m.conta || 'a informar') + '</b>.'])) +
    cl_('CLÁUSULA 4ª — DA CNH E DOS VEÍCULOS', ['O(A) CONTRATADO(A) compromete-se a manter a CNH regularizada e a usar os veículos da frota com responsabilidade, nos limites das rotas e tarefas designadas, comunicando imediatamente qualquer acidente ou avaria. Danos decorrentes de negligência ou imprudência serão apurados pela diretoria.']) +
    cl_('CLÁUSULA 5ª — DAS DESPESAS E DOS REEMBOLSOS', ['Despesas operacionais feitas em serviço (combustível, manutenção, pedágio e insumos) poderão ser reembolsadas mediante pedido no sistema da empresa, com foto do comprovante, valor e descrição, sujeito à aprovação do financeiro.']) +
    cl_('CLÁUSULA 6ª — DA CONDUTA E DAS ADVERTÊNCIAS', ['O descumprimento das normas da empresa poderá resultar em advertência registrada na ficha funcional. A reincidência poderá levar ao desligamento, a critério da diretoria.']) +
    cl_('CLÁUSULA 7ª — DO PERÍODO DE EXPERIÊNCIA', ['Os primeiros dias de atuação constituem período de experiência operacional, durante o qual o desempenho será acompanhado pelo RH.']) +
    cl_('CLÁUSULA 8ª — DO SIGILO', ['O(A) CONTRATADO(A) compromete-se a manter sigilo sobre contratos, valores, clientes e demais informações internas da CONTRATANTE.']) +
    cl_('CLÁUSULA 9ª — DA RESCISÃO', ['Qualquer das partes poderá encerrar este contrato mediante comunicação à outra. O desligamento será registrado na ficha funcional do(a) CONTRATADO(A).']);
  var html = pdfDoc_('CONTRATO DE TRABALHO / PRESTAÇÃO DE SERVIÇOS', 'Contrato — ' + m.nome + ' · ID ' + (m.idPassaporte || '—'), corpo,
    [[cf.ceo || 'Representante legal', EMPRESA + ' — CONTRATANTE'], [m.nome, 'CONTRATADO(A)']]);
  return htmlParaPdf_(html, 'Contrato-' + m.nome + '-' + (m.idPassaporte || ''));
}
// Envia um arquivo ao webhook (no tópico, se houver). Devolve '' se deu certo ou o erro.
function enviarArquivo_(chave, threadId, blob, emb) {
  var b = hookBase_(chave); if (!b) return 'Webhook não configurado.';
  var url = b + '?wait=true' + (threadId ? '&thread_id=' + threadId : ''), body = { embeds: [emb], allowed_mentions: { parse: [] } }, r = null;
  try {
    Utilities.sleep(900); // o tópico recém-criado leva um instante para aceitar mensagens
    for (var i = 0; i < 4; i++) {
      r = fetchDiscordRetry_(url, { method: 'post', muteHttpExceptions: true, payload: { payload_json: JSON.stringify(body), 'files[0]': blob } });
      var c = r.getResponseCode();
      if (c < 300) return '';
      if (c === 429) { var w = 3; try { w = Math.min(5, Number(JSON.parse(r.getContentText()).retry_after) || 3); } catch (x) {} Utilities.sleep(w * 1000 + 500); continue; }
      if (c >= 500 || c === 404) { Utilities.sleep(1500); continue; }
      break;
    }
    var e = errTxt_(r); nota_(chave, false, 'Envio de arquivo: ' + e); return e;
  } catch (x) { nota_(chave, false, 'Envio de arquivo: ' + x); return 'Exceção: ' + x; }
}
function enviarContratoEmpresa_(e) {
  try {
    var blob = contratoEmpresaPdf_(e);
    return enviarArquivo_(HOOKS.emp, e.tid, blob, { author: autor_('CONTRATOS · DOCUMENTO'), title: 'Contrato nº ' + (e.numero || '—') + ' — ' + e.nome, description: 'Contrato em PDF, com todas as informações e cláusulas.', color: 3447003, footer: { text: EMPRESA + ' | Contratos · ' + agora_() }, timestamp: new Date().toISOString() });
  } catch (x) { return 'Falha ao gerar o PDF: ' + x; }
}
function enviarContratoMembro_(m) {
  try {
    var blob = contratoMembroPdf_(m);
    return enviarArquivo_(HOOKS.rh, m.tid, blob, { author: autor_('CONTRATO DE TRABALHO'), title: 'Contrato — ' + m.nome, description: 'Contrato em PDF anexado. Guarde junto à ficha funcional.', color: 3447003, footer: { text: EMPRESA + ' | Gestão de Pessoal · ' + agora_() }, timestamp: new Date().toISOString() });
  } catch (x) { return 'Falha ao gerar o PDF: ' + x; }
}
function b64Pdf_(blob) { return { success: true, nome: blob.getName(), tipo: blob.getContentType() || 'application/pdf', base64: Utilities.base64Encode(blob.getBytes()) }; }
function contratoEmpresaPdf(senha, id) {
  try { if (!okP_(senha, 'fin')) return NAO_; var raw = P_().getProperty('E_' + id); if (!raw) return { success: false, message: 'Contrato não encontrado.' }; return b64Pdf_(contratoEmpresaPdf_(JSON.parse(raw))); }
  catch (e) { return { success: false, message: 'Erro ao gerar o PDF: ' + e }; }
}
function reenviarContratoEmpresa_i_(senha, id) {
  try {
    if (!okP_(senha, 'fin')) return NAO_;
    var raw = P_().getProperty('E_' + id); if (!raw) return { success: false, message: 'Contrato não encontrado.' };
    if (!hookBase_(HOOKS.emp)) return { success: false, message: 'Webhook de Empresas e contratos não está configurado.' };
    var e = JSON.parse(raw);
    if (!e.tid) { syncEmpresa_(e); P_().setProperty('E_' + id, JSON.stringify(e)); }
    var er = enviarContratoEmpresa_(e);
    if (er) return { success: false, message: 'O PDF não foi enviado: ' + er };
    e.contratoPdfEm = agora_(); P_().setProperty('E_' + id, JSON.stringify(e)); inv_();
    return { success: true, message: 'Contrato #' + e.numero + ' (PDF) enviado ao Discord.' };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}
function contratoMembroPdf(senha, id) {
  try { if (!okP_(senha, 'rh')) return NAO_; var raw = P_().getProperty('M_' + id); if (!raw) return { success: false, message: 'Membro não encontrado.' }; return b64Pdf_(contratoMembroPdf_(JSON.parse(raw))); }
  catch (e) { return { success: false, message: 'Erro ao gerar o PDF: ' + e }; }
}
function reenviarContratoMembro_i_(senha, id) {
  try {
    if (!okP_(senha, 'rh')) return NAO_;
    var raw = P_().getProperty('M_' + id); if (!raw) return { success: false, message: 'Membro não encontrado.' };
    var m = JSON.parse(raw);
    if (!m.tid) return { success: false, message: 'Esse membro ainda não tem tópico no Discord. Salve a ficha para criar.' };
    var er = enviarContratoMembro_(m);
    if (er) return { success: false, message: 'O PDF não foi enviado: ' + er };
    m.contratoPdfEm = agora_(); P_().setProperty('M_' + id, JSON.stringify(m)); inv_();
    return { success: true, message: 'Contrato de ' + m.nome + ' enviado ao canal dele no Discord.' };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}

/* ==================== ACESSO DE FUNCIONÁRIOS E REEMBOLSOS ==================== */
var REEMB_CATS = ['Combustível', 'Manutenção', 'Pedágio e insumos', 'Outros'];
function hashSenha_(s, salt) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + s, Utilities.Charset.UTF_8)); }
function hashToken_(token) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'TSP-SESSION-v1|' + String(token || ''), Utilities.Charset.UTF_8), out = '';
  for (var i = 0; i < bytes.length; i++) out += ('0' + (bytes[i] & 255).toString(16)).slice(-2);
  return out;
}
function lerSessao_(token) {
  if (!token) return null;
  var key = 'SESS_' + hashToken_(token), s = null;
  try { s = json_(key, null); } catch (e) {}
  if (!s || !s.exp || Number(s.exp) <= Date.now()) { if (s) P_().deleteProperty(key); return null; }
  return s;
}
function criarSessao_(tipo, usuario, membroId, perfil, manter) {
  var p = P_(), all = p.getProperties(), agora = Date.now(), max = manter ? 30 * 864e5 : 12 * 36e5;
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('SESS_') === 0) { try { var x = JSON.parse(all[k]); if (!x || Number(x.exp) <= agora) p.deleteProperty(k); } catch (e) { p.deleteProperty(k); } }
  });
  var token = 'TSP1_' + Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var sess = { tipo: tipo, usuario: usuario || '', membroId: membroId || '', perfil: perfil || '', criadoEm: agora, exp: agora + max };
  p.setProperty('SESS_' + hashToken_(token), JSON.stringify(sess));
  return token;
}
function revogarSessoes_(tipo, usuario, manterToken) {
  var p = P_(), all = p.getProperties(), keep = manterToken ? 'SESS_' + hashToken_(manterToken) : '';
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('SESS_') !== 0 || k === keep) return;
    try {
      var s = JSON.parse(all[k]);
      if ((!tipo || s.tipo === tipo) && (!usuario || s.usuario === usuario)) p.deleteProperty(k);
    } catch (e) { p.deleteProperty(k); }
  });
}
function encerrarSessao(token) {
  if (!token) return { success: true };
  P_().deleteProperty('SESS_' + hashToken_(token));
  return { success: true };
}
function userOk_(u) { return /^[a-z0-9._-]{3,30}$/.test(u); }
function acessoDe_(membroId) {
  var all = P_().getProperties(), ks = Object.keys(all);
  for (var i = 0; i < ks.length; i++) { if (ks[i].indexOf('U_') === 0) { try { var a = JSON.parse(all[ks[i]]); if (a.membroId === membroId) return a; } catch (e) {} } }
  return null;
}
function delAcessoDe_(membroId) { var a = acessoDe_(membroId); if (a) P_().deleteProperty('U_' + a.usuario); }
function loginFunc_(c) {
  if (c && c.token) {
    var sess = lerSessao_(c.token);
    if (!sess || sess.tipo !== 'func') return { ok: false, msg: 'Sessão expirada. Entre novamente.' };
    var rawA = P_().getProperty('U_' + sess.usuario), a = null;
    try { a = rawA ? JSON.parse(rawA) : null; } catch (e) {}
    if (!a || a.ativo === false || a.membroId !== sess.membroId) return { ok: false, msg: 'Acesso desativado. Entre novamente.' };
    var rawM = P_().getProperty('M_' + a.membroId), m = null;
    try { m = rawM ? JSON.parse(rawM) : null; } catch (e) {}
    if (!m || m.status === 'Demitido') return { ok: false, msg: 'Acesso encerrado.' };
    return { ok: true, a: a, m: m };
  }
  var u = String((c && c.u) || '').trim().toLowerCase(), s = String((c && c.s) || '');
  if (!u || !s) return { ok: false, msg: 'Informe usuário e senha.' };
  var ck = CacheService.getScriptCache(), key = 'ufails:' + u, n = Number(ck.get(key)) || 0;
  if (n >= 6) return { ok: false, msg: 'Muitas tentativas. Aguarde 10 minutos.' };
  var raw = P_().getProperty('U_' + u), a = null;
  if (raw) { try { a = JSON.parse(raw); } catch (e) {} }
  if (!a || hashSenha_(s, a.salt) !== a.hash) { ck.put(key, String(n + 1), 600); return { ok: false, msg: 'Usuário ou senha incorretos.' }; }
  if (a.ativo === false) return { ok: false, msg: 'Acesso desativado. Fale com a diretoria.' };
  var mr = P_().getProperty('M_' + a.membroId); if (!mr) return { ok: false, msg: 'Cadastro não encontrado. Fale com a diretoria.' };
  var m = JSON.parse(mr); if (m.status === 'Demitido') return { ok: false, msg: 'Acesso encerrado.' };
  ck.remove(key);
  return { ok: true, a: a, m: m };
}
function credFin_(cr) {
  cr = cr || {};
  if (cr.token) {
    var sess = lerSessao_(cr.token);
    if (!sess) return { ok: false, msg: 'Sessão expirada. Entre novamente.', auth: true };
    if (sess.tipo === 'admin') return { ok: true, quem: 'Diretoria', usuario: '' };
    var Lt = loginFunc_(cr); if (!Lt.ok) return { ok: false, msg: Lt.msg, auth: true };
    if (Lt.a.perfil !== 'financeiro') return { ok: false, msg: 'Sem permissão.' };
    return { ok: true, quem: Lt.m.nome, usuario: Lt.a.usuario };
  }
  if (cr.adm) return ok_(cr.adm) ? { ok: true, quem: 'Diretoria', usuario: '' } : { ok: false, msg: NAO_.message, auth: true };
  var L = loginFunc_(cr); if (!L.ok) return { ok: false, msg: L.msg, auth: true };
  if (L.a.perfil !== 'financeiro') return { ok: false, msg: 'Sem permissão.' };
  return { ok: true, quem: L.m.nome, usuario: L.a.usuario };
}
function salvarAcesso_i_(senha, membroId, d) {
  try {
    if (!okP_(senha, 'adm')) return NAO_; d = d || {};
    if (!P_().getProperty('M_' + membroId)) return { success: false, message: 'Membro não encontrado.' };
    var a = acessoDe_(membroId), pw = String(d.senha || ''), perfil = (d.perfil === 'financeiro' || d.perfil === 'rh') ? d.perfil : 'funcionario';
    if (!a) {
      var u = String(d.usuario || '').trim().toLowerCase();
      if (!userOk_(u)) return { success: false, message: 'Usuário: 3 a 30 caracteres (letras minúsculas, números, ponto, hífen ou _).' };
      if (P_().getProperty('U_' + u) || u === (P_().getProperty('ADMIN_USER') || '').toLowerCase()) return { success: false, message: 'Esse usuário já existe.' };
      if (pw.length < 6) return { success: false, message: 'A senha do funcionário precisa de ao menos 6 caracteres.' };
      a = { usuario: u, membroId: membroId, criadoEm: new Date().toISOString() };
    } else if (pw && pw.length < 6) return { success: false, message: 'A senha do funcionário precisa de ao menos 6 caracteres.' };
    if (pw) { a.salt = Utilities.getUuid(); a.hash = hashSenha_(pw, a.salt); }
    a.perfil = perfil; a.ativo = d.ativo !== false;
    P_().setProperty('U_' + a.usuario, JSON.stringify(a)); inv_();
    return { success: true, message: 'Acesso salvo. Usuário: ' + a.usuario + (pw ? ' (senha definida)' : '') };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function removerAcesso_i_(senha, membroId) {
  try { if (!okP_(senha, 'adm')) return NAO_; delAcessoDe_(membroId); inv_(); return { success: true, message: 'Acesso removido.' }; }
  catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function reembolsos_() {
  var all = P_().getProperties(), l = [];
  Object.keys(all).forEach(function (k) { if (k.indexOf('R_') === 0) { try { l.push(JSON.parse(all[k])); } catch (e) {} } });
  l.sort(function (a, b) { return String(b.criadoEm).localeCompare(String(a.criadoEm)); });
  return l;
}
function nomeReemb_(r) { var base = r.nome + ' — ' + r.servico + ' — ' + money_(r.valor); return cut_(P_().getProperty('BOT_TOKEN') ? '[' + String(r.status).toUpperCase() + '] ' + base : base, 100); }
function embReemb_(r) {
  var cor = r.status === 'Aprovado' ? 3066993 : r.status === 'Recusado' ? 15158332 : 15105570;
  var f = [
    { name: 'Funcionário', value: cut_(r.nome, 100) || '—', inline: true }, { name: 'Serviço', value: r.servico, inline: true }, { name: 'Valor', value: money_(r.valor), inline: true },
    { name: 'Data', value: fmtData_(r.data) || '—', inline: true }, { name: 'Veículo', value: veicComPlaca_(r.veiculo) || '—', inline: true }, { name: 'Situação', value: r.status, inline: true },
    { name: 'Descrição', value: cut_(r.descricao, 900) || '—', inline: false }];
  if (r.decididoPor) f.push({ name: r.status === 'Recusado' ? 'Recusado por' : 'Aprovado por', value: cut_(r.decididoPor + (r.decididoEm ? ' · ' + r.decididoEm : ''), 200), inline: false });
  if (r.motivo) f.push({ name: 'Observação do financeiro', value: cut_(r.motivo, 500), inline: false });
  var e = { author: autor_('REEMBOLSOS'), title: 'Reembolso — ' + r.nome, color: cor, description: '**' + String(r.status).toUpperCase() + '** · pedido #' + String(r.id).slice(-6).toUpperCase(), fields: f, footer: { text: EMPRESA + ' | Reembolsos · enviado em ' + dh_(r.criadoEm) }, timestamp: new Date().toISOString() };
  if (r.temFoto) e.image = { url: 'attachment://comprovante.jpg' };
  return e;
}
function evtReemb_(r) {
  var cor = r.status === 'Aprovado' ? 3066993 : 15158332;
  var f = [{ name: 'Funcionário', value: cut_(r.nome, 100) || '—', inline: true }, { name: 'Valor', value: money_(r.valor), inline: true }, { name: 'Decidido por', value: cut_(r.decididoPor, 100) || '—', inline: true }];
  if (r.motivo) f.push({ name: 'Observação', value: cut_(r.motivo, 500), inline: false });
  return { color: cor, author: autor_('REEMBOLSOS · ATUALIZAÇÃO'), title: r.status === 'Aprovado' ? 'Reembolso aprovado' : 'Reembolso recusado', description: 'O pedido de **' + cut_(r.nome, 80) + '** (' + money_(r.valor) + ') foi **' + r.status.toLowerCase() + '**.', fields: f, footer: { text: EMPRESA + ' | Reembolsos · ' + agora_() }, timestamp: new Date().toISOString() };
}
// Igual ao postar_, mas criando a mensagem COM arquivo anexo (foto do comprovante).
function postarArq_(chave, emb, threadName, blob, aviso) {
  var b = hookBase_(chave);
  if (!b) return { msgId: '', threadId: '', erro: 'Webhook não configurado.' };
  var modo = P_().getProperty('WHMODE_' + chave) || 'forum', ordem = modo === 'forum' ? ['forum', 'canal'] : ['canal', 'forum'], ult = null;
  try {
    for (var i = 0; i < 2; i++) {
      var m = ordem[i], body = { embeds: [emb] };
      if (m === 'forum') body.thread_name = cut_(threadName || 'Registro', 100);
      var mn = aviso ? mencao_(chave, aviso) : null; if (mn) { body.content = mn.content; body.allowed_mentions = mn.allowed_mentions; }
      var r = null, c = 0;
      for (var t = 0; t < 3; t++) {
        r = fetchDiscordRetry_(b + '?wait=true', { method: 'post', muteHttpExceptions: true, payload: { payload_json: JSON.stringify(body), 'files[0]': blob } });
        c = r.getResponseCode();
        if (c === 429) { var w = 3; try { w = Math.min(5, Number(JSON.parse(r.getContentText()).retry_after) || 3); } catch (x) {} Utilities.sleep(w * 1000 + 500); continue; }
        if (c >= 500) { Utilities.sleep(1200); continue; }
        break;
      }
      if (c < 300) {
        var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {}
        P_().setProperty('WHMODE_' + chave, m); nota_(chave, true, m === 'forum' ? 'Tópico criado.' : 'Mensagem criada.');
        return { msgId: j.id || '', threadId: m === 'forum' ? (j.channel_id || j.id || '') : '' };
      }
      var code = errCode_(r); ult = r;
      if ((m === 'forum' && code === 220003) || (m === 'canal' && code === 220001)) continue;
      break;
    }
    nota_(chave, false, errTxt_(ult));
    return { msgId: '', threadId: '', erro: errTxt_(ult) };
  } catch (e) { nota_(chave, false, String(e)); return { msgId: '', threadId: '', erro: 'Exceção: ' + e }; }
}
function funcMeus(c) {
  try {
    var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true };
    return { success: true, nome: L.m.nome, cargo: L.m.status, usuario: L.a.usuario, perfil: L.a.perfil, cats: REEMB_CATS,
      vehicles: vehicles_().map(function (v) { return { id: v.id, name: v.name, plate: v.plate || '' }; }),
      reembolsos: reembolsos_().filter(function (r) { return r.membroId === L.m.id; }) };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function funcEnviarReembolso_i_(c, d) {
  try {
    var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true };
    if (!rate_()) return { success: false, message: 'Muitos envios no momento. Tente de novo em instantes.' };
    d = d || {};
    var r = { id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), criadoEm: new Date().toISOString(), membroId: L.m.id, nome: L.m.nome, usuario: L.a.usuario, status: 'Pendente', msgId: '', tid: '', temFoto: false };
    r.data = /^\d{4}-\d{2}-\d{2}$/.test(String(d.data)) ? d.data : hojeSP_();
    r.servico = REEMB_CATS.indexOf(d.servico) >= 0 ? d.servico : 'Outros';
    r.descricao = cut_(d.descricao, 300); r.veiculo = cut_(d.veiculo, 60);
    r.valor = Math.round(num_(d.valor, 999999999));
    if (!r.descricao) return { success: false, message: 'Descreva o que foi feito.' };
    if (!r.valor) return { success: false, message: 'Informe o valor.' };
    var mt = String(d.foto || '').match(RE_IMG);
    if (!mt) return { success: false, message: 'Anexe a foto do comprovante.' };
    if (mt[2].length > 3000000) return { success: false, message: 'A foto ficou grande demais. Tente outra.' };
    if (!hookBase_(HOOKS.reemb)) return { success: false, message: 'O envio de reembolsos ainda não foi configurado pela diretoria (webhook de Reembolsos).' };
    var bytes = Utilities.base64Decode(mt[2]);
    r.temFoto = true; // a foto fica guardada no próprio Discord
    var p = postarArq_(HOOKS.reemb, embReemb_(r), nomeReemb_(r), Utilities.newBlob(bytes, 'image/jpeg', 'comprovante.jpg'), 'Novo pedido de reembolso: ' + r.nome + ' (' + money_(r.valor) + ')');
    if (p.erro) return { success: false, message: 'Não consegui enviar o pedido ao Discord: ' + p.erro + '. Tente de novo ou avise a diretoria.' };
    r.msgId = p.msgId; r.tid = p.threadId;
    P_().setProperty('R_' + r.id, JSON.stringify(r)); inv_();
    return { success: true, message: 'Pedido enviado! O financeiro vai analisar.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function reembListar(cr) {
  try { var f = credFin_(cr); if (!f.ok) return { success: false, message: f.msg, auth: f.auth }; return { success: true, reembolsos: reembolsos_(), quem: f.quem }; }
  catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function reembFoto(cr, id) {
  try {
    var raw = P_().getProperty('R_' + id); if (!raw) return { success: false, message: 'Pedido não encontrado.' };
    var r = JSON.parse(raw), f = credFin_(cr);
    if (!f.ok) { var L = (cr && !cr.adm) ? loginFunc_(cr) : { ok: false }; if (!(L.ok && L.m.id === r.membroId)) return { success: false, message: f.msg || 'Sem permissão.', auth: !!f.auth }; }
    if (!r.temFoto || !r.msgId) return { success: false, message: 'Sem comprovante.' };
    var base = hookBase_(HOOKS.reemb); if (!base) return { success: false, message: 'Webhook de Reembolsos não configurado.' };
    // a foto está anexada na mensagem do Discord; busca o link atual da mensagem e baixa a imagem
    var mr = UrlFetchApp.fetch(base + '/messages/' + r.msgId + (r.tid ? '?thread_id=' + r.tid : ''), { muteHttpExceptions: true });
    if (mr.getResponseCode() !== 200) return { success: false, message: 'O comprovante não está mais no Discord (' + errTxt_(mr) + ').' };
    var at = (JSON.parse(mr.getContentText()).attachments || [])[0];
    if (!at) return { success: false, message: 'O comprovante não está mais no Discord.' };
    var ir = UrlFetchApp.fetch(at.url, { muteHttpExceptions: true });
    if (ir.getResponseCode() !== 200) return { success: false, message: 'Não consegui baixar o comprovante do Discord.' };
    return { success: true, foto: 'data:' + (at.content_type || 'image/jpeg') + ';base64,' + Utilities.base64Encode(ir.getBlob().getBytes()) };
  } catch (e) { return { success: false, message: 'Erro ao abrir o comprovante: ' + e }; }
}
function reembDecidir_i_(cr, id, dec, motivo) {
  try {
    var f = credFin_(cr); if (!f.ok) return { success: false, message: f.msg, auth: f.auth };
    var raw = P_().getProperty('R_' + id); if (!raw) return { success: false, message: 'Pedido não encontrado.' };
    var r = JSON.parse(raw);
    if (dec !== 'Aprovado' && dec !== 'Recusado') return { success: false, message: 'Decisão inválida.' };
    if (f.usuario && f.usuario === r.usuario) return { success: false, message: 'Você não pode decidir o seu próprio reembolso.' };
    if (r.status !== 'Pendente') return { success: false, message: 'Esse pedido já foi ' + String(r.status).toLowerCase() + '.' };
    motivo = cut_(motivo, 300);
    if (dec === 'Recusado' && !motivo) return { success: false, message: 'Informe o motivo da recusa.' };
    r.status = dec; r.motivo = motivo; r.decididoPor = f.quem; r.decididoEm = agora_();
    if (dec === 'Aprovado') {
      var g = { id: 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), criadoEm: new Date().toISOString(), data: hojeSP_(), descricao: cut_('Reembolso — ' + r.nome + ': ' + r.descricao, 120), categoria: r.servico, valor: r.valor, veiculo: r.veiculo || '', reembId: r.id };
      P_().setProperty('G_' + g.id, JSON.stringify(g)); r.gastoId = g.id;
    }
    P_().setProperty('R_' + id, JSON.stringify(r)); inv_();
    var ev = '';
    if (hookBase_(HOOKS.reemb)) {
      var pr = postar_(embReemb_(r), { msgId: r.msgId, threadId: r.tid, threadName: nomeReemb_(r) }, HOOKS.reemb);
      r.msgId = pr.msgId; r.tid = pr.threadId;
      if (r.tid) renomear_(r.tid, nomeReemb_(r));
      ev = evento_(HOOKS.reemb, r.tid, evtReemb_(r));
      if (!ev && pr.erro) ev = pr.erro;
      P_().setProperty('R_' + id, JSON.stringify(r));
    }
    return { success: true, discordOk: !ev, message: 'Reembolso ' + dec.toLowerCase() + (dec === 'Aprovado' ? ' e lançado em Gastos.' : '.') + (ev ? ' Mas o aviso no Discord falhou: ' + ev : '') };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function excluirReembolsosLote_i_(senha, ids, apagarTopico) {
  try {
    if (!okP_(senha, 'fin')) return NAO_;
    ids = lote_(ids); if (!ids.length) return { success: false, message: 'Nada selecionado.' };
    var p = P_(), n = 0;
    ids.forEach(function (id) {
      var raw = p.getProperty('R_' + id); if (!raw) return;
      var r = {}; try { r = JSON.parse(raw); } catch (x) {}
      if (apagarTopico && r.tid) { if (!apagarTopico_(r.tid)) apagarMsg_(HOOKS.reemb, r.msgId, r.tid); Utilities.sleep(300); }
      p.deleteProperty('R_' + id); n++;
    });
    inv_(); return { success: true, message: n + ' pedido(s) excluído(s).' };
  } catch (err) { return { success: false, message: 'Erro: ' + err }; }
}

function funcTrocarSenha_i_(c, nova) {
  try {
    var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true };
    nova = String(nova || '');
    if (nova.length < 6) return { success: false, message: 'A nova senha precisa de ao menos 6 caracteres.' };
    var a = L.a; a.salt = Utilities.getUuid(); a.hash = hashSenha_(nova, a.salt);
    P_().setProperty('U_' + a.usuario, JSON.stringify(a)); revogarSessoes_('func', a.usuario, c && c.token ? c.token : '');
    return { success: true, message: 'Senha alterada.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function funcCancelarReembolso_i_(c, id) {
  try {
    var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true };
    var raw = P_().getProperty('R_' + String(id).replace(/[^\w-]/g, '')); if (!raw) return { success: false, message: 'Pedido não encontrado.' };
    var r = JSON.parse(raw);
    if (r.membroId !== L.m.id) return { success: false, message: 'Pedido não encontrado.' };
    if (r.status !== 'Pendente') return { success: false, message: 'Só dá para cancelar pedidos que ainda estão pendentes.' };
    if (r.msgId && hookBase_(HOOKS.reemb)) { if (!(r.tid && apagarTopico_(r.tid))) apagarMsg_(HOOKS.reemb, r.msgId, r.tid); }
    P_().deleteProperty('R_' + r.id); inv_();
    return { success: true, message: 'Pedido cancelado.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function usoProps_() {
  var all = P_().getProperties(), ks = Object.keys(all), bytes = 0;
  ks.forEach(function (k) { bytes += k.length + String(all[k]).length; });
  return { bytes: bytes, pct: Math.min(100, Math.round(bytes / (500 * 1024) * 100)), itens: ks.length };
}
function reembAntigos_(dias) {
  var lim = Date.now() - dias * 864e5;
  return reembolsos_().filter(function (r) { return r.status !== 'Pendente' && new Date(r.criadoEm).getTime() < lim; });
}
function getUso(senha) {
  if (!okP_(senha, 'adm')) return NAO_;
  var u = usoProps_(); u.success = true; var a = antigos_(90); u.arquivaveis = a.reemb.length + a.solic.length + a.ocorr.length; return u;
}
function limparReembolsosAntigos_i_(senha, dias) {
  try {
    if (!okP_(senha, 'adm')) return NAO_;
    dias = Math.max(30, Number(dias) || 90);
    var l = reembAntigos_(dias); l.forEach(function (r) { P_().deleteProperty('R_' + r.id); });
    inv_(); return { success: true, message: l.length + ' pedido(s) antigo(s) apagado(s).' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}

/* ==================== PERMISSÕES E REGISTRO DE AÇÕES ==================== */
// Quem entra com a senha de administrador (CEO) acessa tudo. Contas de funcionário têm um perfil:
// funcionario = só a própria área; rh = RH e Operação; financeiro = Financeiro.
var PERFIS = { funcionario: [], rh: ['rh', 'ops'], financeiro: ['fin'] };
function areasDe_(c) {
  if (!c) return null;
  if (typeof c === 'object' && c.token) {
    var sess = lerSessao_(c.token);
    if (!sess) return null;
    if (sess.tipo === 'admin') return ['rh', 'fin', 'ops', 'adm'];
    if (sess.tipo === 'func') { var atual = loginFunc_(c); return atual.ok ? (PERFIS[atual.a.perfil] || []) : null; }
    return null;
  }
  if (typeof c === 'object' && !c.adm && !c.u) return null;
  if (typeof c === 'object' && !c.adm) { var L = loginFunc_(c); if (!L.ok) return null; return PERFIS[L.a.perfil] || []; }
  var pw = (typeof c === 'object') ? c.adm : c;
  return ok_(pw) ? ['rh', 'fin', 'ops', 'adm'] : null;
}
function okP_(c, area) {
  var ar = areasDe_(c); if (!ar) return false;
  return area === 'painel' ? ar.length > 0 : ar.indexOf(area) >= 0;
}
function quem_(c) {
  try {
    if (c && typeof c === 'object' && c.token) {
      var sess = lerSessao_(c.token);
      if (sess && sess.tipo === 'func') {
        var a0 = JSON.parse(P_().getProperty('U_' + sess.usuario)), m0 = JSON.parse(P_().getProperty('M_' + a0.membroId));
        return m0.nome + ' (' + (a0.perfil || 'funcionario') + ')';
      }
      return 'Diretoria (CEO)';
    }
    if (c && typeof c === 'object' && !c.adm) {
      var a = JSON.parse(P_().getProperty('U_' + String(c.u || '').trim().toLowerCase())), m = JSON.parse(P_().getProperty('M_' + a.membroId));
      return m.nome + ' (' + (a.perfil || 'funcionario') + ')';
    }
  } catch (e) {}
  return 'Diretoria (CEO)';
}
// Envia a ação ao Discord (histórico completo). Em canal de fórum cria um único tópico "Registro de ações".
function logDiscord_(ent) {
  var b = hookBase_(HOOKS.log); if (!b) return;
  try {
    var p = P_(), tid = p.getProperty('LOG_TID') || '';
    var body = { allowed_mentions: { parse: [] }, embeds: [{ color: 3447003, author: { name: EMPRESA.toUpperCase() + ' · REGISTRO DE AÇÕES' }, title: cut_(ent.a, 100), description: cut_(ent.d, 300) || undefined, fields: [{ name: 'Quem', value: cut_(ent.q, 100) || '—', inline: true }, { name: 'Quando', value: ent.t, inline: true }], footer: { text: EMPRESA } }] };
    var envia = function (bd, thread) { return fetchDiscordRetry_(b + '?wait=true' + (thread ? '&thread_id=' + thread : ''), { method: 'post', contentType: 'application/json', payload: JSON.stringify(bd), muteHttpExceptions: true }); };
    var r = envia(body, tid);
    if (r.getResponseCode() >= 400 && !tid && errCode_(r) === 220003) {
      body.thread_name = 'Registro de ações'; r = envia(body, '');
      if (r.getResponseCode() < 300) { var j = JSON.parse(r.getContentText()); p.setProperty('LOG_TID', j.channel_id || j.id || ''); }
    }
  } catch (e) {}
}
function reg_(c, acao, det, enviarDiscord) {
  try {
    var p = P_(), k = 'Z_' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    var ent = { t: agora_(), q: quem_(c), a: acao, d: cut_(det, 160) }; p.setProperty(k, JSON.stringify(ent));
    if (enviarDiscord !== false) logDiscord_(ent);
    if (Math.random() < 0.15) { var ks = Object.keys(p.getProperties()).filter(function (x) { return x.indexOf('Z_') === 0; }).sort(); for (var i = 0; i < ks.length - 30; i++) p.deleteProperty(ks[i]); }
  } catch (e) {}
}
function comAcao_(nome, args, fn) {
  var r = fn.apply(null, args);
  try {
    if (r && r.success) {
      var a = ACOES[nome] || [nome, 0];
      var rotina = (nome === 'updateMember' || nome === 'updateCandidate') && r.notificacaoImportante === false;
      reg_(args[a[1] || 0], a[0], r.message || '', !rotina);
    }
  } catch (e) {}
  return r;
}
function getLog(senha) {
  if (!okP_(senha, 'adm')) return NAO_;
  var all = P_().getProperties(), ks = Object.keys(all).filter(function (k) { return k.indexOf('Z_') === 0; }).sort().reverse().slice(0, 150), l = [];
  ks.forEach(function (k) { try { l.push(JSON.parse(all[k])); } catch (e) {} });
  return { success: true, log: l };
}
function listarAcessos(senha) {
  if (!okP_(senha, 'adm')) return NAO_;
  var mem = {}; colecao_('M_').forEach(function (m) { mem[m.id] = m; });
  var l = colecao_('U_').map(function (a) { var m = mem[a.membroId] || {}; return { usuario: a.usuario, membroId: a.membroId, nome: m.nome || '(ficha removida)', cargo: m.status || '', perfil: a.perfil || 'funcionario', ativo: a.ativo !== false }; });
  l.sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); });
  return { success: true, acessos: l };
}

/* ==================== DADOS NOVOS: coleções, caixa, metas, estimativa ==================== */
var ENTRADA_CATS = ['Venda', 'Aporte', 'Prêmio ou evento', 'Ajuste de caixa', 'Outros'];
var AUS_TIPOS = ['Folga', 'Ausência justificada', 'Atestado', 'Férias'];
var OCO_TIPOS = ['Acidente', 'Avaria no veículo', 'Avaria na carga', 'Multa ou infração', 'Roubo ou furto', 'Outro'];
var OCO_ST = ['Aberta', 'Em análise', 'Resolvida'];
var VEIC_ST = ['Disponível', 'Em uso', 'Em manutenção', 'Indisponível'];
var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function colecao_(prefixo, ordem) {
  var all = P_().getProperties(), l = [];
  Object.keys(all).forEach(function (k) { if (k.indexOf(prefixo) === 0) { try { l.push(JSON.parse(all[k])); } catch (e) {} } });
  if (ordem) l.sort(ordem);
  return l;
}
function porCriado_(a, b) { return String(b.criadoEm).localeCompare(String(a.criadoEm)); }
function entradas_() { return colecao_('N_', function (a, b) { return String(b.data).localeCompare(String(a.data)) || porCriado_(a, b); }); }
function solics_() { return colecao_('S_', porCriado_); }
function ocors_() { return colecao_('O_', porCriado_); }
function novoId_(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
function tsT_(t) { try { return Utilities.parseDate(String(t), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm').getTime(); } catch (e) { return 0; } }
function caixa_() { var c = json_('CAIXA', null) || { valor: 0, atualizadoEm: '', por: '' }; if (!c.ts && c.atualizadoEm) c.ts = tsT_(c.atualizadoEm); delete c.hist; return c; }
// Tudo o que o sistema registrou depois de um instante (recebimentos de contratos + entradas avulsas − gastos).
function movimentoDesde_(ts, empList, entList, gasList) {
  var rec = 0, ent = 0, gas = 0;
  (empList || empresas_()).forEach(function (e) { (e.hist || []).forEach(function (h) { if ((h.ts || tsT_(h.t)) > ts) rec += h.v || 0; }); });
  (entList || entradas_()).forEach(function (n) { if (new Date(n.criadoEm).getTime() > ts) ent += n.valor || 0; });
  (gasList || gastos_()).forEach(function (x) { if (new Date(x.criadoEm).getTime() > ts) gas += x.valor || 0; });
  return { rec: rec, ent: ent, gas: gas, liquido: rec + ent - gas };
}
function caixaInfo_(empList, entList, gasList) {
  var c = caixa_(), r = { valor: c.valor || 0, atualizadoEm: c.atualizadoEm || '', por: c.por || '', ts: c.ts || 0, esperado: null, mov: null };
  if (c.ts) { r.mov = movimentoDesde_(c.ts, empList, entList, gasList); r.esperado = r.valor + r.mov.liquido; }
  return r;
}
function caixaHist_(n) { return colecao_('K_', function (a, b) { return (b.ts || 0) - (a.ts || 0); }).slice(0, n || 120); }
function metas_() { var m = json_('METAS', { receita: 0, orcamento: {} }); m.orcamento = m.orcamento || {}; return m; }
function mesDe_(iso) { return String(iso || '').slice(0, 7); }

function estimativaFinanceira_(empresas, gastos, entradas, reemb, caixa, hoje, semanas) {
  var mesAtual = hoje.slice(0, 7), segHoje = segundaDe_(hoje);
  var ano = Number(mesAtual.slice(0, 4)), mesNum = Number(mesAtual.slice(5, 7));
  var diasNoMes = new Date(ano, mesNum, 0).getDate(), diaHoje = Number(hoje.slice(8, 10));
  var diasRestantesMes = Math.max(0, diasNoMes - diaHoje);
  var fimMesIso = mesAtual + '-' + ('0' + diasNoMes).slice(-2), em7dIso = addDias_(hoje, 7), em14dIso = addDias_(hoje, 14);
  if (!semanas) {
    semanas = [];
    for (var i = 7; i >= 0; i--) { var ini = addDias_(segHoje, -7 * i), fim = addDias_(ini, 6); semanas.push({ ini: ini, fim: fim, recebidoOp: 0, gastoOp: 0 }); }
    var bkt = function (iso) { for (var x = 0; x < semanas.length; x++) if (iso >= semanas[x].ini && iso <= semanas[x].fim) return x; return -1; };
    empresas.forEach(function (e) { (e.hist || []).forEach(function (h) { var b = bkt(h.data || isoDeT_(h.t)); if (b >= 0) semanas[b].recebidoOp += h.v || 0; }); });
    entradas.forEach(function (n) { if (!isAjuste_(n)) { var b = bkt(n.data); if (b >= 0) semanas[b].recebidoOp += n.valor || 0; } });
    gastos.forEach(function (g) { if (!isAjuste_(g)) { var b = bkt(g.data); if (b >= 0) semanas[b].gastoOp += g.valor || 0; } });
  }
  // Média ponderada dos gastos operacionais (exclui "Ajuste de caixa" e ignora semanas vazias antes do início da operação)
  var primeiroIdx = -1;
  for (var w = 0; w < semanas.length - 1; w++) {
    if (semanas[w].recebidoOp > 0 || semanas[w].gastoOp > 0) { primeiroIdx = w; break; }
  }
  var somaPond = 0, somaPesos = 0, semanasBase = 0;
  if (primeiroIdx >= 0) {
    for (var w2 = primeiroIdx; w2 < semanas.length - 1; w2++) {
      var dist = (semanas.length - 1) - w2; // 1 = última semana fechada ... 7 = mais antiga
      var peso = dist <= 4 ? 2 : 1;
      somaPond += (semanas[w2].gastoOp || 0) * peso;
      somaPesos += peso;
      semanasBase++;
    }
  }
  var gastoAtualSemOp = semanas[semanas.length - 1].gastoOp || 0;
  var diasNaSem = dowSeg_(hoje) + 1;
  var ritmoAtualSem = Math.round(gastoAtualSemOp / Math.max(1, diasNaSem) * 7);
  var gastoSemanalEst = somaPesos > 0 ? Math.round(somaPond / somaPesos) : ritmoAtualSem;
  var gastoDiarioEst = gastoSemanalEst / 7;

  // Contratos ativos: atrasados + próximos 7 dias + restante do mês + curva diária de 14 dias
  var ativos = empresas.filter(function (e) { return e.status === 'Ativo'; });
  var esperadoSemana = ativos.reduce(function (s, e) { return s + (e.valor || 0); }, 0);
  var aReceberAtrasado = 0, contratosAtrasados = 0, aReceber7d = 0, aReceberRestanteMes = 0, eventos14d = {};
  ativos.forEach(function (e) {
    var val = e.valor || 0, pend = pendenciasSemanais_(e, hoje);
    if (pend > 0) { aReceberAtrasado += pend * val; contratosAtrasados++; }
    var d = primeiroVencimento_(e), guard = 0;
    while (d && d <= hoje && guard++ < 60) d = addDias_(d, 7);
    guard = 0;
    while (d && d <= (em14dIso > fimMesIso ? em14dIso : fimMesIso) && guard++ < 20) {
      if (d <= em7dIso) aReceber7d += val;
      if (d <= fimMesIso) aReceberRestanteMes += val;
      if (d <= em14dIso) eventos14d[d] = (eventos14d[d] || 0) + val;
      d = addDias_(d, 7);
    }
  });

  // Receitas e gastos operacionais do mês atual
  var recMesOp = 0, gasMesOp = 0, ajGasto30 = 0, ajEnt30 = 0, ha30 = addDias_(hoje, -29);
  empresas.forEach(function (e) { (e.hist || []).forEach(function (h) { if (mesDe_(h.data || isoDeT_(h.t)) === mesAtual) recMesOp += h.v || 0; }); });
  entradas.forEach(function (n) {
    if (mesDe_(n.data) === mesAtual && !isAjuste_(n)) recMesOp += n.valor || 0;
    if (isAjuste_(n) && n.data >= ha30) ajEnt30 += n.valor || 0;
  });
  gastos.forEach(function (g) {
    if (mesDe_(g.data) === mesAtual && !isAjuste_(g)) gasMesOp += g.valor || 0;
    if (isAjuste_(g) && g.data >= ha30) ajGasto30 += g.valor || 0;
  });

  // Reembolsos pendentes comprometem o caixa futuro
  var reembPendN = 0, reembPendV = 0;
  reemb.forEach(function (r) { if (r.status === 'Pendente') { reembPendN++; reembPendV += r.valor || 0; } });

  var caixaBase = caixa.esperado != null ? caixa.esperado : (caixa.valor || 0);
  var caixaLiquido = caixaBase - reembPendV;
  var gastoRestanteMesEst = Math.round(gastoDiarioEst * diasRestantesMes);
  var receitaMesEst = recMesOp + aReceberAtrasado + aReceberRestanteMes;
  var gastoMesEst = gasMesOp + gastoRestanteMesEst + reembPendV;
  var lucroMesEst = receitaMesEst - gastoMesEst;
  var caixa7dEst = Math.round(caixaLiquido + aReceberAtrasado + aReceber7d - gastoSemanalEst);
  var caixa7dSemAtraso = Math.round(caixaLiquido + aReceber7d - gastoSemanalEst);
  var caixaFimMesEst = Math.round(caixaLiquido + aReceberAtrasado + aReceberRestanteMes - gastoRestanteMesEst);
  var saldoSemanalOp = esperadoSemana - gastoSemanalEst;
  var ticketMedio = ativos.length ? esperadoSemana / ativos.length : 0;
  var contratosEquilibrio = ticketMedio > 0 ? Math.ceil(gastoSemanalEst / ticketMedio) : null;
  var runwayDias = (saldoSemanalOp < 0 && caixaLiquido > 0) ? Math.floor(caixaLiquido / (-saldoSemanalOp / 7)) : null;

  // Curva projetada para os próximos 14 dias
  var projecao14d = [], cur = caixaLiquido;
  for (var d = 1; d <= 14; d++) {
    var isoD = addDias_(hoje, d), entD = eventos14d[isoD] || 0;
    cur = cur + entD - gastoDiarioEst;
    projecao14d.push({ data: isoD, lab: fmtData_(isoD).slice(0, 5), v: Math.round(cur), entrada: entD, gasto: Math.round(gastoDiarioEst) });
  }

  return {
    caixaBase: caixaBase, reembPendN: reembPendN, reembPendV: reembPendV, caixaLiquido: caixaLiquido,
    esperadoSemana: esperadoSemana, gastoSemanalEst: gastoSemanalEst, gastoDiarioEst: Math.round(gastoDiarioEst),
    saldoSemanalOp: saldoSemanalOp, semanasBase: semanasBase,
    aReceberAtrasado: aReceberAtrasado, contratosAtrasados: contratosAtrasados,
    aReceber7d: aReceber7d, aReceberRestanteMes: aReceberRestanteMes,
    diasRestantesMes: diasRestantesMes, gastoRestanteMesEst: gastoRestanteMesEst,
    recMesOp: recMesOp, gasMesOp: gasMesOp, receitaMesEst: receitaMesEst, gastoMesEst: gastoMesEst, lucroMesEst: lucroMesEst,
    caixa7dEst: caixa7dEst, caixa7dSemAtraso: caixa7dSemAtraso, caixaFimMesEst: caixaFimMesEst,
    contratosAtivos: ativos.length, contratosEquilibrio: contratosEquilibrio, runwayDias: runwayDias,
    ajuste30dGasto: ajGasto30, ajuste30dEntrada: ajEnt30, ajuste30dLiquido: ajEnt30 - ajGasto30,
    projecao14d: projecao14d
  };
}

function getCaixa(cr) {
  if (!okP_(cr, 'fin')) return NAO_;
  var emp = empresas_(), ent = entradas_(), gas = gastos_(), ree = reembolsos_(), cx = caixaInfo_(emp, ent, gas);
  return { success: true, caixa: cx, estimativa: estimativaFinanceira_(emp, gas, ent, ree, cx, hojeSP_()), hist: caixaHist_(120), entradas: ent.slice(0, 300), cats: ENTRADA_CATS };
}
// O caixa do jogo é a realidade. Ao informá-lo, o sistema compara com o que esperava (caixa anterior + movimento registrado)
// e, por padrão, lança a diferença como "Ajuste de caixa" (entrada ou gasto) para que as contas sempre batam.
function salvarCaixa_i_(cr, d) {
  try {
    if (!okP_(cr, 'fin')) return NAO_; d = d || {};
    if (String(d.valor == null ? '' : d.valor).trim() === '') return { success: false, message: 'Informe o valor do caixa.' };
    var v = Math.round(num_(d.valor, 999999999999)), c = caixa_(), q = quem_(cr), ant = c.valor || 0, p = P_();
    var primeira = !c.ts, esperado = ant, dif = 0, aj = '';
    if (!primeira) { esperado = ant + movimentoDesde_(c.ts).liquido; dif = v - esperado; }
    if (!primeira && dif !== 0 && d.ajustar !== false && d.ajustar !== 'false') {
      var iso = new Date().toISOString();
      if (dif > 0) { var n = { id: novoId_('n'), criadoEm: iso, data: hojeSP_(), descricao: 'Ajuste de caixa (diferença do jogo)', categoria: 'Ajuste de caixa', valor: dif, ajuste: true }; p.setProperty('N_' + n.id, JSON.stringify(n)); aj = 'lançada como entrada'; }
      else { var g = { id: novoId_('g'), criadoEm: iso, data: hojeSP_(), descricao: 'Ajuste de caixa (diferença do jogo)', categoria: 'Ajuste de caixa', valor: -dif, veiculo: '', ajuste: true }; p.setProperty('G_' + g.id, JSON.stringify(g)); aj = 'lançada como gasto'; }
    }
    var ts = Date.now();
    p.setProperty('K_' + ts.toString(36) + Math.floor(Math.random() * 1296).toString(36), JSON.stringify({ t: agora_(), ts: ts, v: v, esperado: primeira ? null : esperado, dif: dif, ajustado: !!aj, por: q, nota: cut_(d.nota, 80) }));
    var ks = Object.keys(p.getProperties()).filter(function (k) { return k.indexOf('K_') === 0; }).sort();
    for (var i = 0; i < ks.length - 200; i++) p.deleteProperty(ks[i]);
    c.valor = v; c.ts = ts; c.atualizadoEm = agora_(); c.por = q;
    p.setProperty('CAIXA', JSON.stringify(c)); inv_();
    var msg = 'Caixa atualizado para ' + money_(v) + (primeira ? ' (valor inicial).' : ' (o sistema esperava ' + money_(esperado) + ').');
    if (!primeira) msg += dif === 0 ? ' As contas já batiam.' : ' Diferença de ' + (dif > 0 ? '+' : '−') + money_(Math.abs(dif)) + (aj ? ' ' + aj + ' em "Ajuste de caixa" para as contas baterem.' : ' NÃO lançada como ajuste.');
    return { success: true, message: msg };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function addEntrada_i_(cr, d) {
  try {
    if (!okP_(cr, 'fin')) return NAO_; d = d || {};
    var n = { id: novoId_('n'), criadoEm: new Date().toISOString() };
    n.data = /^\d{4}-\d{2}-\d{2}$/.test(String(d.data)) ? d.data : hojeSP_();
    n.descricao = cut_(d.descricao, 120); n.categoria = ENTRADA_CATS.indexOf(d.categoria) >= 0 ? d.categoria : 'Outros';
    n.valor = Math.round(num_(d.valor, 999999999));
    if (n.categoria === 'Ajuste de caixa') n.ajuste = true;
    if (!n.descricao) return { success: false, message: 'Descreva a entrada.' };
    if (!n.valor) return { success: false, message: 'Informe o valor da entrada.' };
    P_().setProperty('N_' + n.id, JSON.stringify(n)); inv_();
    return { success: true, message: 'Entrada de ' + money_(n.valor) + ' registrada (' + n.descricao + ').' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function excluirEntradasLote_i_(cr, ids) {
  try {
    if (!okP_(cr, 'fin')) return NAO_;
    ids = lote_(ids); if (!ids.length) return { success: false, message: 'Nada selecionado.' };
    var p = P_(), n = 0; ids.forEach(function (id) { if (p.getProperty('N_' + id)) { p.deleteProperty('N_' + id); n++; } });
    inv_(); return { success: true, message: n + ' entrada(s) excluída(s).' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function salvarMetas_i_(cr, d) {
  try {
    if (!okP_(cr, 'fin')) return NAO_; d = d || {};
    var m = { receita: Math.round(num_(d.receita, 999999999)), orcamento: {} };
    GASTO_CATS.forEach(function (c) { var v = Math.round(num_((d.orcamento || {})[c], 999999999)); if (v) m.orcamento[c] = v; });
    P_().setProperty('METAS', JSON.stringify(m)); inv_();
    return { success: true, message: 'Metas salvas.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function gastoPorCat_(ym) { var m = {}; gastos_().forEach(function (g) { if (mesDe_(g.data) === ym) m[g.categoria] = (m[g.categoria] || 0) + (g.valor || 0); }); return m; }
function receitaMes_(ym) {
  var c = 0, e = 0;
  empresas_().forEach(function (x) { (x.hist || []).forEach(function (h) { if (mesDe_(h.data || isoDeT_(h.t)) === ym) c += h.v || 0; }); });
  entradas_().forEach(function (n) { if (mesDe_(n.data) === ym) e += n.valor || 0; });
  return { contratos: c, entradas: e, total: c + e };
}
// Custo real por veículo: ignora "Ajuste de caixa" e despesas sem veículo vinculado.
function custosVeiculo_(ym) {
  var m = {}, placas = {}, statusV = {};
  vehicles_().forEach(function (v) {
    placas[v.name] = v.plate || '';
    statusV[v.name] = v.status || 'Disponível';
    m[v.name] = { nome: v.name, plate: v.plate || '', status: v.status || 'Disponível', mes: 0, total: 0, n: 0 };
  });
  gastos_().forEach(function (g) {
    if (isAjuste_(g)) return;
    var k = String(g.veiculo || '').trim();
    if (!k) return;
    var o = m[k] || (m[k] = { nome: k, plate: placas[k] || '', status: statusV[k] || '', mes: 0, total: 0, n: 0 });
    o.total += g.valor || 0; o.n++;
    if (mesDe_(g.data) === ym) o.mes += g.valor || 0;
  });
  return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.total - a.total; });
}
function resumoExtrasGasto_(ym) {
  var geralMes = 0, geralTotal = 0, geralN = 0, ajMes = 0, ajTotal = 0, ajN = 0;
  gastos_().forEach(function (g) {
    var v = g.valor || 0, noMes = mesDe_(g.data) === ym;
    if (isAjuste_(g)) { ajTotal += v; ajN++; if (noMes) ajMes += v; }
    else if (!String(g.veiculo || '').trim()) { geralTotal += v; geralN++; if (noMes) geralMes += v; }
  });
  return { geralMes: geralMes, geralTotal: geralTotal, geralN: geralN, ajusteMes: ajMes, ajusteTotal: ajTotal, ajusteN: ajN };
}
function getAnalise(cr) {
  if (!okP_(cr, 'fin')) return NAO_;
  var ym = hojeSP_().slice(0, 7);
  return { success: true, mes: ym, metas: metas_(), receita: receitaMes_(ym), gastoCat: gastoPorCat_(ym), veiculos: custosVeiculo_(ym), resumoSemVeic: resumoExtrasGasto_(ym), cats: GASTO_CATS };
}

/* ==================== RELATÓRIO MENSAL ==================== */
function relatorioDados_(ym) {
  var porCat = {}, porVeic = {}, gTot = 0, gGeral = 0, gAjuste = 0;
  gastos_().forEach(function (g) {
    if (mesDe_(g.data) !== ym) return;
    porCat[g.categoria] = (porCat[g.categoria] || 0) + g.valor;
    gTot += g.valor;
    if (isAjuste_(g)) { gAjuste += g.valor; return; }
    if (g.veiculo) { var vn = veicComPlaca_(g.veiculo); porVeic[vn] = (porVeic[vn] || 0) + g.valor; }
    else gGeral += g.valor;
  });
  var contratos = [], recC = 0;
  empresas_().forEach(function (e) { var v = 0, n = 0; (e.hist || []).forEach(function (h) { if (mesDe_(h.data || isoDeT_(h.t)) === ym) { v += h.v || 0; n++; } }); if (v) { contratos.push({ numero: e.numero, nome: e.nome, valor: v, n: n }); recC += v; } });
  var ent = entradas_().filter(function (n) { return mesDe_(n.data) === ym; }), entTot = ent.reduce(function (s, n) { return s + (n.valor || 0); }, 0);
  var mm = ym.slice(5, 7) + '/' + ym.slice(0, 4), rb = reembolsos_().filter(function (r) { return r.status === 'Aprovado' && String(r.decididoEm || '').slice(3, 10) === mm; });
  var mem = colecao_('M_'), ativos = mem.filter(function (m) { return m.status !== 'Demitido'; });
  var rec = recC + entTot, pares = function (o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); };
  var rot = MESES[Number(ym.slice(5, 7)) - 1]; rot = rot.charAt(0).toUpperCase() + rot.slice(1) + ' de ' + ym.slice(0, 4);
  return { ym: ym, rotulo: rot, contratos: contratos, recContratos: recC, entradas: ent, entTotal: entTot, receita: rec, gastos: gTot, gastosGeral: gGeral, gastosAjuste: gAjuste, lucro: rec - gTot,
    margem: rec ? Math.round((rec - gTot) / rec * 100) : null, porCat: pares(porCat), porVeic: pares(porVeic),
    reemb: { n: rb.length, v: rb.reduce(function (s, r) { return s + (r.valor || 0); }, 0) }, caixa: caixa_(), metaReceita: metas_().receita || 0,
    equipe: { ativos: ativos.length, admissoes: mem.filter(function (m) { return mesDe_(m.dataAdmissao) === ym; }).length, adv: ativos.filter(function (m) { return m.adv > 0; }).length } };
}
function tb_(cab, linhas) {
  return '<table class="quadro"><tr>' + cab.map(function (c) { return '<td class="l" style="width:auto">' + h_(c) + '</td>'; }).join('') + '</tr>' +
    linhas.map(function (l) { return '<tr>' + l.map(function (c) { return '<td>' + h_(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
}
function relatorioPdf_(d) {
  var cf = cfgEmpresa_();
  var quadro = qd_([['Período', d.rotulo], ['Receita total', money_(d.receita)], ['  · contratos', money_(d.recContratos)], ['  · entradas avulsas', money_(d.entTotal)], ['Gastos totais', money_(d.gastos)], ['  · despesas gerais (sem veículo)', money_(d.gastosGeral || 0)], ['  · ajustes de caixa', money_(d.gastosAjuste || 0)], ['Lucro', money_(d.lucro)],
    ['Margem', d.margem === null ? '—' : d.margem + '%'], ['Caixa atual (jogo)', money_(d.caixa.valor || 0) + (d.caixa.atualizadoEm ? ' (em ' + d.caixa.atualizadoEm + ')' : '')],
    ['Meta de receita', d.metaReceita ? money_(d.metaReceita) + ' · ' + Math.round(d.receita / d.metaReceita * 100) + '% atingido' : 'Não definida']]);
  var corpo = quadro +
    cl_('RECEBIMENTOS DE CONTRATOS', [d.contratos.length ? tb_(['Contrato', 'Empresa', 'Recebimentos', 'Valor'], d.contratos.map(function (c) { return ['#' + c.numero, c.nome, String(c.n), money_(c.valor)]; })) : 'Nenhum recebimento no período.']) +
    cl_('ENTRADAS AVULSAS', [d.entradas.length ? tb_(['Data', 'Categoria', 'Descrição', 'Valor'], d.entradas.map(function (n) { return [fmtData_(n.data), n.categoria, n.descricao, money_(n.valor)]; })) : 'Nenhuma entrada avulsa no período.']) +
    cl_('GASTOS POR CATEGORIA', [d.porCat.length ? tb_(['Categoria', 'Valor'], d.porCat.map(function (x) { return [x[0], money_(x[1])]; })) : 'Nenhum gasto no período.']) +
    cl_('GASTOS POR VEÍCULO', [d.porVeic.length ? tb_(['Veículo', 'Valor'], d.porVeic.map(function (x) { return [x[0], money_(x[1])]; })) : 'Nenhum gasto vinculado a veículos no período.']) +
    cl_('REEMBOLSOS E EQUIPE', ['Reembolsos aprovados no mês: <b>' + d.reemb.n + '</b> (' + money_(d.reemb.v) + ').', 'Equipe ativa: <b>' + d.equipe.ativos + '</b> · admissões no mês: <b>' + d.equipe.admissoes + '</b> · com advertência: <b>' + d.equipe.adv + '</b>.']);
  return htmlParaPdf_(pdfDoc_('RELATÓRIO MENSAL', d.rotulo, corpo, [[cf.ceo || 'Diretoria', EMPRESA]]), 'Relatorio-' + d.ym);
}
function ymOk_(ym) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym || '')) ? String(ym) : hojeSP_().slice(0, 7); }
function relatorioMensal(cr, ym) { try { if (!okP_(cr, 'fin')) return NAO_; return { success: true, dados: relatorioDados_(ymOk_(ym)) }; } catch (e) { return { success: false, message: 'Erro: ' + e }; } }
function relatorioPdf(cr, ym) { try { if (!okP_(cr, 'fin')) return NAO_; return b64Pdf_(relatorioPdf_(relatorioDados_(ymOk_(ym)))); } catch (e) { return { success: false, message: 'Erro ao gerar o PDF: ' + e }; } }
function relatorioEnviar_i_(cr, ym) {
  try {
    if (!okP_(cr, 'fin')) return NAO_;
    if (!hookBase_(HOOKS.avi)) return { success: false, message: 'Configure o webhook de Avisos e relatórios (Configurações > Discord).' };
    var d = relatorioDados_(ymOk_(ym)), blob = relatorioPdf_(d);
    var emb = { author: autor_('RELATÓRIO MENSAL'), title: 'Relatório — ' + d.rotulo, color: d.lucro >= 0 ? 3066993 : 15158332, description: 'Receita **' + money_(d.receita) + '** · gastos **' + money_(d.gastos) + '** · lucro **' + money_(d.lucro) + '**.', footer: { text: EMPRESA + ' | Relatórios · ' + agora_() }, timestamp: new Date().toISOString() };
    var p = postarArq_(HOOKS.avi, emb, 'Relatório — ' + d.rotulo, blob, null);
    if (p.erro) return { success: false, message: 'O relatório não foi enviado: ' + p.erro };
    return { success: true, message: 'Relatório de ' + d.rotulo + ' enviado ao Discord.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}

/* ==================== ALERTAS E PAINEL ==================== */
function alertas_() {
  var A = [], hoje = hojeSP_(), all = P_().getProperties(), mem = [], cand = [], sol = 0, oco = 0, rp = { n: 0, v: 0 };
  Object.keys(all).forEach(function (k) {
    try {
      if (k.indexOf('M_') === 0) mem.push(JSON.parse(all[k]));
      else if (k.indexOf('C_') === 0) cand.push(JSON.parse(all[k]));
      else if (k.indexOf('S_') === 0) { if (JSON.parse(all[k]).status === 'Pendente') sol++; }
      else if (k.indexOf('O_') === 0) { if (JSON.parse(all[k]).status !== 'Resolvida') oco++; }
      else if (k.indexOf('R_') === 0) { var r = JSON.parse(all[k]); if (r.status === 'Pendente') { rp.n++; rp.v += r.valor || 0; } }
    } catch (e) {}
  });
  var dias = function (iso) { return Math.round((new Date(iso + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5); }, re = /^\d{4}-\d{2}-\d{2}$/;
  var ativos = mem.filter(function (m) { return m.status !== 'Demitido'; }), venc = [], prox = [];
  ativos.forEach(function (m) { if (re.test(m.cnhValidade || '')) { var d = dias(m.cnhValidade); if (d < 0) venc.push(m.nome); else if (d <= 30) prox.push(m.nome + ' (' + d + ' d)'); } });
  if (venc.length) A.push({ area: 'rh', nivel: 'al', n: venc.length, txt: 'CNH vencida: ' + venc.slice(0, 4).join(', '), dest: 'membros' });
  if (prox.length) A.push({ area: 'rh', nivel: '', n: prox.length, txt: 'CNH vence em até 30 dias: ' + prox.slice(0, 4).join(', '), dest: 'membros' });
  var pend = ativos.filter(function (m) { return !m.cnhRegularizada; }).length;
  if (pend) A.push({ area: 'rh', nivel: 'al', n: pend, txt: 'funcionário(s) com CNH pendente', dest: 'membros' });
  if (sol) A.push({ area: 'rh', nivel: '', n: sol, txt: 'solicitação(ões) aguardando o RH', dest: 'solic' });
  if (oco) A.push({ area: 'rh', nivel: 'al', n: oco, txt: 'ocorrência(s) em aberto', dest: 'ocorr' });
  var parados = cand.filter(function (c) { return c.status === 'Novo' && (Date.now() - new Date(c.criadoEm).getTime()) > 5 * 864e5; }).length;
  if (parados) A.push({ area: 'rh', nivel: '', n: parados, txt: 'candidato(s) novo(s) sem análise há mais de 5 dias', dest: 'cand' });
  var vm = [], vp = [];
  vehicles_().forEach(function (v) {
    if (v.status === 'Em manutenção' || v.status === 'Indisponível') vp.push(veicComPlaca_(v.name));
    if (re.test(v.proxManut || '')) { var d = dias(v.proxManut); if (d < 0) vm.push(veicComPlaca_(v.name) + ' (atrasada)'); else if (d <= 7) vm.push(veicComPlaca_(v.name) + ' (' + d + ' d)'); }
  });
  if (vm.length) A.push({ area: 'ops', nivel: 'al', n: vm.length, txt: 'manutenção vencendo: ' + vm.join(', '), dest: 'frota' });
  if (vp.length) A.push({ area: 'ops', nivel: '', n: vp.length, txt: 'veículo(s) fora de operação: ' + vp.join(', '), dest: 'frota' });
  if (rp.n) A.push({ area: 'fin', nivel: '', n: rp.n, txt: 'reembolso(s) aguardando aprovação (' + money_(rp.v) + ')', dest: 'reemb' });
  var cxa = caixa_(); if (cxa.ts && (Date.now() - cxa.ts) > 3 * 864e5) A.push({ area: 'fin', nivel: 'al', n: Math.floor((Date.now() - cxa.ts) / 864e5), txt: 'dia(s) sem atualizar o caixa do jogo', dest: 'caixa' });
  var mt = metas_(), gm = gastoPorCat_(hoje.slice(0, 7)), est = [];
  Object.keys(mt.orcamento || {}).forEach(function (c) { var o = mt.orcamento[c]; if (o && (gm[c] || 0) >= o * 0.9) est.push(c + ' ' + Math.round((gm[c] || 0) / o * 100) + '%'); });
  if (est.length) A.push({ area: 'fin', nivel: 'al', n: est.length, txt: 'orçamento do mês no limite: ' + est.join(', '), dest: 'metas' });
  var u = usoProps_(); if (u.pct >= 80) A.push({ area: 'adm', nivel: 'al', n: u.pct, txt: '% do armazenamento do sistema já usado', dest: 'config' });
  return A;
}
function getPainel(cr) {
  var ar = areasDe_(cr); if (!ar || !ar.length) return NAO_;
  var has = function (a) { return ar.indexOf(a) >= 0; }, hoje = hojeSP_(), rs = { success: true, areas: ar, vehicles: vehicles_() };
  rs.alertas = alertas_().filter(function (a) { return has(a.area); });
  if (has('rh')) {
    rs.members = colecao_('M_').map(function (m) { delete m.hist; return m; });
    rs.candidates = colecao_('C_', porCriado_);
    var so = solics_();
    rs.solicPend = so.filter(function (s) { return s.status === 'Pendente'; }).length;
    rs.ocorrAbertas = ocors_().filter(function (o) { return o.status !== 'Resolvida'; }).length;
    rs.ausentes = so.filter(function (s) { return s.tipo === 'folga' && s.status === 'Aprovado' && s.inicio <= hoje && s.fim >= hoje; }).map(function (s) { return s.nome; });
  }
  if (has('ops')) rs.frotaManut = vehicles_().filter(function (v) { return v.status === 'Em manutenção' || v.status === 'Indisponível'; }).length;
  if (has('fin')) { var rp = { n: 0, v: 0 }; reembolsos_().forEach(function (r) { if (r.status === 'Pendente') { rp.n++; rp.v += r.valor || 0; } }); rs.reembPend = rp; }
  return rs;
}

/* ==================== NOTIFICAÇÕES ==================== */
function getNotificacoes(cr) {
  try {
    var ar = areasDe_(cr); if (!ar || !ar.length) return NAO_;
    var has = function (a) { return ar.indexOf(a) >= 0; }, it = [], lim = Date.now() - 30 * 864e5;
    var add = function (tipo, iso, titulo, det, dest) { var ts = Date.parse(iso); if (ts && ts >= lim) it.push({ tipo: tipo, ts: ts, titulo: titulo, det: det, dest: dest }); };
    if (has('rh')) {
      colecao_('C_').forEach(function (c) { add('cand', c.criadoEm, 'Novo currículo: ' + c.nome, (c.vaga || 'sem vaga definida') + (c.turno ? ' · ' + c.turno : ''), 'cand'); });
      solics_().forEach(function (s) { add('solic', s.criadoEm, s.tipo === 'folga' ? s.tipoAus + ' — ' + s.nome : 'Troca de conta — ' + s.nome, s.tipo === 'folga' ? fmtData_(s.inicio) + ' a ' + fmtData_(s.fim) : s.nova, 'solic'); });
      ocors_().forEach(function (o) { add('ocorr', o.criadoEm, 'Ocorrência: ' + o.tipo + ' — ' + o.nome, cut_(o.descricao, 100), 'ocorr'); });
    }
    if (has('fin')) reembolsos_().forEach(function (r) { add('reemb', r.criadoEm, 'Reembolso de ' + r.nome, money_(r.valor) + ' · ' + r.servico, 'reemb'); });
    it.sort(function (a, b) { return b.ts - a.ts; });
    return { success: true, itens: it.slice(0, 40) };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}

/* ==================== SOLICITAÇÕES (folga, ausência, troca de conta) ==================== */
function evtSolic_(s) {
  var folga = s.tipo === 'folga', cor = s.status === 'Aprovado' ? 3066993 : s.status === 'Recusado' ? 15158332 : 15105570;
  var f = [{ name: 'Funcionário', value: cut_(s.nome, 100) || '—', inline: true }, { name: 'Situação', value: s.status, inline: true }];
  if (folga) { f.push({ name: 'Tipo', value: s.tipoAus, inline: true }); f.push({ name: 'Período', value: fmtData_(s.inicio) + ' a ' + fmtData_(s.fim), inline: false }); if (s.motivo) f.push({ name: 'Motivo', value: cut_(s.motivo, 500), inline: false }); }
  else f.push({ name: 'Pedido', value: 'Troca da conta bancária', inline: false });
  if (s.decididoPor) f.push({ name: 'Decidido por', value: cut_(s.decididoPor + (s.decididoEm ? ' · ' + s.decididoEm : ''), 200), inline: false });
  if (s.obs) f.push({ name: 'Observação do RH', value: cut_(s.obs, 500), inline: false });
  return { color: cor, author: autor_('SOLICITAÇÕES'), title: (folga ? 'Pedido de ' + String(s.tipoAus).toLowerCase() : 'Pedido de troca de conta') + (s.status === 'Pendente' ? '' : ' — ' + String(s.status).toLowerCase()), fields: f, footer: { text: EMPRESA + ' | Gestão de Pessoal · ' + agora_() }, timestamp: new Date().toISOString() };
}
function funcSolicitar_i_(c, d) {
  try {
    var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true };
    d = d || {}; var re = /^\d{4}-\d{2}-\d{2}$/;
    if (!re.test(String(d.inicio)) || !re.test(String(d.fim))) return { success: false, message: 'Informe a data de início e a de fim.' };
    if (d.fim < d.inicio) return { success: false, message: 'A data final não pode ser antes da inicial.' };
    var s = { id: novoId_('s'), tipo: 'folga', criadoEm: new Date().toISOString(), membroId: L.m.id, nome: L.m.nome, usuario: L.a.usuario, status: 'Pendente', tipoAus: AUS_TIPOS.indexOf(d.tipoAus) >= 0 ? d.tipoAus : 'Folga', inicio: d.inicio, fim: d.fim, motivo: cut_(d.motivo, 300) };
    P_().setProperty('S_' + s.id, JSON.stringify(s)); inv_();
    if (L.m.tid) evento_(HOOKS.rh, L.m.tid, evtSolic_(s));
    return { success: true, message: 'Pedido enviado ao RH.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function funcPedirConta_i_(c, nova) {
  try {
    var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true };
    nova = cut_(nova, 60); if (!nova) return { success: false, message: 'Informe a nova conta.' };
    if (solics_().some(function (s) { return s.tipo === 'conta' && s.membroId === L.m.id && s.status === 'Pendente'; })) return { success: false, message: 'Você já tem um pedido de troca de conta aguardando o RH.' };
    var s = { id: novoId_('s'), tipo: 'conta', criadoEm: new Date().toISOString(), membroId: L.m.id, nome: L.m.nome, usuario: L.a.usuario, status: 'Pendente', antiga: L.m.conta || '', nova: nova };
    P_().setProperty('S_' + s.id, JSON.stringify(s)); inv_();
    if (L.m.tid) evento_(HOOKS.rh, L.m.tid, evtSolic_(s));
    return { success: true, message: 'Pedido enviado. A conta só muda depois da aprovação do RH.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function funcCancelarSolic_i_(c, id) {
  try {
    var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true };
    id = String(id).replace(/[^\w-]/g, ''); var raw = P_().getProperty('S_' + id); if (!raw) return { success: false, message: 'Pedido não encontrado.' };
    var s = JSON.parse(raw); if (s.membroId !== L.m.id) return { success: false, message: 'Pedido não encontrado.' };
    if (s.status !== 'Pendente') return { success: false, message: 'Só dá para cancelar pedidos pendentes.' };
    P_().deleteProperty('S_' + id); inv_(); return { success: true, message: 'Pedido cancelado.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function solicListar(cr) { try { if (!okP_(cr, 'rh')) return NAO_; return { success: true, solics: solics_() }; } catch (e) { return { success: false, message: 'Erro: ' + e }; } }
function solicDecidir_i_(cr, id, dec, motivo) {
  try {
    if (!okP_(cr, 'rh')) return NAO_;
    id = String(id).replace(/[^\w-]/g, ''); var raw = P_().getProperty('S_' + id); if (!raw) return { success: false, message: 'Solicitação não encontrada.' };
    var s = JSON.parse(raw);
    if (dec !== 'Aprovado' && dec !== 'Recusado') return { success: false, message: 'Decisão inválida.' };
    if (s.status !== 'Pendente') return { success: false, message: 'Essa solicitação já foi ' + String(s.status).toLowerCase() + '.' };
    motivo = cut_(motivo, 300); if (dec === 'Recusado' && !motivo) return { success: false, message: 'Informe o motivo da recusa.' };
    s.status = dec; s.obs = motivo; s.decididoPor = quem_(cr); s.decididoEm = agora_();
    var m = null, ev = '';
    var mr = P_().getProperty('M_' + s.membroId); if (mr) { try { m = JSON.parse(mr); } catch (x) {} }
    if (s.tipo === 'conta' && dec === 'Aprovado') {
      if (!m) return { success: false, message: 'A ficha desse funcionário não existe mais.' };
      m.conta = s.nova; log_(m, 'Conta bancária alterada (pedido aprovado)'); guardar_(m);
      try { sync_(m, '', m.fotoTipo); guardar_(m); } catch (x) {}
    }
    P_().setProperty('S_' + id, JSON.stringify(s)); inv_();
    if (m && m.tid) ev = evento_(HOOKS.rh, m.tid, evtSolic_(s));
    return { success: true, discordOk: !ev, message: 'Solicitação ' + dec.toLowerCase() + '.' + (s.tipo === 'conta' && dec === 'Aprovado' ? ' A conta bancária foi atualizada na ficha.' : '') + (ev ? ' Mas o aviso no Discord falhou: ' + ev : '') };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function excluirSolicitacoesLote_i_(cr, ids) {
  try {
    if (!okP_(cr, 'rh')) return NAO_;
    ids = lote_(ids); if (!ids.length) return { success: false, message: 'Nada selecionado.' };
    var p = P_(), n = 0; ids.forEach(function (id) { if (p.getProperty('S_' + id)) { p.deleteProperty('S_' + id); n++; } });
    inv_(); return { success: true, message: n + ' solicitação(ões) excluída(s).' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}

/* ==================== OCORRÊNCIAS ==================== */
function nomeOcor_(o) { var base = o.tipo + ' — ' + o.nome; return cut_(P_().getProperty('BOT_TOKEN') ? '[' + String(o.status).toUpperCase() + '] ' + base : base, 100); }
function embOcor_(o) {
  var cor = o.status === 'Resolvida' ? 3066993 : o.status === 'Em análise' ? 3447003 : 15158332;
  var f = [{ name: 'Funcionário', value: cut_(o.nome, 100) || '—', inline: true }, { name: 'Tipo', value: o.tipo, inline: true }, { name: 'Situação', value: o.status, inline: true },
    { name: 'Veículo', value: veicComPlaca_(o.veiculo) || '—', inline: true }, { name: 'Local', value: o.local || '—', inline: true }, { name: 'Descrição', value: cut_(o.descricao, 900) || '—', inline: false }];
  if (o.obs) f.push({ name: 'Observação do RH', value: cut_(o.obs + (o.atualizadoPor ? ' (' + o.atualizadoPor + ')' : ''), 500), inline: false });
  var e = { author: autor_('OCORRÊNCIAS'), title: 'Ocorrência — ' + o.tipo, color: cor, description: '**' + String(o.status).toUpperCase() + '** · registro #' + String(o.id).slice(-6).toUpperCase(), fields: f, footer: { text: EMPRESA + ' | Ocorrências · ' + dh_(o.criadoEm) }, timestamp: new Date().toISOString() };
  if (o.temFoto) e.image = { url: 'attachment://foto.jpg' };
  return e;
}
function fotoDiscord_(chave, msgId, tid) {
  var base = hookBase_(chave); if (!base || !msgId) return { success: false, message: 'Sem foto.' };
  var mr = UrlFetchApp.fetch(base + '/messages/' + msgId + (tid ? '?thread_id=' + tid : ''), { muteHttpExceptions: true });
  if (mr.getResponseCode() !== 200) return { success: false, message: 'A foto não está mais no Discord (' + errTxt_(mr) + ').' };
  var at = (JSON.parse(mr.getContentText()).attachments || [])[0]; if (!at) return { success: false, message: 'A foto não está mais no Discord.' };
  var ir = UrlFetchApp.fetch(at.url, { muteHttpExceptions: true });
  if (ir.getResponseCode() !== 200) return { success: false, message: 'Não consegui baixar a foto do Discord.' };
  return { success: true, foto: 'data:' + (at.content_type || 'image/jpeg') + ';base64,' + Utilities.base64Encode(ir.getBlob().getBytes()) };
}
function funcOcorrencia_i_(c, d) {
  try {
    var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true };
    if (!rate_()) return { success: false, message: 'Muitos envios no momento. Tente de novo em instantes.' };
    d = d || {};
    var o = { id: novoId_('o'), criadoEm: new Date().toISOString(), membroId: L.m.id, nome: L.m.nome, usuario: L.a.usuario, status: 'Aberta', msgId: '', tid: '', temFoto: false,
      tipo: OCO_TIPOS.indexOf(d.tipo) >= 0 ? d.tipo : 'Outro', veiculo: cut_(d.veiculo, 60), local: cut_(d.local, 80), descricao: cut_(d.descricao, 500) };
    if (!o.descricao) return { success: false, message: 'Descreva o que aconteceu.' };
    if (!hookBase_(HOOKS.oco)) return { success: false, message: 'O envio de ocorrências ainda não foi configurado pela diretoria (webhook de Ocorrências).' };
    var mt = String(d.foto || '').match(RE_IMG), p, aviso = 'Nova ocorrência: ' + o.tipo + ' — ' + o.nome;
    if (mt) {
      if (mt[2].length > 3000000) return { success: false, message: 'A foto ficou grande demais. Tente outra.' };
      o.temFoto = true; p = postarArq_(HOOKS.oco, embOcor_(o), nomeOcor_(o), Utilities.newBlob(Utilities.base64Decode(mt[2]), 'image/jpeg', 'foto.jpg'), aviso);
    } else p = postar_(embOcor_(o), { msgId: '', threadId: '', threadName: nomeOcor_(o), aviso: aviso }, HOOKS.oco);
    if (p.erro) return { success: false, message: 'Não consegui enviar a ocorrência ao Discord: ' + p.erro };
    o.msgId = p.msgId; o.tid = p.threadId;
    P_().setProperty('O_' + o.id, JSON.stringify(o)); inv_();
    return { success: true, message: 'Ocorrência registrada. A diretoria foi avisada.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function ocorrListar(cr) { try { if (!okP_(cr, 'rh')) return NAO_; return { success: true, ocorrs: ocors_(), tipos: OCO_ST }; } catch (e) { return { success: false, message: 'Erro: ' + e }; } }
function ocorrFoto(cr, id) {
  try {
    if (!okP_(cr, 'rh')) return NAO_;
    var raw = P_().getProperty('O_' + String(id).replace(/[^\w-]/g, '')); if (!raw) return { success: false, message: 'Ocorrência não encontrada.' };
    var o = JSON.parse(raw); if (!o.temFoto) return { success: false, message: 'Sem foto.' };
    return fotoDiscord_(HOOKS.oco, o.msgId, o.tid);
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function ocorrStatus_i_(cr, id, status, obs) {
  try {
    if (!okP_(cr, 'rh')) return NAO_;
    id = String(id).replace(/[^\w-]/g, ''); var raw = P_().getProperty('O_' + id); if (!raw) return { success: false, message: 'Ocorrência não encontrada.' };
    var o = JSON.parse(raw); if (OCO_ST.indexOf(status) < 0) return { success: false, message: 'Situação inválida.' };
    var mudou = status !== o.status; o.status = status; o.obs = cut_(obs, 300); o.atualizadoPor = quem_(cr); o.atualizadoEm = agora_();
    P_().setProperty('O_' + id, JSON.stringify(o)); inv_();
    var ev = '';
    if (hookBase_(HOOKS.oco)) {
      var pr = postar_(embOcor_(o), { msgId: o.msgId, threadId: o.tid, threadName: nomeOcor_(o) }, HOOKS.oco);
      o.msgId = pr.msgId; o.tid = pr.threadId; if (mudou && o.tid) renomear_(o.tid, nomeOcor_(o));
      ev = pr.erro || '';
      if (!ev && (mudou || o.obs)) ev = evento_(HOOKS.oco, o.tid, { color: o.status === 'Resolvida' ? 3066993 : 3447003, author: autor_('OCORRÊNCIAS · ATUALIZAÇÃO'), title: 'Ocorrência: ' + o.status, description: cut_(o.obs || 'Situação atualizada.', 500), footer: { text: EMPRESA + ' | Ocorrências · ' + agora_() }, timestamp: new Date().toISOString() });
      P_().setProperty('O_' + id, JSON.stringify(o));
    }
    return { success: true, discordOk: !ev, message: 'Ocorrência atualizada (' + o.status + ').' + (ev ? ' Mas o Discord falhou: ' + ev : '') };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function excluirOcorrenciasLote_i_(cr, ids, apagarTopico) {
  try {
    if (!okP_(cr, 'rh')) return NAO_;
    ids = lote_(ids); if (!ids.length) return { success: false, message: 'Nada selecionado.' };
    var p = P_(), n = 0;
    ids.forEach(function (id) {
      var raw = p.getProperty('O_' + id); if (!raw) return; var o = {}; try { o = JSON.parse(raw); } catch (x) {}
      if (apagarTopico && o.tid) { if (!apagarTopico_(o.tid)) apagarMsg_(HOOKS.oco, o.msgId, o.tid); Utilities.sleep(300); }
      p.deleteProperty('O_' + id); n++;
    });
    inv_(); return { success: true, message: n + ' ocorrência(s) excluída(s).' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}

/* ==================== MURAL DE AVISOS ==================== */
function avisos_() { var l = colecao_('A_', porCriado_); l.sort(function (a, b) { return (b.fixado ? 1 : 0) - (a.fixado ? 1 : 0); }); return l; }
function avisoSalvar_i_(cr, d) {
  try {
    if (!okP_(cr, 'ops')) return NAO_; d = d || {};
    var a = { id: novoId_('a'), criadoEm: new Date().toISOString(), autor: quem_(cr), titulo: cut_(d.titulo, 100), texto: cut_(d.texto, 1500), fixado: !!d.fixado, leituras: {}, msgId: '', tid: '' };
    if (!a.titulo) return { success: false, message: 'Informe o título do aviso.' };
    if (!a.texto) return { success: false, message: 'Escreva o texto do aviso.' };
    var ev = '';
    if (d.discord) {
      if (!hookBase_(HOOKS.avi)) return { success: false, message: 'Configure o webhook de Avisos e relatórios para enviar ao Discord.' };
      var p = postar_({ author: autor_('MURAL DE AVISOS'), title: a.titulo, description: a.texto, color: 15105570, footer: { text: EMPRESA + ' | Mural · ' + a.autor }, timestamp: new Date().toISOString() }, { msgId: '', threadId: '', threadName: a.titulo }, HOOKS.avi);
      a.msgId = p.msgId; a.tid = p.threadId; ev = p.erro || '';
    }
    P_().setProperty('A_' + a.id, JSON.stringify(a)); inv_();
    return { success: true, discordOk: !ev, message: 'Aviso publicado no mural.' + (ev ? ' Mas o envio ao Discord falhou: ' + ev : '') };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function avisoExcluir_i_(cr, id) {
  try {
    if (!okP_(cr, 'ops')) return NAO_;
    id = String(id).replace(/[^\w-]/g, ''); var raw = P_().getProperty('A_' + id); if (!raw) return { success: false, message: 'Aviso não encontrado.' };
    var a = JSON.parse(raw); if (a.msgId) { if (!(a.tid && apagarTopico_(a.tid))) apagarMsg_(HOOKS.avi, a.msgId, a.tid); }
    P_().deleteProperty('A_' + id); inv_(); return { success: true, message: 'Aviso excluído.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function avisosListar(cr) {
  try {
    if (!okP_(cr, 'ops')) return NAO_;
    var nomes = {}; colecao_('M_').forEach(function (m) { nomes[m.id] = m.nome; });
    var contas = colecao_('U_').filter(function (u) { return u.ativo !== false; });
    var l = avisos_().map(function (a) {
      var lei = a.leituras || {}, faltam = contas.filter(function (u) { return !lei[u.usuario]; }).map(function (u) { return nomes[u.membroId] || u.usuario; });
      return { id: a.id, titulo: a.titulo, texto: a.texto, fixado: !!a.fixado, criadoEm: a.criadoEm, autor: a.autor, leram: contas.length - faltam.length, total: contas.length, faltam: faltam.slice(0, 12), noDiscord: !!a.msgId };
    });
    return { success: true, avisos: l };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function funcLerAviso(c, id) {
  try {
    var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true };
    id = String(id).replace(/[^\w-]/g, ''); var raw = P_().getProperty('A_' + id); if (!raw) return { success: false, message: 'Aviso não encontrado.' };
    var a = JSON.parse(raw); a.leituras = a.leituras || {}; a.leituras[L.a.usuario] = agora_();
    P_().setProperty('A_' + id, JSON.stringify(a)); return { success: true, message: 'Marcado como lido.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}

/* ==================== FROTA ==================== */
function getFrota(cr) {
  try {
    if (!okP_(cr, 'ops')) return NAO_;
    var ym = hojeSP_().slice(0, 7), custo = {}, mot = {};
    custosVeiculo_(ym).forEach(function (c) { custo[c.nome] = c; });
    colecao_('M_').forEach(function (m) { if (m.status === 'Demitido') return; (m.veiculos || []).forEach(function (v) { (mot[v.name] = mot[v.name] || []).push(m.nome); }); });
    var l = vehicles_().map(function (v) { var c = custo[v.name] || { mes: 0, total: 0, n: 0 }; return { id: v.id, name: v.name, plate: v.plate || '', status: v.status, proxManut: v.proxManut, obs: v.obs, motoristas: mot[v.name] || [], custoMes: c.mes, custoTotal: c.total, n: c.n }; });
    return { success: true, veiculos: l, status: VEIC_ST };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function salvarVeiculoInfo_i_(cr, nome, d) {
  try {
    if (!okP_(cr, 'ops')) return NAO_; d = d || {};
    var l = vehicles_(), v = l.filter(function (x) { return x.name === nome; })[0]; if (!v) return { success: false, message: 'Veículo não encontrado.' };
    v.status = VEIC_ST.indexOf(d.status) >= 0 ? d.status : 'Disponível';
    v.proxManut = /^\d{4}-\d{2}-\d{2}$/.test(String(d.proxManut)) ? d.proxManut : '';
    v.obs = cut_(d.obs, 200);
    gravaVeiculos_(l); inv_();
    return { success: true, message: veicComPlaca_(nome) + ': ' + v.status + (v.proxManut ? ', próxima manutenção em ' + fmtData_(v.proxManut) : '') + '.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}

/* ==================== NOTAS DE ENTREVISTA ==================== */
function addNotaEntrevista_i_(cr, id, d) {
  try {
    if (!okP_(cr, 'rh')) return NAO_; d = d || {};
    id = String(id).replace(/[^\w-]/g, ''); var raw = P_().getProperty('C_' + id); if (!raw) return { success: false, message: 'Candidato não encontrado.' };
    var c = JSON.parse(raw), nota = Math.round(Number(d.nota)), texto = cut_(d.texto, 400);
    if (!(nota >= 1 && nota <= 5)) return { success: false, message: 'A nota vai de 1 a 5.' };
    if (!texto) return { success: false, message: 'Escreva a anotação da entrevista.' };
    c.entrevistas = c.entrevistas || []; c.entrevistas.unshift({ t: agora_(), q: quem_(cr), n: nota, x: texto }); c.entrevistas = c.entrevistas.slice(0, 20);
    P_().setProperty('C_' + id, JSON.stringify(c)); inv_();
    var ev = evento_(HOOKS.cur, c.threadId, { color: 3447003, author: autor_('RECRUTAMENTO · ENTREVISTA'), title: 'Nota de entrevista: ' + nota + '/5', description: texto, fields: [{ name: 'Candidato', value: cut_(c.nome, 100) || '—', inline: true }, { name: 'Avaliador', value: cut_(quem_(cr), 100), inline: true }], footer: { text: EMPRESA + ' | Recrutamento · ' + agora_() }, timestamp: new Date().toISOString() });
    return { success: true, discordOk: !ev, entrevistas: c.entrevistas, message: 'Nota de entrevista salva (' + nota + '/5).' + (ev ? ' Mas o aviso no Discord falhou: ' + ev : '') };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}

/* ==================== PORTAL DO FUNCIONÁRIO ==================== */
function funcPortal(c) {
  try {
    var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true };
    var m = L.m, u = L.a.usuario, meu = function (x) { return x.membroId === m.id; };
    var av = avisos_().map(function (a) { return { id: a.id, titulo: a.titulo, texto: a.texto, fixado: !!a.fixado, criadoEm: a.criadoEm, autor: a.autor, lido: !!(a.leituras && a.leituras[u]) }; });
    return { success: true,
      perfil: { nome: m.nome, id: m.idPassaporte, cargo: m.status, patente: m.patente || '', turno: m.turno || '', admissao: m.dataAdmissao || '', telefone: m.telefone || '', conta: m.conta || '', cnhRegularizada: !!m.cnhRegularizada, cnhValidade: m.cnhValidade || '', adv: m.adv || 0,
        veiculos: (m.veiculos || []).map(function (v) { var pl = placaDe_(v.name) || v.plate; return v.name + (pl ? ' (' + pl + ')' : ''); }) },
      solics: solics_().filter(meu), ocorrs: ocors_().filter(meu), avisos: av, naoLidos: av.filter(function (a) { return !a.lido; }).length, ausTipos: AUS_TIPOS, ocoTipos: OCO_TIPOS };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function funcContratoPdf(c) {
  try { var L = loginFunc_(c); if (!L.ok) return { success: false, message: L.msg, auth: true }; return b64Pdf_(contratoMembroPdf_(L.m)); }
  catch (e) { return { success: false, message: 'Erro ao gerar o PDF: ' + e }; }
}

/* ==================== TABELA DE PREÇOS ==================== */
function normPrices_(c) { c = c || {}; var g = c.pct; return { trucks: (c.trucks || []).map(function (t) { return { nome: t.nome, caixas: t.caixas, pct: t.pct !== undefined ? t.pct : (g !== undefined ? g : 0.63) }; }), products: c.products || [] }; }
function money_(n) { return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

function embedsPrecos_(cfg) {
  var cores = [3066993, 16106496, 3447003, 15158332];
  return cfg.trucks.map(function (t, i) {
    var pct = Math.round(t.pct * 1000) / 10;
    var fields = [{ name: 'Retorno do Motorista', value: 'Você recebe **' + pct + '%** do lucro líquido de cada unidade entregue.', inline: false }];
    cfg.products.forEach(function (p) {
      var luc = p.venda - p.custo, un = luc * t.pct, carga = un * t.caixas;
      fields.push({
        name: p.nome,
        value: 'Custo: ' + money_(p.custo) + '\nVenda: ' + money_(p.venda) + '\nVocê/un: **' + money_(un) + '**\nCarga cheia: **' + money_(carga) + '**',
        inline: true
      });
    });
    return {
      author: autor_('TABELA DE PREÇOS'),
      title: t.nome + ' — ' + t.caixas + ' caixas',
      color: cores[i % 4],
      description: 'Tabela de faturamento e repasse para o veículo **' + t.nome + '**. O valor "Carga cheia" assume que você encheu o veículo com o mesmo produto.',
      fields: fields,
      footer: { text: EMPRESA + ' | Tabela de preços · atualizada em ' + agora_() },
      timestamp: new Date().toISOString()
    };
  });
}

function sincronizarPrecos_() {
  var p = P_(); if (!hookBase_(HOOKS.pre)) return { success: false, message: 'Tabela salva. Configure o webhook de Tabela de preços para publicar.' };
  var embs = embedsPrecos_(normPrices_(json_('PRICES_CONFIG', DEFAULT_PRICES))), antigos = json_('PRICES_MSGS', []), novos = [], erro = '';

  for (var i = 0; i < embs.length; i++) {
    if (embs[i].fields.length > 25) embs[i].fields = embs[i].fields.slice(0, 24);
    var ant = antigos[i] || {}, r = postar_(embs[i], { msgId: ant.msgId || '', threadId: ant.threadId || '', threadName: embs[i].title }, HOOKS.pre);
    if (r.erro) erro = r.erro; novos.push({ msgId: r.msgId, threadId: r.threadId });
    if (i < embs.length - 1) Utilities.sleep(2500); // evita erro 429 do Discord
  }

  for (var k = embs.length; k < antigos.length; k++) apagarMsg_(HOOKS.pre, antigos[k].msgId, antigos[k].threadId);
  p.setProperty('PRICES_MSGS', JSON.stringify(novos));

  if (erro) return { success: false, message: 'Tabela salva. Discord: ' + erro };
  return { success: true, message: 'Tabela salva e publicada: ' + embs.length + ' mensagem(ns), editadas no lugar.' };
}

function savePrices_i_(senha, cfg) {
  try {
    if (!okP_(senha, 'adm')) return NAO_;
    if (!cfg || !cfg.trucks || !cfg.trucks.length || cfg.trucks.length > 4) return { success: false, message: 'Informe de 1 a 4 veículos.' };
    if (!cfg.products || !cfg.products.length || cfg.products.length > 40) return { success: false, message: 'Informe de 1 a 40 produtos.' };
    var num = function (x) { x = Number(x); return isFinite(x) && x >= 0 ? x : null; }, L = { trucks: [], products: [] };
    var nomesTruck = {}, nomesProd = {};
    for (var i = 0; i < cfg.trucks.length; i++) {
      var t = cfg.trucks[i], cx = num(t.caixas), pc = num(t.pct), nt = cut_(t.nome, 40);
      if (!nt || cx === null || cx <= 0 || Math.floor(cx) !== cx || pc === null || pc > 1 || nomesTruck[nt.toLowerCase()]) return { success: false, message: 'Confira o veículo ' + (i + 1) + ': nome único, capacidade maior que zero e percentual entre 0% e 100%.' };
      nomesTruck[nt.toLowerCase()] = true; L.trucks.push({ nome: nt, caixas: cx, pct: pc });
    }
    for (var j = 0; j < cfg.products.length; j++) {
      var q = cfg.products[j], cu = num(q.custo), ve = num(q.venda), nq = cut_(q.nome, 20);
      if (!nq || cu === null || ve === null || ve <= 0 || ve < cu || nomesProd[nq.toLowerCase()]) return { success: false, message: 'Confira o produto ' + (j + 1) + ': nome único e preço de venda igual ou maior que o custo.' };
      nomesProd[nq.toLowerCase()] = true; L.products.push({ nome: nq, custo: cu, venda: ve });
    }
    P_().setProperty('PRICES_CONFIG', JSON.stringify(L)); inv_();
    return sincronizarPrecos_();
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}

function exportarDados(senha) {
  if (!okP_(senha, 'adm')) return NAO_;
  var all = P_().getProperties(), d = { geradoEm: agora_(), empresa: EMPRESA, empresas: [], gastos: [], candidatos: [], membros: [], reembolsos: [], entradas: [], config: { frota: vehicles_(), turnos: json_('SHIFTS_CONFIG', DEFAULT_SHIFTS), cargos: cargos_(), precos: normPrices_(json_('PRICES_CONFIG', DEFAULT_PRICES)) } };
  Object.keys(all).forEach(function (k) { try { if (k.indexOf('E_') === 0) d.empresas.push(JSON.parse(all[k])); else if (k.indexOf('G_') === 0) d.gastos.push(JSON.parse(all[k])); else if (k.indexOf('C_') === 0) d.candidatos.push(JSON.parse(all[k])); else if (k.indexOf('M_') === 0) d.membros.push(JSON.parse(all[k])); else if (k.indexOf('R_') === 0) d.reembolsos.push(JSON.parse(all[k])); else if (k.indexOf('N_') === 0) d.entradas.push(JSON.parse(all[k])); } catch (e) {} });
  return { success: true, dados: d };
}

/* Auxiliares visuais */
var CAND_FLUXO = ['Novo', 'Em análise', 'Entrevista', 'Aprovado', 'Contratado'];
function idadeTxt_(iso) { var ms = new Date().getTime() - new Date(iso).getTime(); if (isNaN(ms) || ms < 0) return ''; var m = Math.floor(ms / 60000); if (m < 60) return Math.max(1, m) + ' min'; var h = Math.floor(m / 60); if (h < 24) return h + ' h'; var d = Math.floor(h / 24); return d + (d === 1 ? ' dia' : ' dias'); }
function tempoCasa_(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return ''; var dias = Math.floor((new Date().getTime() - new Date(+m[1], +m[2] - 1, +m[3]).getTime()) / 864e5); if (dias < 0) return ''; if (dias < 30) return dias + (dias === 1 ? ' dia' : ' dias'); var me = Math.floor(dias / 30); if (me < 12) return me + (me === 1 ? ' mês' : ' meses'); var a = Math.floor(me / 12), r = me % 12; return a + (a === 1 ? ' ano' : ' anos') + (r ? ' e ' + r + (r === 1 ? ' mês' : ' meses') : ''); }
function barra_(i, n) { var t = ''; for (var k = 0; k < n; k++) t += k <= i ? '▰' : '▱'; return t; }
function fluxo_(lista, atual) { return lista.map(function (x) { return x === atual ? '**' + x + '**' : x; }).join(' › '); }
function dh_(iso) { try { return Utilities.formatDate(new Date(iso), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'); } catch (e) { return ''; } }
function autor_(txt) { return { name: EMPRESA.toUpperCase() + ' · ' + txt }; }

function evtRH_(m, nota, acao) { var titulos = { 'adv+': 'Advertência aplicada', 'adv-': 'Advertência removida', demitir: 'Desligamento', readmitir: 'Readmissão' }; var f = [{ name: 'Funcionário', value: cut_(m.nome, 100), inline: true }, { name: 'Cargo', value: m.status === 'Demitido' ? 'Desligado' : m.status, inline: true }, { name: 'Advertências', value: m.adv === 0 ? 'Nenhuma' : m.adv + 'ª ativa', inline: true }]; return { color: corM_(m.status), author: autor_('GESTÃO DE PESSOAL · ATUALIZAÇÃO'), title: titulos[acao] || 'Ficha atualizada', description: cut_(nota, 600), fields: f, footer: { text: EMPRESA + ' | Gestão de Pessoal · ' + agora_() }, timestamp: new Date().toISOString() }; }
function evtCand_(c, antes, nota) { var st = c.status, mudou = antes && antes !== st, cor = st === 'Reprovado' ? 9807270 : st === 'Contratado' ? 3066993 : 3447003, titulo, desc; if (st === 'Contratado' && mudou) { titulo = 'Candidato contratado'; desc = '**' + c.nome + '** foi contratado(a).'; } else if (st === 'Reprovado' && mudou) { titulo = 'Candidatura encerrada'; desc = 'A candidatura de **' + c.nome + '** foi encerrada.'; } else if (mudou) { titulo = 'Status: ' + st; desc = '**' + antes + '** › **' + st + '**'; } else { titulo = 'Nota do RH'; desc = 'Nova anotação.'; } var f = [{ name: 'Candidato', value: cut_(c.nome, 100), inline: true }, { name: 'Vaga', value: c.vaga || '—', inline: true }]; if (nota) f.push({ name: 'Nota', value: cut_(nota, 500), inline: false }); return { color: cor, author: autor_('RECRUTAMENTO · ATUALIZAÇÃO'), title: titulo, description: desc, fields: f, footer: { text: EMPRESA + ' | Recrutamento · ' + agora_() }, timestamp: new Date().toISOString() }; }

/* ==================== REGISTRO DE AÇÕES (envolve os endpoints que alteram dados) ==================== */
var ACOES = {
  arquivarAntigos: ['Arquivou registros antigos no Discord', 0],
  salvarEmpresa: ['Salvou contrato', 0],
  excluirEmpresa: ['Excluiu contrato', 0],
  excluirEmpresasLote: ['Excluiu contratos em lote', 0],
  registrarRecebimento: ['Registrou recebimento', 0],
  addGasto: ['Registrou gasto', 0],
  editarGasto: ['Editou gasto', 0],
  excluirGasto: ['Excluiu gasto', 0],
  excluirGastosLote: ['Excluiu gastos em lote', 0],
  addEntrada: ['Registrou entrada avulsa', 0],
  excluirEntradasLote: ['Excluiu entradas em lote', 0],
  salvarCaixa: ['Atualizou o caixa', 0],
  salvarMetas: ['Alterou as metas', 0],
  relatorioEnviar: ['Enviou relatório mensal', 0],
  reenviarContratoEmpresa: ['Reenviou contrato de empresa', 0],
  reembDecidir: ['Decidiu reembolso', 0],
  excluirReembolsosLote: ['Excluiu reembolsos em lote', 0],
  enviarFichaDiscord: ['Criou ficha', 1],
  updateMember: ['Atualizou membro', 0],
  deleteMember: ['Excluiu membro', 0],
  deleteMembersLote: ['Excluiu membros em lote', 0],
  updateCandidate: ['Atualizou candidato', 0],
  contratarCandidato: ['Contratou candidato', 0],
  deleteCandidate: ['Excluiu candidato', 0],
  deleteCandidatesLote: ['Excluiu candidatos em lote', 0],
  addNotaEntrevista: ['Nota de entrevista', 0],
  reenviarContratoMembro: ['Reenviou contrato de membro', 0],
  solicDecidir: ['Decidiu solicitação', 0],
  excluirSolicitacoesLote: ['Excluiu solicitações em lote', 0],
  ocorrStatus: ['Atualizou ocorrência', 0],
  excluirOcorrenciasLote: ['Excluiu ocorrências em lote', 0],
  salvarVeiculoInfo: ['Atualizou veículo', 0],
  avisoSalvar: ['Publicou aviso', 0],
  avisoExcluir: ['Excluiu aviso', 0],
  salvarConfig: ['Alterou configurações', 0],
  savePrices: ['Atualizou tabela de preços', 0],
  salvarAcesso: ['Salvou acesso de funcionário', 0],
  removerAcesso: ['Removeu acesso', 0],
  ressincronizarTodos: ['Ressincronizou fichas', 0],
  limparReembolsosAntigos: ['Limpou reembolsos antigos', 0],
  funcEnviarReembolso: ['Enviou pedido de reembolso', 0],
  funcCancelarReembolso: ['Cancelou pedido de reembolso', 0],
  funcTrocarSenha: ['Alterou a própria senha', 0],
  funcSolicitar: ['Pediu folga ou ausência', 0],
  funcPedirConta: ['Pediu troca de conta bancária', 0],
  funcCancelarSolic: ['Cancelou solicitação', 0],
  funcOcorrencia: ['Registrou ocorrência', 0],
};
function salvarEmpresa() { return comAcao_('salvarEmpresa', arguments, salvarEmpresa_i_); }
function excluirEmpresa() { return comAcao_('excluirEmpresa', arguments, excluirEmpresa_i_); }
function excluirEmpresasLote() { return comAcao_('excluirEmpresasLote', arguments, excluirEmpresasLote_i_); }
function registrarRecebimento() { return comAcao_('registrarRecebimento', arguments, registrarRecebimento_i_); }
function addGasto() { return comAcao_('addGasto', arguments, addGasto_i_); }
function editarGasto() { return comAcao_('editarGasto', arguments, editarGasto_i_); }
function excluirGasto() { return comAcao_('excluirGasto', arguments, excluirGasto_i_); }
function excluirGastosLote() { return comAcao_('excluirGastosLote', arguments, excluirGastosLote_i_); }
function addEntrada() { return comAcao_('addEntrada', arguments, addEntrada_i_); }
function excluirEntradasLote() { return comAcao_('excluirEntradasLote', arguments, excluirEntradasLote_i_); }
function salvarCaixa() { return comAcao_('salvarCaixa', arguments, salvarCaixa_i_); }
function salvarMetas() { return comAcao_('salvarMetas', arguments, salvarMetas_i_); }
function relatorioEnviar() { return comAcao_('relatorioEnviar', arguments, relatorioEnviar_i_); }
function reenviarContratoEmpresa() { return comAcao_('reenviarContratoEmpresa', arguments, reenviarContratoEmpresa_i_); }
function reembDecidir() { return comAcao_('reembDecidir', arguments, reembDecidir_i_); }
function excluirReembolsosLote() { return comAcao_('excluirReembolsosLote', arguments, excluirReembolsosLote_i_); }
function enviarFichaDiscord() { return comAcao_('enviarFichaDiscord', arguments, enviarFichaDiscord_i_); }
function updateMember() { return comAcao_('updateMember', arguments, updateMember_i_); }
function deleteMember() { return comAcao_('deleteMember', arguments, deleteMember_i_); }
function deleteMembersLote() { return comAcao_('deleteMembersLote', arguments, deleteMembersLote_i_); }
function updateCandidate() { return comAcao_('updateCandidate', arguments, updateCandidate_i_); }
function contratarCandidato() { return comAcao_('contratarCandidato', arguments, contratarCandidato_i_); }
function deleteCandidate() { return comAcao_('deleteCandidate', arguments, deleteCandidate_i_); }
function deleteCandidatesLote() { return comAcao_('deleteCandidatesLote', arguments, deleteCandidatesLote_i_); }
function addNotaEntrevista() { return comAcao_('addNotaEntrevista', arguments, addNotaEntrevista_i_); }
function reenviarContratoMembro() { return comAcao_('reenviarContratoMembro', arguments, reenviarContratoMembro_i_); }
function solicDecidir() { return comAcao_('solicDecidir', arguments, solicDecidir_i_); }
function excluirSolicitacoesLote() { return comAcao_('excluirSolicitacoesLote', arguments, excluirSolicitacoesLote_i_); }
function ocorrStatus() { return comAcao_('ocorrStatus', arguments, ocorrStatus_i_); }
function excluirOcorrenciasLote() { return comAcao_('excluirOcorrenciasLote', arguments, excluirOcorrenciasLote_i_); }
function salvarVeiculoInfo() { return comAcao_('salvarVeiculoInfo', arguments, salvarVeiculoInfo_i_); }
function avisoSalvar() { return comAcao_('avisoSalvar', arguments, avisoSalvar_i_); }
function avisoExcluir() { return comAcao_('avisoExcluir', arguments, avisoExcluir_i_); }
function salvarConfig() { return comAcao_('salvarConfig', arguments, salvarConfig_i_); }
function savePrices() { return comAcao_('savePrices', arguments, savePrices_i_); }
function salvarAcesso() { return comAcao_('salvarAcesso', arguments, salvarAcesso_i_); }
function removerAcesso() { return comAcao_('removerAcesso', arguments, removerAcesso_i_); }
function ressincronizarTodos() { return comAcao_('ressincronizarTodos', arguments, ressincronizarTodos_i_); }
function limparReembolsosAntigos() { return comAcao_('limparReembolsosAntigos', arguments, limparReembolsosAntigos_i_); }
function funcEnviarReembolso() { return comAcao_('funcEnviarReembolso', arguments, funcEnviarReembolso_i_); }
function funcCancelarReembolso() { return comAcao_('funcCancelarReembolso', arguments, funcCancelarReembolso_i_); }
function funcTrocarSenha() { return comAcao_('funcTrocarSenha', arguments, funcTrocarSenha_i_); }
function funcSolicitar() { return comAcao_('funcSolicitar', arguments, funcSolicitar_i_); }
function funcPedirConta() { return comAcao_('funcPedirConta', arguments, funcPedirConta_i_); }
function funcCancelarSolic() { return comAcao_('funcCancelarSolic', arguments, funcCancelarSolic_i_); }
function funcOcorrencia() { return comAcao_('funcOcorrencia', arguments, funcOcorrencia_i_); }
function antigos_(dias) {
  var lim = Date.now() - dias * 864e5, velho = function (x) { return new Date(x.criadoEm).getTime() < lim; };
  return { reemb: reembolsos_().filter(function (r) { return r.status !== 'Pendente' && velho(r); }),
    solic: solics_().filter(function (x) { return x.status !== 'Pendente' && velho(x); }),
    ocorr: ocors_().filter(function (o) { return o.status === 'Resolvida' && velho(o); }) };
}
// Manda para o Discord um arquivo com os registros encerrados há mais de N dias e só então apaga do sistema.
function arquivarAntigos_i_(senha, dias) {
  try {
    if (!okP_(senha, 'adm')) return NAO_;
    if (!hookBase_(HOOKS.arq)) return { success: false, message: 'Configure o webhook de Arquivo (Configurações > Discord) antes de arquivar.' };
    dias = Math.max(30, Number(dias) || 90);
    var a = antigos_(dias), n = a.reemb.length + a.solic.length + a.ocorr.length;
    if (!n) return { success: true, message: 'Não há registros antigos para arquivar.' };
    var blob = Utilities.newBlob(JSON.stringify({ geradoEm: agora_(), empresa: EMPRESA, diasCorte: dias, reembolsos: a.reemb, solicitacoes: a.solic, ocorrencias: a.ocorr }, null, 2), 'application/json', 'arquivo-' + hojeSP_() + '.json');
    var emb = { author: autor_('ARQUIVO'), title: 'Registros arquivados — ' + fmtData_(hojeSP_()), color: 9807270, description: n + ' registro(s) com mais de ' + dias + ' dias: ' + a.reemb.length + ' reembolso(s), ' + a.solic.length + ' solicitação(ões) e ' + a.ocorr.length + ' ocorrência(s).', footer: { text: EMPRESA + ' | Arquivo · ' + agora_() }, timestamp: new Date().toISOString() };
    var p = postarArq_(HOOKS.arq, emb, 'Arquivo — ' + fmtData_(hojeSP_()), blob, null);
    if (p.erro) return { success: false, message: 'O arquivo não foi enviado, então nada foi apagado: ' + p.erro };
    a.reemb.forEach(function (r) { P_().deleteProperty('R_' + r.id); });
    a.solic.forEach(function (x) { P_().deleteProperty('S_' + x.id); });
    a.ocorr.forEach(function (o) { P_().deleteProperty('O_' + o.id); });
    inv_(); return { success: true, message: n + ' registro(s) arquivado(s) no Discord e removido(s) do sistema.' };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function arquivarAntigos() { return comAcao_('arquivarAntigos', arguments, arquivarAntigos_i_); }
// Entrada única: a diretoria e os funcionários usam a mesma tela. Quem é diretoria só se sabe pelo usuário configurado.
function entrar(u, s, manter) {
  try {
    u = String(u || '').trim().toLowerCase(); s = String(s || '');
    if (!s) return { success: false, message: 'Informe a senha.' };
    var au = (P_().getProperty('ADMIN_USER') || '').toLowerCase();
    if ((au && u === au) || (!au && !u)) {
      var cred = au ? au + '\n' + s : s;
      if (!ok_(cred)) return { success: false, message: 'Usuário ou senha incorretos.' };
      var tokenAdm = criarSessao_('admin', au, '', '', !!manter);
      return { success: true, tipo: 'admin', token: tokenAdm, cfg: getConfig({ token: tokenAdm }) };
    }
    if (!u) return { success: false, message: 'Informe o usuário.' };
    var L = loginFunc_({ u: u, s: s });
    if (!L.ok) return { success: false, message: L.msg };
    var tokenFunc = criarSessao_('func', L.a.usuario, L.m.id, L.a.perfil, !!manter);
    var dados = funcMeus({ token: tokenFunc });
    if (!dados.success) return { success: false, message: dados.message };
    return { success: true, tipo: 'func', token: tokenFunc, dados: dados };
  } catch (e) { return { success: false, message: 'Erro: ' + e }; }
}
function encerrarSessaoRpc(token) { return encerrarSessao(token); }
