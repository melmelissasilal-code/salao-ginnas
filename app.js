// MAQUINA DE ESTADOS E TRIAGEM DA GABI - SALÃO GINNAS

// Configurações Globais / Estado do App
const WEBHOOK_URL = "https://api.salaoginnas.com.br/v1/webhook";

const PRECOS_PADRAO = {
    corte: "R$ 120",
    lavagem: "R$ 80",
    escova: "R$ 90",
    hidratacao: "R$ 110",
    nutricao: "R$ 130",
    reconstrucao: "R$ 150"
};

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

let currentChatState = STATES.IDLE;
let sessionData = {
    isProfessional: false,
    clientName: '',
    phone: '',
    service: '',
    dateTime: '',
    errorCount: 0
};

// REGEX DO FILTRO DE TRIAGEM (Conversa Pessoal vs Profissional)
// Focado nas gírias cearenses, nomes familiares e termos domésticos sugeridos
const PERSONAL_KEYWORDS_REGEX = /\b(macho|mulher|valha|mermão|oxe|bora|mãe|pai|filha|filho|mana|mano|amiga|johny|mel|melissa|almoçar|pão|chave|carro|tô chegando|casa|sumido|almoço)\b/i;
const PROFESSIONAL_KEYWORDS_REGEX = /\b(agendar|marcar|horário|cabelo|unha|unhas|sobrancelha|corte|escova|lavagem|mechas|luzes|hidratação|preço|valor|ginnas|salao|salão)\b/i;

// DOM Elements
const chatBody = document.getElementById('chat-body');
const chatInput = document.getElementById('chat-input');
const btnSend = document.getElementById('btn-send');
const chipsContainer = document.getElementById('chips-container');
const consoleLog = document.getElementById('console-log');
const appointmentsTableBody = document.querySelector('#appointments-table tbody');
const btnClearData = document.getElementById('btn-clear-data');

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    loadAppointments();
    loadPrices();
    setupPriceEditors();
    
    // Inicia com uma saudação do sistema explicando o simulador
    addSystemLog("Simulador de WhatsApp Misto pronto. Digite uma gíria ou mensagem familiar para ver a IA ignorar [Modo Silencioso], ou algo comercial para ativar a Gabi.");
    
    // Simula mensagem inicial do bot informando ativação
    sendGabiMessage("Olá! Sou o assistente de simulação. Envie uma mensagem para testar o filtro do WhatsApp da proprietária.");
});

// Event Listeners
btnSend.addEventListener('click', handleUserSendMessage);
chatInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') handleUserSendMessage(); });
btnClearData.addEventListener('click', clearAllData);

function handleUserSendMessage() {
    const text = chatInput.value.trim();
    if (!text) return;

    chatInput.value = '';
    addUserMessage(text);
    processIncomingMessage(text);
}

// Mecanismo de Triagem Integrado
function processIncomingMessage(text) {
    // 1. Se já está em modo transbordo humano, ignore totalmente
    if (currentChatState === STATES.HUMAN_TRANSBORDO) {
        addConsoleLog(`[IGNORADO] Mensagem recebida de número em atendimento humano manual. Text: "${text}"`, 'ignored');
        return;
    }

    // 2. Se a sessão ainda não está marcada explicitamente como profissional, roda a triagem
    if (!sessionData.isProfessional) {
        const triggersPersonal = PERSONAL_KEYWORDS_REGEX.test(text);
        const triggersProfessional = PROFESSIONAL_KEYWORDS_REGEX.test(text);

        if (triggersPersonal && !triggersProfessional) {
            // MATCH PESSOAL -> MODO SILENCIOSO [IGNORAR_MENSAGEM]
            addConsoleLog(`[IGNORAR_MENSAGEM] Detectado padrão de Amigo/Família. Text: "${text}"`, 'ignored');
            return;
        } else if (triggersProfessional || text.includes("Vim pelo site do Ginnas")) {
            // MATCH PROFISSIONAL -> ATIVA A GABI
            sessionData.isProfessional = true;
            currentChatState = STATES.STEP_1_WELCOME;
            addConsoleLog(`[ATIVAR GABI] Intenção de Cliente detectada. Text: "${text}"`, 'triggered');
        } else {
            // Padrão ambíguo em número misto -> Por segurança em protótipo, vamos deixar a Gabi se apresentar se parecer comercial
            sessionData.isProfessional = true;
            currentChatState = STATES.STEP_1_WELCOME;
            addConsoleLog(`[ATIVAR GABI] Mensagem genérica. Assumindo atendimento comercial por precaução. Text: "${text}"`, 'triggered');
        }
    }

    // 3. Máquina de Estados do Atendimento Comercial (Gabi)
    executeStateMachine(text);
}

function executeStateMachine(userInput) {
    showTypingIndicator();

    setTimeout(() => {
        removeTypingIndicator();
        
        // Obter preços dinamicamente do painel admin
        const precoCorte = document.querySelector('[data-key="corte"]').innerText;
        const precoLavagem = document.querySelector('[data-key="lavagem"]').innerText;

        switch (currentChatState) {
            case STATES.STEP_1_WELCOME:
                sendGabiMessage("Olá! Seja muito bem-vinda ao universo de autocuidado do Salão Ginnas. ✨ Eu sou a Gabi, sua assistente virtual. Como posso deixar o seu dia mais especial hoje? 💖");
                setQuickChips(["Quero ver os serviços", "Agendar um horário", "Falar com Atendente"]);
                currentChatState = STATES.STEP_2_SERVICE;
                break;

            case STATES.STEP_2_SERVICE:
                if (userInput.toLowerCase().includes('atendente') || userInput.toLowerCase().includes('humano')) {
                    triggerTransbordo();
                    break;
                }
                
                // Analisa o serviço desejado
                if (userInput.toLowerCase().includes('corte')) {
                    sessionData.service = "Corte Customizado";
                    sendGabiMessage(`Perfeito! O valor base para o **Corte Customizado** é a partir de ${precoCorte}. Um investimento delicioso em você! 💇‍♀️ Qual seria o melhor dia da semana (de terça a sábado) ou o período (manhã ou tarde) ideal para encaixar na sua rotina? 🗓️`);
                    setQuickChips(["Sábado", "Período da Manhã", "Período da Tarde"]);
                    currentChatState = STATES.STEP_3_DATETIME;
                } else if (userInput.toLowerCase().includes('lavagem') || userInput.toLowerCase().includes('terapêutica')) {
                    sessionData.service = "Lavagem Terapêutica";
                    sendGabiMessage(`Ótima escolha! A nossa **Lavagem Terapêutica** fica a partir de ${precoLavagem}. Um momento relaxante incrível! ✨ Qual seria o melhor dia da semana (de terça a sábado) ou período ideal para você?`);
                    setQuickChips(["Sábado", "Terça-feira", "Quinta-feira"]);
                    currentChatState = STATES.STEP_3_DATETIME;
                } else {
                    // Trata outras opções ou serviços listados
                    let detectouServico = false;
                    ['escova', 'hidratação', 'nutrição', 'reconstrução'].forEach(s => {
                        if(userInput.toLowerCase().includes(s)) {
                            sessionData.service = s.charAt(0).toUpperCase() + s.slice(1);
                            detectouServico = true;
                        }
                    });

                    if (detectouServico) {
                        sendGabiMessage(`Maravilhoso! Vamos cuidar da sua beleza com a nossa **${sessionData.service}**. ✨ Qual o melhor dia da semana (terça a sábado) ou período para você vir nos visitar?`);
                        setQuickChips(["Sábado", "Quarta-feira", "Período da Tarde"]);
                        currentChatState = STATES.STEP_3_DATETIME;
                    } else {
                        sessionData.errorCount++;
                        if (sessionData.errorCount >= 2) {
                            triggerTransbordoByError();
                        } else {
                            sendGabiMessage("Perfeito! Cuidamos de cabelos (Corte, Escova, Lavagem Terapêutica, Tratamentos), Unhas e Design do Olhar. Qual desses procedimentos você gostaria de realizar hoje? ✨");
                            setQuickChips(["Corte Customizado", "Lavagem Terapêutica", "Unhas em Gel"]);
                        }
                    }
                }
                break;

            case STATES.STEP_3_DATETIME:
                sessionData.dateTime = userInput; // Guarda a preferência de dia/período
                sendGabiMessage(`Deixa eu dar uma olhadinha nos nossos espaços de autocuidado para ${userInput}... 🔎 Consegui opções excelentes! Qual fica melhor para você: **Sábado às 10:00**, **Sábado às 14:00** ou **Sábado às 16:00**? ✨`);
                setQuickChips(["10:00", "14:00", "16:00"]);
                currentChatState = STATES.STEP_4_CHOOSE_SLOT;
                break;

            case STATES.STEP_4_CHOOSE_SLOT:
                sessionData.dateTime += " às " + userInput; // Concatena o horário escolhido
                sendGabiMessage("Excelente escolha! Já separei esse momento na nossa agenda para você. 🥰 Para finalizar a sua reserva de bem-estar com segurança, qual o seu **Nome Completo**? ✨");
                clearQuickChips();
                currentChatState = STATES.STEP_5_COLLECT_DATA;
                break;

            case STATES.STEP_5_COLLECT_DATA:
                sessionData.clientName = userInput;
                sendGabiMessage(`Obrigada, ${userInput}! E por último, qual o seu número de **Telefone com DDD** apenas para confirmarmos em caso de qualquer imprevisto? 📱`);
                currentChatState = STATES.STEP_6_CONFIRM;
                break;

            case STATES.STEP_6_CONFIRM:
                sessionData.phone = userInput;
                
                // Conclusão e Envio simulado ao Webhook
                sendGabiMessage(`Prontinho, ${sessionData.clientName}! Seu momento de autocuidado está oficialmente confirmado! 🎉\n\n💇‍♀️ **Serviço:** ${sessionData.service}\n🗓️ **Data/Hora:** ${sessionData.dateTime}\n\nNossa equipe já está super ansiosa para receber você e transformar o seu dia aqui no Salão Ginnas! Nos vemos em breve! 💖✨`);
                
                // Salva na tabela admin e dispara webhook simulado
                saveAppointmentToStorage(sessionData);
                triggerWebhookSimulation(sessionData);
                
                // Reseta estado comercial pós-fechamento
                resetSession();
                break;
        }
    }, 1000);
}

// Funções Auxiliares de Interface do Chat
function addUserMessage(text) {
    const time = getCurrentTime();
    const row = document.createElement('div');
    row.className = 'msg-row user';
    row.innerHTML = `<div class="bubble">${text}<span class="msg-time">${time}</span></div>`;
    chatBody.appendChild(row);
    scrollChat();
}

function sendGabiMessage(text) {
    const time = getCurrentTime();
    const row = document.createElement('div');
    row.className = 'msg-row gabi';
    // Converte quebras de linha de string literal em tags br
    const formattedText = text.replace(/\n/g, '<br>');
    row.innerHTML = `<div class="bubble">${formattedText}<span class="msg-time">${time}</span></div>`;
    chatBody.appendChild(row);
    scrollChat();
}

function showTypingIndicator() {
    const row = document.createElement('div');
    row.className = 'msg-row gabi';
    row.id = 'typing-indicator';
    row.innerHTML = `<div class="bubble typing-bubble"><span></span><span></span><span></span></div>`;
    chatBody.appendChild(row);
    scrollChat();
}

function removeTypingIndicator() {
    const indicator = document.getElementById('typing-indicator');
    if (indicator) indicator.remove();
}

function scrollChat() {
    chatBody.scrollTop = chatBody.scrollHeight;
}

function setQuickChips(labels) {
    chipsContainer.innerHTML = '';
    labels.forEach(label => {
        const button = document.createElement('button');
        button.className = 'chip';
        button.innerText = label;
        button.addEventListener('click', () => {
            addUserMessage(label);
            processIncomingMessage(label);
        });
        chipsContainer.appendChild(button);
    });
}

function clearQuickChips() {
    chipsContainer.innerHTML = '';
}

// Comportamentos Críticos (Transbordo Humano)
function triggerTransbordo() {
    currentChatState = STATES.HUMAN_TRANSBORDO;
    sendGabiMessage("Sem problemas! Vou transferir você agora mesmo para um de nossos profissionais te dar uma atenção manual e especial. Um segundinho! ✨");
    clearQuickChips();
    addConsoleLog("[TRANSBORDO] Cliente solicitou atendente humano. Automação pausada para esta conversa.", 'system');
}

function triggerTransbordoByError() {
    currentChatState = STATES.HUMAN_TRANSBORDO;
    sendGabiMessage("Vou chamar um dos nossos especialistas do salão para te ajudar com isso num minutinho! Segura só um instante. 💖");
    clearQuickChips();
    addConsoleLog("[TRANSBORDO AUTOMÁTICO] Múltiplos erros de roteiro. Atendimento transferido para humano.", 'system');
}

// Lógica Admin & Persistência LocalStorage
function saveAppointmentToStorage(data) {
    let appointments = JSON.parse(localStorage.getItem('ginnas_appointments')) || [];
    appointments.push({
        name: data.clientName,
        phone: data.phone,
        service: data.service,
        dateTime: data.dateTime
    });
    localStorage.setItem('ginnas_appointments', JSON.stringify(appointments));
    loadAppointments();
}

function loadAppointments() {
    appointmentsTableBody.innerHTML = '';
    let appointments = JSON.parse(localStorage.getItem('ginnas_appointments')) || [];
    
    if (appointments.length === 0) {
        appointmentsTableBody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#7A6F66; font-style:italic;">Nenhum agendamento confirmado hoje.</td></tr>`;
        return;
    }

    appointments.forEach(app => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${app.name}</strong></td>
            <td>${app.phone}</td>
            <td><span class="service-tag">${app.service}</span></td>
            <td>${app.dateTime}</td>
        `;
        appointmentsTableBody.appendChild(tr);
    });
}

function triggerWebhookSimulation(data) {
    addConsoleLog(`[WEBHOOK DISPARADO] HTTP POST para ${WEBHOOK_URL} | payload: ${JSON.stringify(data)}`, 'system');
}

// Logs no Console Fictício do Admin
function addConsoleLog(message, type = 'system') {
    const time = getCurrentTime();
    const line = document.createElement('div');
    line.className = `log-line ${type}`;
    line.innerText = `[${time}] ${message}`;
    consoleLog.appendChild(line);
    consoleLog.scrollTop = consoleLog.scrollHeight;
}

function addSystemLog(msg) {
    addConsoleLog(`[SISTEMA] ${msg}`, 'system');
}

function resetSession() {
    sessionData = { isProfessional: false, clientName: '', phone: '', service: '', dateTime: '', errorCount: 0 };
    currentChatState = STATES.IDLE;
}

function clearAllData() {
    localStorage.removeItem('ginnas_appointments');
    resetSession();
    loadAppointments();
    chatBody.innerHTML = '';
    addConsoleLog("[SISTEMA] Todos os dados locais foram reiniciados.", 'system');
    sendGabiMessage("Simulador resetado com sucesso! Envie novas mensagens para testar.");
}

// Controle de Preços Base Editáveis
function loadPrices() {
    const savedPrices = JSON.parse(localStorage.getItem('ginnas_prices'));
    if (savedPrices) {
        Object.keys(savedPrices).forEach(key => {
            const el = document.querySelector(`[data-key="${key}"]`);
            if (el) el.innerText = savedPrices[key];
        });
    }
}

function setupPriceEditors() {
    document.querySelectorAll('.price-val').forEach(el => {
        el.addEventListener('blur', () => {
            let prices = {};
            document.querySelectorAll('.price-val').forEach(item => {
                prices[item.getAttribute('data-key')] = item.innerText.trim();
            });
            localStorage.setItem('ginnas_prices', JSON.stringify(prices));
            addConsoleLog(`[PREÇO ATUALIZADO] O preço base do ${el.getAttribute('data-key')} foi alterado no sistema.`, 'system');
        });
    });
}

function getCurrentTime() {
    const now = new Date();
    return now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
}
