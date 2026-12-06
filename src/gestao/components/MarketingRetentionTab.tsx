import { useMemo } from 'react';
import { Cake, Copy, Megaphone, MessageCircle, Sparkles, Star } from 'lucide-react';
import { formatBRL, formatDateBR, getLocalDateISO } from '../../caixa/domain/pricing';
import {
  CLIENT_ORIGIN_LABELS,
  type Client,
  type ClientOrigin,
  type SalonProfile,
  type Transaction,
} from '../../caixa/domain/types';
import type { ToastKind } from '../../caixa/components/Toast';

interface MarketingRetentionTabProps {
  clients: Client[];
  transactions: Transaction[];
  salon: SalonProfile;
  onNotify: (kind: ToastKind, text: string) => void;
}

function daysBetween(isoA: string, isoB: string): number {
  const [ya, ma, da] = isoA.split('-').map(Number);
  const [yb, mb, db] = isoB.split('-').map(Number);
  const a = new Date(ya, ma - 1, da).getTime();
  const b = new Date(yb, mb - 1, db).getTime();
  return Math.max(0, Math.floor((b - a) / (1000 * 60 * 60 * 24)));
}

function buildWaLink(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  const full = digits.startsWith('55') ? digits : `55${digits}`;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

export function MarketingRetentionTab({
  clients,
  transactions,
  salon,
  onNotify,
}: MarketingRetentionTabProps) {
  const todayISO = getLocalDateISO();
  const reviewUrl = salon.googleReviewUrl || 'https://maps.app.goo.gl/9zxZQWDFw5529egu8';

  const clientsMap = useMemo(() => {
    const map = new Map<string, Client>();
    for (const c of clients) {
      map.set(c.name.trim().toLowerCase(), c);
    }
    return map;
  }, [clients]);

  // Atendimentos recentes (últimos 7 dias) com nome de cliente para pedir avaliação no Google
  const recentVisits = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{
      id: string;
      clientName: string;
      service: string;
      date: string;
      whatsapp?: string;
    }> = [];

    for (const tx of transactions) {
      if (tx.type !== 'entrada_servico') continue;
      const cleanName = tx.clientName?.trim();
      if (!cleanName || cleanName.length < 2) continue;
      if (daysBetween(tx.date, todayISO) > 7) continue;

      const key = cleanName.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      list.push({
        id: tx.id,
        clientName: cleanName,
        service: tx.description,
        date: tx.date,
        whatsapp: clientsMap.get(key)?.whatsapp,
      });
    }
    return list.slice(0, 12);
  }, [transactions, todayISO, clientsMap]);

  // Radar de retenção (+30 dias / Mega Hair +45 dias / Aniversariantes)
  const retentionLists = useMemo(() => {
    const megaHairReturn: Array<{ client: Client; days: number }> = [];
    const inactiveReturn: Array<{ client: Client; days: number }> = [];
    const birthdays: Client[] = [];
    const currentMonth = new Date().getMonth() + 1;

    for (const c of clients) {
      if (c.birthDate) {
        const mBR = c.birthDate.match(/^(\d{1,2})\/(\d{1,2})/);
        const mISO = c.birthDate.match(/^\d{4}-(\d{2})-\d{2}/);
        const monthNum = mBR ? Number(mBR[2]) : mISO ? Number(mISO[1]) : 0;
        if (monthNum === currentMonth) birthdays.push(c);
      }

      if (!c.lastVisitDate || !/^\d{4}-\d{2}-\d{2}$/.test(c.lastVisitDate)) continue;
      const days = daysBetween(c.lastVisitDate, todayISO);

      if (c.megaHairNotes?.trim() && days >= 45) {
        megaHairReturn.push({ client: c, days });
      } else if (days >= 30) {
        inactiveReturn.push({ client: c, days });
      }
    }

    return {
      megaHairReturn: megaHairReturn.sort((a, b) => b.days - a.days),
      inactiveReturn: inactiveReturn.sort((a, b) => b.days - a.days),
      birthdays,
    };
  }, [clients, todayISO]);

  // Desempenho por canal de origem
  const originStats = useMemo(() => {
    const counts: Record<ClientOrigin, { count: number; revenue: number }> = {
      instagram: { count: 0, revenue: 0 },
      google: { count: 0, revenue: 0 },
      indicacao: { count: 0, revenue: 0 },
      whatsapp: { count: 0, revenue: 0 },
      passante: { count: 0, revenue: 0 },
      outro: { count: 0, revenue: 0 },
    };

    const spentByName = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== 'entrada_servico' && tx.type !== 'entrada_produto') continue;
      const key = tx.clientName?.trim().toLowerCase();
      if (!key) continue;
      spentByName.set(key, (spentByName.get(key) ?? 0) + tx.amount);
    }

    for (const c of clients) {
      const origin: ClientOrigin = c.origin ?? 'outro';
      counts[origin].count += 1;
      counts[origin].revenue += spentByName.get(c.name.trim().toLowerCase()) ?? 0;
    }

    return (Object.entries(CLIENT_ORIGIN_LABELS) as Array<[ClientOrigin, string]>).map(
      ([key, label]) => ({
        origin: key,
        label,
        count: counts[key].count,
        revenue: counts[key].revenue,
      })
    );
  }, [clients, transactions]);

  const copyReviewPrompt = async (clientName: string) => {
    const msg = `Oi, ${clientName}! 💖 Aqui é do ${salon.name}. Amamos te atender! Se puder deixar 5 estrelas pra gente no Google Maps, ajuda muito nosso trabalho:\n${reviewUrl}`;
    try {
      await navigator.clipboard.writeText(msg);
      onNotify('success', `Mensagem de avaliação para ${clientName} copiada!`);
    } catch {
      onNotify('error', 'Não foi possível copiar automaticamente.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Bloco 1: Pós-atendimento e Google Maps */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <div>
          <h2 className="text-sm font-extrabold text-[#1C191D] flex items-center gap-2">
            <Star className="w-4 h-4 text-[#D8B27A]" />
            Avaliação no Google Maps (Pós-Atendimento · últimos 7 dias)
          </h2>
          <p className="text-xs text-[#1C191D]/65">
            Clientes satisfeitas que avaliam no Google fazem o {salon.name} subir nas buscas de Fortaleza.
          </p>
        </div>

        {recentVisits.length === 0 ? (
          <p className="text-xs text-[#1C191D]/60 py-2">
            Registre atendimentos com o nome da cliente no /caixa para liberar o envio aqui.
          </p>
        ) : (
          <div className="space-y-2">
            {recentVisits.map((visit) => {
              const msg = `Oi, ${visit.clientName}! 💖 Aqui é do ${salon.name}. Gostou do seu atendimento (${visit.service})? Se puder deixar uma avaliação pra gente no Google Maps, ajuda muito:\n${reviewUrl}`;
              return (
                <div
                  key={visit.id}
                  className="p-3 rounded-xl bg-[#FAF6F4] border border-[#1C191D]/10 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <strong className="text-sm text-[#1C191D] block">{visit.clientName}</strong>
                    <span className="text-xs text-[#1C191D]/70">
                      {visit.service} · {formatDateBR(visit.date)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyReviewPrompt(visit.clientName)}
                      className="min-h-[36px] px-3 rounded-lg bg-white border border-[#1C191D]/15 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copiar pedido
                    </button>
                    {visit.whatsapp && (
                      <a
                        href={buildWaLink(visit.whatsapp, msg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Enviar
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bloco 2: Radar de Retenção */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <h2 className="text-sm font-extrabold text-[#1C191D] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#D48394]" />
          Radar de Retenção &amp; Aniversariantes
        </h2>

        {retentionLists.megaHairReturn.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-[#D48394] block">
              Manutenção Mega Hair (+45 dias):
            </span>
            {retentionLists.megaHairReturn.map(({ client, days }) => (
              <div
                key={client.id}
                className="p-2.5 rounded-xl bg-[#FAF6F4] flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <strong className="text-[#1C191D]">{client.name}</strong> · {days} dias sem manutenção
                </div>
                {client.whatsapp && (
                  <a
                    href={buildWaLink(
                      client.whatsapp,
                      `Oi, ${client.name}! 💖 Já faz ${days} dias da sua última manutenção de Mega Hair no ${salon.name}. Vamos garantir seu horário esta semana?`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                  >
                    Chamar
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {retentionLists.inactiveReturn.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-amber-800 block">
              Clientes sem voltar há +30 dias:
            </span>
            {retentionLists.inactiveReturn.slice(0, 8).map(({ client, days }) => (
              <div
                key={client.id}
                className="p-2.5 rounded-xl bg-[#FAF6F4] flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <strong className="text-[#1C191D]">{client.name}</strong> · {days} dias sem visita
                </div>
                {client.whatsapp && (
                  <a
                    href={buildWaLink(
                      client.whatsapp,
                      `Oi, ${client.name}! 💖 Estamos com saudades aqui no ${salon.name}! Quer agendar um horário para cuidar dos seus cabelos essa semana?`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                  >
                    Chamar
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {retentionLists.birthdays.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-[#1C191D] flex items-center gap-1">
              <Cake className="w-3.5 h-3.5 text-[#D48394]" /> Aniversariantes do mês:
            </span>
            {retentionLists.birthdays.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-xl bg-[#FAF6F4] flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <strong className="text-[#1C191D]">{c.name}</strong> · {c.birthDate}
                </div>
                {c.whatsapp && (
                  <a
                    href={buildWaLink(
                      c.whatsapp,
                      `Parabéns, ${c.name}! 🎉🎂 O ${salon.name} deseja um novo ciclo lindo! Preparamos um mimo especial para você comemorar com a gente este mês.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-[#D48394] text-white font-bold"
                  >
                    Dar parabéns
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {retentionLists.megaHairReturn.length === 0 &&
          retentionLists.inactiveReturn.length === 0 &&
          retentionLists.birthdays.length === 0 && (
            <p className="text-xs text-[#1C191D]/60">
              Nenhuma cliente em alerta de retorno ou aniversário neste momento.
            </p>
          )}
      </section>

      {/* Bloco 3: Origem das Clientes */}
      <section className="bg-white rounded-2xl p-4 border border-[#1C191D]/10 space-y-3">
        <h2 className="text-sm font-extrabold text-[#1C191D] flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-[#D48394]" />
          Canais de Origem (De onde vêm as clientes)
        </h2>
        <div className="space-y-2">
          {originStats.map((row) => (
            <div
              key={row.origin}
              className="p-2.5 rounded-xl bg-[#FAF6F4] flex items-center justify-between text-xs"
            >
              <span className="font-bold text-[#1C191D]">
                {row.label} ({row.count})
              </span>
              <strong className="text-[#1C191D]">{formatBRL(row.revenue)}</strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
