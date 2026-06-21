# PRD — Agente de Agendamento Virtual (Gabi) - Salão Ginnas

## 1. Overview
Este projeto consiste no desenvolvimento do agente de agendamento inteligente para o **Salão Ginnas**. A assistente virtual, batizada de **Gabi**, é projetada para ser acolhedora, sofisticada e eficiente, conduzindo o cliente por uma jornada de autocuidado desde o primeiro contato no chat. O foco principal é converter conversas informais em agendamentos de serviços concluídos, além de sanar dúvidas comuns.

## 2. Problem Statement
O Salão Ginnas necessita de um canal de atendimento ágil e humanizado no WhatsApp. Como a proprietária utiliza seu **número pessoal misto** para atender clientes e conversar com amigos/família, o bot precisa de uma camada inteligente de triagem (Gatekeeper) para silenciar-se perante conversas pessoais, evitando interrupções em assuntos cotidianos, e ativar-se estritamente perante contatos de teor profissional. Além disso, os dados devem ser sincronizados em tempo real com o painel administrativo.

## 3. Goals & Success Metrics
- **Objetivo 1:** Automatizar 100% dos contatos iniciais de agendamento profissional no chat de forma fluida.
- **Objetivo 2:** Garantir 100% de privacidade para conversas pessoais, identificando contatos informais e silenciando o bot com a tag `[IGNORAR_MENSAGEM]`.
- **Objetivo 3:** Integrar os agendamentos confirmados em tempo real com o painel de administração do salão via webhook.
- **Objetivo 4 (Produção):** Disponibilizar o código do servidor backend integrador pronto para conectar a Evolution API (WhatsApp) ao painel de administração e à IA de conversação.

## 4. Non-Goals (Out of Scope)
- Processamento direto de pagamentos no chat.
- Hospedagem e provisionamento de infraestrutura em nuvem do servidor (o usuário hospedará a aplicação).

## 5. User Stories
- **Como proprietária do Salão Ginnas**, quero que a IA atenda automaticamente meus clientes que entram em contato no WhatsApp, mas não responda meu marido, filhos ou amigas que enviam mensagens pessoais.
- **Como administradora do salão**, quero que o servidor backend capture os eventos do WhatsApp, realize a triagem e envie as confirmações para a tabela do painel administrativo.

## 6. Functional Requirements
### R1. Fluxo de Agendamento Guiado (6 Passos)
1. **Saudação e Conexão:** Boas-vindas personalizadas ressaltando o universo de autocuidado do Salão Ginnas.
2. **Entendimento do Serviço:** Classificação/Seleção inteligente das áreas: Cabelo, Unhas ou Estética e Olhar.
3. **Preferência de Data/Hora:** Captura de preferências de período (manhã/tarde) ou dia da semana (terça a sábado, 09h às 19h).
4. **Sugestão de Opções:** Apresentação de 2 a 3 horários reais/simulados para a cliente escolher.
5. **Cadastro Rápido:** Solicitação elegante de Nome Completo e Telefone de contato.
6. **Confirmação e Boas-Vindas:** Fechamento amigável com resumo dos dados do agendamento.

### R2. Regras de Negócio e Comportamento
- **Não-Paredão:** Respostas curtas, dinâmicas, separadas por parágrafos curtos ou balões de chat distintos.
- **Alternativas de Horário:** Se o horário pedido não estiver vago, sugerir opções próximas de forma acolhedora.
- **Consultas Complexas:** Para dúvidas sobre químicas complexas capilares, solicitar fotos do cabelo atual ou propor avaliação presencial gratuita.
- **Transbordo Humano:** Se o cliente solicitar explicitamente um atendente humano ou se a dúvida for muito complexa, simular o encaminhamento para o profissional humano imediatamente ("Um segundinho! ✨") e encerrar a automação.
- **Fallback Automático:** 3 erros seguidos de interpretação no mesmo passo da conversa acionam o transbordo para humano.

### R3. Triagem de Número Misto (Gatekeeper)
- **Modo Silencioso:** Analisar a entrada para conversas pessoais/informais (ex: "Oi mãe", "Tudo bem, sumida?", "Comprou o pão?", "Vamos almoçar?"). Se classificado como pessoal, o bot deve silenciar-se e retornar `[IGNORAR_MENSAGEM]`.
- **Modo Profissional:** Ativar a Gabi caso identifique palavras comerciais ("agendar", "corte", "preço", "unha", "horários") ou quando a conversa se iniciar com a mensagem pré-formatada do site.
- **Link de Ativação do Site:** Simular a entrada do cliente clicando no botão do site oficial com o texto de ativação: `"Olá! Gostaria de conhecer os serviços e agendar um momento no Salão Ginnas ✨"`.

### R4. Integração e Transmissão via Webhook
- **Disparo de Payload:** Ao confirmar o agendamento no Passo 6, disparar um payload JSON via HTTP POST/Webhook contendo: Nome, Telefone, Serviço e Data/Hora para o painel.

### R5. Servidor de Produção (Integração WhatsApp Real) [NOVO]
- **Endpoint do Webhook:** Criar rota `/webhook/whatsapp` para receber mensagens em tempo real da Evolution API / Z-API.
- **Gerenciador de Memória:** Guardar o estado da conversa e a flag `isProfessional` de cada cliente de forma persistente em memória (objeto temporário) ou banco.
- **Conexão com API de Envio:** Rota para disparar respostas em texto de volta para a Evolution API.

## 7. Non-Functional Requirements
- **Segurança:** Configuração de variáveis de ambiente (`.env`) para as chaves de API do WhatsApp e tokens.
- **Portabilidade:** Servidor construído em Node.js com Express para fácil implantação no Render, Railway ou VPS.

## 8. Technical Architecture
- **Interface Frontend:** Single Page Application (SPA) para o painel de administração e simulação.
- **Servidor Backend Integrador (Produção) [NOVO]:** API Node.js (Express) que atua como o cérebro da integração, escutando webhook de mensagens do WhatsApp, rodando o motor do Gatekeeper, gerenciando a máquina de estados de agendamento e enviando as respostas de volta ao WhatsApp.

## 9. Open Questions (Resolvidas)
- **Mecanismo de Inteligência:** Máquina de estados estruturada no MVP.
- **Preços dos Serviços:** Objeto de configuração `PRECOS_BASE`.

## 10. Timeline & Milestones
- **Fase 1:** Criação do Simulador Web de Homologação (Concluído).
- **Fase 2:** Desenvolvimento do Servidor Backend de Integração Real para WhatsApp (Fase Atual).
