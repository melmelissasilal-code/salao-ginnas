// SERVIDOR BACKEND INTEGRADOR DA GABI — SALÃO GINNAS
// Conecta a Evolution API (WhatsApp) ao painel administrativo e gerencia a triagem Gatekeeper

const express = require('express');
const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');
require('dotenv').config();

const app = express();
app.use(express.json());

// CONFIGURAÇÕES E VARIÁVEIS DE AMBIENTE
const PORT = process.env.PORT || 3000;
const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL;
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY;
const EVOLUTION_INSTANCE_NAME = process.env.EVOLUTION_INSTANCE_NAME;
const ADMIN_WEBHOOK_URL = process.env.ADMIN_WEBHOOK_URL;
const BACKUP_FILE = path.join(__dirname, 'agendamentos.json');

// Estados do Roteiro de Agendamento
const STATES = {
    IDLE: 'IDLE',
    STEP_1_WELCOME: 'STEP_1_WELCOME',
    STEP_2_SERVICE: 'STEP_2_SERVICE',
    STEP_3_DATETIME: 'STEP_3_DATETIME',
    STEP_4_CHOOSE_SLOT: 'STEP_4_CHOOSE_SLOT',
    STEP_5_COLLECT_DATA: 'STEP_5_COLLECT_DATA',
    STEP_6_CONFIRM: 'STEP_6_CONFIRM',
    HUMAN_TRANSBORDO: 'HUMAN_TRANSBORDO'
};

// Objeto em memória para persistir as sessões dos usuários ativos no WhatsApp
// Em produção de grande escala, prefira usar Redis ou um banco de dados
const userSessions = {};

// REGEX DO FILTRO DE TRIAGEM (Conversa Pessoal vs Comercial)
const PERSONAL_KEYWORDS_REGEX = /\b(macho|mulher|valha|mermão|oxe|bora|mãe|pai|filha|filho|mana|mano|amiga|johny|mel|melissa|almoçar|pão|chave|carro|tô chegando|casa|sumido|almoço)\b/i;
const PROFESSIONAL_KEYWORDS_REGEX = /\b(agendar|marcar|horário|cabelo|unha|unhas|sobrancelha|corte|escova|lavagem|mechas|luzes|hidratação|preço|valor|ginnas|salao|salão)\b/i;

// Função para classificar se a mensagem tem teor de conversa informal/familiar
function classificarMensagemPessoal(text) {
    const normalizedText = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    
    const triggersPersonal = PERSONAL_KEYWORDS_REGEX.test(normalizedText);
    const triggersProfessional = PROFESSIONAL_KEYWORDS_REGEX.test(normalizedText);

    // Se o usuário clicou no link oficial do site com a frase pré-formatada, forçamos profissional
    if (text.includes("Olá! Gostaria de conhecer os serviços e agendar um momento no Salão Ginnas")) {
        return false;
    }

    // Se contiver palavras profissionais, priorizamos o atendimento comercial
    if (triggersProfessional) {
        return false;
    }

    return triggersPersonal;
}

// ROTA DO WEBHOOK PRINCIPAL (Chamada pela Evolution API a cada nova mensagem recebida)
app.post('/webhook/whatsapp', async (req, res) => {
    try {
        const body = req.body;
        
        // Verifica se a mensagem recebida é de texto e se não foi enviada pelo próprio bot (evitar loop)
        if (!body || body.event !== "messages.upsert" || body.data?.key?.fromMe) {
            return res.status(200).send("Ignorado: Mensagem vazia, de saída ou evento irrelevante.");
        }

        const senderNumber = body.data.key.remoteJid; // Identificador do usuário (ex: 5585992207914@s.whatsapp.net)
        const messageText = body.data.message?.conversation || body.data.message?.extendedTextMessage?.text;

        if (!messageText) {
            return res.status(200).send("Ignorado: Tipo de mensagem não suportado (ex: imagem, áudio).");
        }

        console.log(`[Mensagem Recebida] De: ${senderNumber} | Texto: "${messageText}"`);

        // Inicializa a sessão se for um contato novo
        if (!userSessions[senderNumber]) {
            userSessions[senderNumber] = {
                state: STATES.IDLE,
                isProfessional: false,
                clientName: '',
                phone: senderNumber.split('@')[0], // Captura número do WhatsApp
                service: '',
                dateTime: '',
                errorCount: 0
            };
        }

        const session = userSessions[senderNumber];

        // 1. Se já está em transbordo humano manual, ignora o processamento do bot
        if (session.state === STATES.HUMAN_TRANSBORDO) {
            console.log(`[IGNORADO] Usuário ${senderNumber} em atendimento manual/humano.`);
            return res.status(200).send("[IGNORAR_MENSAGEM] Usuário em atendimento humano.");
        }

        // 2. Camada Gatekeeper: Se não está marcado como profissional, faz a triagem
        if (!session.isProfessional) {
            if (classificarMensagemPessoal(messageText)) {
                // Classificado como pessoal: responde com 200 OK sem disparar mensagem no WhatsApp
                console.log(`[GATEKEEPER] Conversa Pessoal detectada de ${senderNumber}. Bot silenciado.`);
                return res.status(200).send("[IGNORAR_MENSAGEM] Pessoal/Familiar silenciado.");
            } else {
                // Ativa o bot comercial
                session.isProfessional = true;
                session.state = STATES.STEP_1_WELCOME;
                console.log(`[GATEKEEPER] Conversa Profissional detectada de ${senderNumber}. Bot ativado.`);
            }
        }

        // 3. Execução da Máquina de Estados da Gabi
        await rodarMaquinaDeEstados(senderNumber, messageText);

        return res.status(200).send("Webhook processado com sucesso.");
    } catch (error) {
        console.error("Erro no processamento do webhook:", error);
        return res.status(500).send("Erro interno do servidor.");
    }
});

// MOTOR DA MÁQUINA DE ESTADOS (Conversação comercial da Gabi)
async function rodarMaquinaDeEstados(senderNumber, userInput) {
    const session = userSessions[senderNumber];
    
    // Objeto padrão de preços de fallback (pode vir a ser carregado de banco futuramente)
    const precos = { corte: "R$ 120", lavagem: "R$ 80" };

    switch (session.state) {
        case STATES.STEP_1_WELCOME:
            await enviarMensagemWhatsApp(senderNumber, "Olá! Seja muito bem-vinda ao universo de autocuidado do Salão Ginnas. ✨ Eu sou a Gabi, sua assistente virtual. Como posso deixar o seu dia mais especial hoje? 💖");
            session.state = STATES.STEP_2_SERVICE;
            break;

        case STATES.STEP_2_SERVICE:
            const inputClean = userInput.toLowerCase();
            
            if (inputClean.includes('atendente') || inputClean.includes('humano') || inputClean.includes('falar com alguém')) {
                await triggerTransbordo(senderNumber);
                break;
            }

            if (inputClean.includes('corte')) {
                session.service = "Corte Customizado";
                await enviarMensagemWhatsApp(senderNumber, `Perfeito! O valor base para o **Corte Customizado** é a partir de ${precos.corte}. Um investimento delicioso em você! 💇‍♀️\n\nQual seria o melhor dia da semana (de terça a sábado) ou o período (manhã ou tarde) ideal para encaixar na sua rotina? 🗓️`);
                session.state = STATES.STEP_3_DATETIME;
            } else if (inputClean.includes('lavagem') || inputClean.includes('terapeutica')) {
                session.service = "Lavagem Terapêutica";
                await enviarMensagemWhatsApp(senderNumber, `Ótima escolha! A nossa **Lavagem Terapêutica** fica a partir de ${precos.lavagem}. Um momento relaxante incrível! ✨\n\nQual seria o melhor dia da semana (de terça a sábado) ou período ideal para você?`);
                session.state = STATES.STEP_3_DATETIME;
            } else {
                // Checar se detecta outros serviços simples
                let detectou = false;
                ['escova', 'hidratacao', 'nutricao', 'reconstrucao'].forEach(s => {
                    if (inputClean.normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(s)) {
                        session.service = s.charAt(0).toUpperCase() + s.slice(1);
                        detectou = true;
                    }
                });

                if (detectou) {
                    await enviarMensagemWhatsApp(senderNumber, `Maravilhoso! Vamos cuidar da sua beleza com a nossa **${session.service}**. ✨\n\nQual o melhor dia da semana (terça a sábado) ou período para você vir nos visitar?`);
                    session.state = STATES.STEP_3_DATETIME;
                } else {
                    session.errorCount++;
                    if (session.errorCount >= 3) {
                        await triggerTransbordoByError(senderNumber);
                    } else {
                        await enviarMensagemWhatsApp(senderNumber, "Cuidamos de cabelos (Corte, Escova, Lavagem Terapêutica, Tratamentos), Unhas e Design do Olhar. Qual desses procedimentos você gostaria de realizar hoje? ✨");
                    }
                }
            }
            break;

        case STATES.STEP_3_DATETIME:
            session.dateTime = userInput; // Salva o dia/período escolhido
            await enviarMensagemWhatsApp(senderNumber, `Deixa eu dar uma olhadinha nos nossos espaços de autocuidado para ${userInput}... 🔎\n\nConsegui opções excelentes! Qual fica melhor para você:\n1️⃣ **Sábado às 10:00**\n2️⃣ **Sábado às 14:00**\n3️⃣ **Sábado às 16:00**? ✨`);
            session.state = STATES.STEP_4_CHOOSE_SLOT;
            break;

        case STATES.STEP_4_CHOOSE_SLOT:
            session.dateTime += " às " + userInput; // Concatena o horário/número da opção
            await enviarMensagemWhatsApp(senderNumber, "Excelente escolha! Já separei esse momento na nossa agenda para você. 🥰\n\nPara finalizar a sua reserva de bem-estar com segurança, qual o seu **Nome Completo**? ✨");
            session.state = STATES.STEP_5_COLLECT_DATA;
            break;

        case STATES.STEP_5_COLLECT_DATA:
            session.clientName = userInput;
            await enviarMensagemWhatsApp(senderNumber, `Obrigada, ${userInput}! E por último, qual o seu número de **Telefone com DDD** apenas para confirmarmos em caso de qualquer imprevisto? 📱`);
            session.state = STATES.STEP_6_CONFIRM;
            break;

        case STATES.STEP_6_CONFIRM:
            session.phone = userInput;
            
            // Mensagem de conclusão enviada ao WhatsApp
            await enviarMensagemWhatsApp(senderNumber, `Prontinho, ${session.clientName}! Seu momento de autocuidado está oficialmente confirmado! 🎉\n\n💇‍♀️ **Serviço:** ${session.service}\n🗓️ **Data/Hora:** ${session.dateTime}\n\nNossa equipe já está super ansiosa para receber você e transformar o seu dia aqui no Salão Ginnas! Nos vemos em breve! 💖✨`);
            
            // Gravação do Backup Local em Arquivo JSON
            salvarBackupLocal({
                name: session.clientName,
                phone: session.phone,
                service: session.service,
                dateTime: session.dateTime,
                timestamp: new Date().toISOString()
            });

            // Disparador do Webhook do Painel Admin
            await enviarWebhookAdmin({
                client_name: session.clientName,
                client_phone: session.phone,
                service_name: session.service,
                appointment_time: session.dateTime
            });

            // Reseta a sessão do usuário após concluir
            delete userSessions[senderNumber];
            break;
    }
}

// FUNÇÃO PARA ENVIAR MENSAGEM VIA EVOLUTION API (WHATSAPP REAL)
async function enviarMensagemWhatsApp(numeroJid, texto) {
    try {
        console.log(`[Enviando WhatsApp] Para: ${numeroJid} | Texto: "${texto}"`);
        
        const url = `${EVOLUTION_API_URL}/message/sendText/${EVOLUTION_INSTANCE_NAME}`;
        
        const payload = {
            "number": numeroJid,
            "options": {
                "delay": 1200,
                "presence": "composing"
            },
            "textMessage": {
                "text": texto
            }
        };

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': EVOLUTION_API_KEY
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Erro HTTP da Evolution API: ${response.status} - ${errText}`);
        }

        console.log(`[Sucesso Envio] Mensagem enviada para ${numeroJid}`);
    } catch (error) {
        console.error(`Erro ao enviar mensagem para ${numeroJid}:`, error);
    }
}

// FUNÇÃO PARA ENVIAR DADOS CONFIRMADOS PARA O WEBHOOK DO PAINEL ADMIN
async function enviarWebhookAdmin(dadosAgendamento) {
    try {
        console.log(`[Disparando Webhook Admin] Enviando dados para: ${ADMIN_WEBHOOK_URL}`);
        
        const payload = {
            event: "appointment.confirmed",
            timestamp: new Date().toISOString(),
            data: dadosAgendamento
        };

        const response = await fetch(ADMIN_WEBHOOK_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`Status HTTP do Webhook Admin: ${response.status}`);
        }

        console.log(`[Sucesso Webhook Admin] Agendamento sincronizado.`);
    } catch (error) {
        console.error("Falha ao sincronizar com o webhook administrativo:", error);
    }
}

// FUNÇÃO DE BACKUP LOCAL EM JSON (GRAVAÇÃO DE SEGURANÇA NO SERVIDOR)
function salvarBackupLocal(dados) {
    try {
        let appointments = [];
        if (fs.existsSync(BACKUP_FILE)) {
            const fileData = fs.readFileSync(BACKUP_FILE, 'utf8');
            appointments = JSON.parse(fileData || '[]');
        }
        
        appointments.push(dados);
        fs.writeFileSync(BACKUP_FILE, JSON.stringify(appointments, null, 2), 'utf8');
        console.log(`[Backup Local] Agendamento de ${dados.name} salvo com sucesso em agendamentos.json.`);
    } catch (error) {
        console.error("Falha ao gravar arquivo de backup local:", error);
    }
}

// TRANSBORDO MANUAL / ERROS
async function triggerTransbordo(numeroJid) {
    userSessions[numeroJid].state = STATES.HUMAN_TRANSBORDO;
    await enviarMensagemWhatsApp(numeroJid, "Sem problemas! Vou transferir você agora mesmo para um de nossos profissionais te dar uma atenção manual e especial. Um segundinho! ✨");
    console.log(`[TRANSBORDO] Usuário ${numeroJid} transferido voluntariamente para humano.`);
}

async function triggerTransbordoByError(numeroJid) {
    userSessions[numeroJid].state = STATES.HUMAN_TRANSBORDO;
    await enviarMensagemWhatsApp(numeroJid, "Vou chamar um dos nossos especialistas do salão para te ajudar com isso num minutinho! Segura só um instante. 💖");
    console.log(`[TRANSBORDO AUTOMÁTICO] Múltiplos erros no roteiro para ${numeroJid}.`);
}

// Inicialização do Servidor Express
app.listen(PORT, () => {
    console.log(`🚀 Servidor Integrador da Gabi rodando na porta ${PORT}`);
    console.log(`- Webhook do WhatsApp: http://localhost:${PORT}/webhook/whatsapp`);
    console.log(`- Evolution API cadastrada em: ${EVOLUTION_API_URL || 'NÃO CONFIGURADA'}`);
    console.log(`- Destino Admin: ${ADMIN_WEBHOOK_URL || 'NÃO CONFIGURADA'}`);
});
