# Sistema de Transportadora — Google Apps Script

> **Contexto:** sistema de gestão construído para uma comunidade de **roleplay no SA-MP** (San Andreas Multiplayer). A empresa é fictícia, mas a gestão é de verdade: frota, motoristas, entregas e contratos semanais, financeiro, RH/candidatos, ocorrências, solicitações e alertas no Discord — tudo rodando em Google Apps Script, com demo pública em GitHub Pages usando dados fictícios.

## Site de demonstração (GitHub Pages)

**[https://nicolasdvale.github.io/sistema-transportadora-apps-script/](https://nicolasdvale.github.io/sistema-transportadora-apps-script/)**

O site no ar é uma **demonstração estática**: `index.html` + `demo-mock.js` rodam só no navegador, com dados fictícios da "Transportadora Exemplo", sem senha, sem webhook e sem dados reais. As telas (painel, frota/operação, motoristas/RH, entregas, financeiro e configurações) são navegáveis com dados de exemplo. O **backend completo** (persistência, Discord, contratos) continua sendo o Google Apps Script (`Código.gs` + `Index.html`), configurado como descrito abaixo.

Aplicação web de gestão para uma transportadora, construída inteiramente com **Google Apps Script** (backend) e **HTML/CSS/JavaScript** (frontend servido pelo HtmlService). O sistema centraliza a operação logística e administrativa e envia alertas e registros para canais do **Discord** via webhooks.

> Versão publicada com dados de exemplo: nome da empresa, senha padrão e configurações sensíveis foram removidos/sanitizados. Nenhum webhook, token ou dado pessoal real acompanha este repositório.

## Funcionalidades

- **Frota e motoristas**: cadastro de veículos, status, manutenção, motoristas e cargos.
- **Entregas e rotas**: registro de entregas, ocorrências e tabela de preços por tipo de veículo e produto.
- **Financeiro**: reembolsos, ocorrências e controle de valores.
- **Empresas e contratos**: cadastro de empresas clientes e geração de contratos em PDF.
- **Recrutamento (RH)**: candidatos, status do processo seletivo e currículos.
- **Alertas no Discord**: notificações por área (RH, financeiro, entregas, ocorrências, avisos) usando webhooks configuráveis, com suporte a tópicos/fóruns e edição de mensagens já publicadas.
- **Painel administrativo** protegido por senha, com limite de tentativas de login.

## Tecnologias

- Google Apps Script (V8) — `Código.gs`
- HtmlService + HTML/CSS/JavaScript — `Index.html`
- PropertiesService e CacheService para configuração e estado
- UrlFetchApp para integração com a API do Discord
- DocumentApp/DriveApp para geração de contratos em PDF

## Estrutura

| Arquivo | Descrição |
| --- | --- |
| `Código.gs` | Backend: regras de negócio, persistência e integração com o Discord |
| `Index.html` | Interface web (SPA) servida pelo `doGet()` |
| `appsscript.json` | Manifesto do projeto (fuso, runtime e app da Web) |

## Como configurar

1. Crie um projeto em [script.google.com](https://script.google.com) e copie os arquivos `Código.gs`, `Index.html` e `appsscript.json` (ou use o [clasp](https://github.com/google/clasp)).
2. Em **Configurações do projeto → Propriedades do script**, defina os valores reais (nunca os coloque no código):
   - `ADMIN_PASSWORD` — senha do painel administrativo (obrigatória; o código traz apenas um placeholder).
   - `ADMIN_USER` — usuário administrador (opcional).
   - Webhooks do Discord por área: `DISCORD_WEBHOOK_URL`, `CAND_WEBHOOK_URL`, `PRICES_WEBHOOK_URL`, `EMP_WEBHOOK_URL`, `REEMB_WEBHOOK_URL`, `OCO_WEBHOOK_URL`, `AVISOS_WEBHOOK_URL` e `LOG_WEBHOOK_URL`.
   - `MENTION_TOKEN` e `FORUM_TAG` — opcionais, para menções e tags de fórum no Discord.
3. Ajuste a constante `EMPRESA` e os dados padrão (`DEFAULT_VEHICLES`, `DEFAULT_CARGOS`, `DEFAULT_PRICES`) no início do `Código.gs`.
4. Implante como **App da Web** (Implantar → Nova implantação), executando como você, e autorize os escopos solicitados.

## Segurança

- Segredos ficam somente nas **Propriedades do script**, fora do código-fonte.
- Antes de publicar qualquer alteração, revise o diff para não expor webhooks, tokens ou dados pessoais.
