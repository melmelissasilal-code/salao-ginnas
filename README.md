# 💇‍♀️ Agente Virtual Gabi — Salão Ginnas

Este repositório contém o ecossistema completo de atendimento automatizado e homologação para a assistente virtual **Gabi** do **Salão Ginnas**. A solução foi desenhada para resolver o desafio de operar em um **número de WhatsApp Misto (Pessoal + Profissional)**, garantindo privacidade para conversas casuais e atendimento fluido para clientes comerciais.

O projeto é dividido em duas partes principais:
1. **Simulador de Alta Fidelidade (Front-end)**: Interface gráfica de smartphone para testes rápidos locais.
2. **Servidor Backend Integrador (Node.js/Production)**: API pronta para ser hospedada na nuvem que conecta a **Evolution API (WhatsApp)** ao painel e gerencia o atendimento real.

---

## 🖥️ 1. Como Usar o Simulador (Front-end)

O simulador serve para testar as regras do roteiro da Gabi de forma visual no seu computador:
1. Abra o arquivo `index.html` diretamente em qualquer navegador moderno.
2. Nenhuma instalação é necessária para o simulador; tudo roda usando HTML, CSS e JavaScript puros locais.
3. **Testando a Triagem Gatekeeper**:
   - Envie expressões familiares (ex: *"Oi mãe, comprou o pão?"* ou *"Macho, tu não sabe da última..."*) e veja o bot silenciar-se e logar o bloqueio no console em tempo real.
   - Envie termos profissionais (ex: *"Gostaria de agendar um corte"*) ou use os chips rápidos para iniciar o fluxo da Gabi.
4. **Editar Preços**: Você pode clicar diretamente sobre os valores em dourado no painel à esquerda (ex: `R$ 120`) e alterá-los. O simulador atualizará a fala da Gabi com o novo valor base imediatamente.

---

## ⚙️ 2. Como Rodar o Servidor de Produção (Integração WhatsApp Real)

O arquivo [server.js](file:///e:/Projetos%20Antigravity/Agente%20de%20agendamento/server.js) é a API de produção Node.js pronta para ser integrada a instâncias da **Evolution API**.

### Pré-requisitos
- Node.js instalado (v16 ou superior).
- Uma instância ativa da **Evolution API** conectada ao WhatsApp da proprietária.

### Execução Local
1. No seu terminal, instale as dependências na raiz do projeto:
   ```bash
   npm install
   ```
2. Crie um arquivo chamado `.env` na raiz do projeto copiando o modelo de `.env.example`:
   ```bash
   cp .env.example .env
   ```
3. Preencha as variáveis de ambiente no `.env` com suas credenciais:
   - `PORT`: Porta onde o servidor Express rodará (padrão `3000`).
   - `EVOLUTION_API_URL`: A URL da sua API Evolution (ex: `https://api-evolution.saloon.com`).
   - `EVOLUTION_API_KEY`: Chave global da Evolution API para autorização.
   - `EVOLUTION_INSTANCE_NAME`: O nome da instância que lê/envia as mensagens do WhatsApp.
   - `ADMIN_WEBHOOK_URL`: A URL do seu webhook do painel administrativo (onde os agendamentos confirmados serão enviados).
4. Inicie o servidor:
   ```bash
   npm start
   ```
   *(Ou `npm run dev` para reiniciar o servidor automaticamente a cada modificação em ambiente local).*

### Cadastrando o Webhook na Evolution API
Para que a Evolution envie as mensagens recebidas no WhatsApp para o seu servidor integrador, configure um Webhook no painel da Evolution com as seguintes configurações:
- **URL do Webhook**: `https://seu-servidor-hospedado.com/webhook/whatsapp`
- **Eventos selecionados**: `MESSAGES_UPSERT`
- **Status**: Habilitado

---

## ☁️ 3. Instruções de Deploy na Nuvem (Produção)

Para que a automação rode 24/7 de forma estável, hospede o servidor Node.js em uma plataforma em nuvem como **Render** ou **Railway** (ambas com planos gratuitos extremamente acessíveis):

### Deploy no Render (Recomendado)
1. Crie uma conta no [Render](https://render.com/).
2. Conecte o repositório Git do seu projeto.
3. Crie um novo **Web Service**.
4. Configure os campos de Build e Start:
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Vá na aba **Environment** e configure as mesmas variáveis de ambiente definidas no arquivo `.env` (`EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, etc.).
6. Clique em **Deploy**. O Render gerará uma URL pública HTTPS segura (ex: `https://ginnas-integrator.onrender.com`).
7. Copie essa URL pública e cadastre-a como Webhook na Evolution API apontando para `https://ginnas-integrator.onrender.com/webhook/whatsapp`.

---

## 🔒 4. Camadas de Segurança e Backup
- **agendamentos.json**: Ao confirmar um agendamento no Passo 6, o servidor grava uma cópia de segurança local do payload do cliente no arquivo `agendamentos.json` na raiz da hospedagem, servindo como backup de falha de conexão de rede.
- **Triagem Gatekeeper**: O servidor filtra internamente mensagens de cunho pessoal antes de chamar qualquer API ou consumir banda, economizando recursos e protegendo o WhatsApp da proprietária contra falsos positivos.
