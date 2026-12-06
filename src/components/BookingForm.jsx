import { useState, useMemo, useCallback, useEffect } from 'react';
import { buildSalonWhatsAppUrl } from '../config/salon';

/* ─── Service catalogue ─── */
const SERVICES = [
  { id: 1, name: 'Escova Modelada', price: 70, duration: '45min' },
  { id: 2, name: 'Corte Feminino', price: 80, duration: '40min' },
  { id: 3, name: 'Mechas / Balayage', price: 250, duration: '3h' },
  { id: 4, name: 'Coloração Completa', price: 180, duration: '2h' },
  { id: 5, name: 'Hidratação Profunda', price: 90, duration: '1h' },
  { id: 6, name: 'Penteado Festivo', price: 150, duration: '1h30' },
  { id: 7, name: 'Manicure Simples', price: 35, duration: '40min' },
  { id: 8, name: 'Pedicure Completa', price: 45, duration: '50min' },
  { id: 9, name: 'Unhas em Gel', price: 120, duration: '1h30' },
  { id: 10, name: 'Nail Art Premium', price: 80, duration: '2h' },
  { id: 11, name: 'Maquiagem Social', price: 120, duration: '1h' },
  { id: 12, name: 'Maquiagem para Noiva', price: 350, duration: '2h' },
  { id: 13, name: 'Design de Sobrancelhas', price: 50, duration: '30min' },
];

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00',
];

const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

/* ─── Calendar helpers (no external lib) ─── */
function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfWeek(year, month) {
  return new Date(year, month, 1).getDay();
}

function isSameDay(d1, d2) {
  if (!d1 || !d2) return false;
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

function isPastDate(date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const compare = new Date(date);
  compare.setHours(0, 0, 0, 0);
  return compare < today;
}

function isBlockedDay(date) {
  const day = date.getDay();
  return day === 1; // Apenas Segunda fechado (Sábado e Domingo atendemos por agendamento)
}

function formatDateBR(date) {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

/* ─── Phone mask ─── */
function formatPhone(value) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/* ═══════════════════════════════════════════════
   Progress Bar
   ═══════════════════════════════════════════════ */
function ProgressBar({ step }) {
  const steps = ['Serviço', 'Data & Hora', 'Seus Dados'];
  return (
    <div className="flex items-center justify-center mb-10 md:mb-14">
      {steps.map((label, i) => {
        const num = i + 1;
        const isCompleted = step > num;
        const isActive = step === num;
        return (
          <div key={num} className="flex items-center">
            {/* Step circle + label */}
            <div className="flex flex-col items-center">
              <div
                className={`
                  w-9 h-9 md:w-11 md:h-11 rounded-full flex items-center justify-center
                  text-sm md:text-base font-semibold transition-all duration-500
                  ${isCompleted
                    ? 'bg-gold text-white shadow-md shadow-gold/30'
                    : isActive
                      ? 'bg-rose-salon text-white shadow-md shadow-rose-salon/30 scale-110'
                      : 'bg-gray-200 text-gray-400'
                  }
                `}
              >
                {isCompleted ? '✓' : num}
              </div>
              <span
                className={`
                  mt-2 text-[11px] md:text-xs font-medium whitespace-nowrap transition-colors duration-300
                  ${isCompleted ? 'text-gold-dark' : isActive ? 'text-rose-salon' : 'text-gray-400'}
                `}
              >
                {label}
              </span>
            </div>
            {/* Connecting line */}
            {i < steps.length - 1 && (
              <div
                className={`
                  w-12 sm:w-20 md:w-28 h-0.5 mx-2 sm:mx-3 rounded-full transition-all duration-500 mb-5
                  ${step > num ? 'bg-gold' : 'bg-gray-200'}
                `}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   Step 1 — Service Selection
   ═══════════════════════════════════════════════ */
function StepService({ selectedService, onSelect }) {
  return (
    <div className="animate-fade-in-up">
      <p className="text-center text-graphite-light mb-6 text-sm md:text-base">
        Escolha o serviço desejado:
      </p>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
        {SERVICES.map((svc) => {
          const isSelected = selectedService?.id === svc.id;
          return (
            <button
              key={svc.id}
              type="button"
              onClick={() => onSelect(svc)}
              className={`
                relative group rounded-2xl p-4 md:p-5 text-left transition-all duration-300
                border-2 cursor-pointer
                hover:shadow-lg hover:-translate-y-0.5
                ${isSelected
                  ? 'border-rose-salon bg-rose-salon/5 shadow-md shadow-rose-salon/10'
                  : 'border-nude-light/60 bg-white hover:border-rose-light/50'
                }
              `}
            >
              {/* Selected indicator */}
              {isSelected && (
                <span className="absolute top-2.5 right-2.5 text-rose-salon text-sm">✓</span>
              )}
              <h4 className="font-display text-sm md:text-base font-semibold text-graphite leading-tight mb-1.5">
                {svc.name}
              </h4>
              <div className="flex items-center justify-between flex-wrap gap-1">
                <span className="text-rose-salon font-bold text-[11px] md:text-sm">
                  A partir de R$ {svc.price}
                </span>
                <span className="text-graphite-light text-[11px] md:text-xs">
                  {svc.duration}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   Mini Calendar
   ═══════════════════════════════════════════════ */
function MiniCalendar({ calendarMonth, calendarYear, selectedDate, onSelectDate, onChangeMonth }) {
  const daysInMonth = getDaysInMonth(calendarYear, calendarMonth);
  const firstDay = getFirstDayOfWeek(calendarYear, calendarMonth);

  // Can't go before current month
  const today = new Date();
  const canGoPrev = calendarYear > today.getFullYear() ||
    (calendarYear === today.getFullYear() && calendarMonth > today.getMonth());

  // Limit to next month
  const maxMonth = (today.getMonth() + 1) % 12;
  const maxYear = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();
  const canGoNext = calendarYear < maxYear ||
    (calendarYear === maxYear && calendarMonth < maxMonth);

  const blanks = Array.from({ length: firstDay }, (_, i) => (
    <div key={`blank-${i}`} className="w-10 h-10" />
  ));

  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const date = new Date(calendarYear, calendarMonth, day);
    const disabled = isPastDate(date) || isBlockedDay(date);
    const selected = isSameDay(date, selectedDate);

    return (
      <button
        key={day}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && onSelectDate(date)}
        className={`
          calendar-day w-10 h-10 rounded-full flex items-center justify-center
          text-sm font-medium transition-all duration-200
          ${disabled
            ? 'calendar-day-disabled text-gray-300 cursor-not-allowed'
            : selected
              ? 'calendar-day-selected'
              : 'text-graphite hover:bg-nude-light cursor-pointer'
          }
        `}
      >
        {day}
      </button>
    );
  });

  return (
    <div className="bg-white rounded-2xl p-4 md:p-6 shadow-sm border border-nude-light/50 max-w-sm mx-auto">
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => canGoPrev && onChangeMonth(-1)}
          disabled={!canGoPrev}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors
            ${canGoPrev ? 'hover:bg-nude-light text-graphite cursor-pointer' : 'text-gray-300 cursor-not-allowed'}`}
        >
          ‹
        </button>
        <h4 className="font-display text-base md:text-lg font-semibold text-graphite">
          {MONTH_NAMES[calendarMonth]} {calendarYear}
        </h4>
        <button
          type="button"
          onClick={() => canGoNext && onChangeMonth(1)}
          disabled={!canGoNext}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors
            ${canGoNext ? 'hover:bg-nude-light text-graphite cursor-pointer' : 'text-gray-300 cursor-not-allowed'}`}
        >
          ›
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="w-10 h-8 flex items-center justify-center text-xs font-semibold text-graphite-light uppercase"
          >
            {label}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-1">
        {blanks}
        {days}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-4 text-[11px] text-graphite-light">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-salon inline-block" /> Selecionado
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-gray-200 inline-block opacity-40" /> Indisponível
        </span>
      </div>
      <p className="text-center text-[11px] text-graphite-light/85 mt-2">
        Sábado e Domingo: atendimento também por agendamento · Segunda: fechado
      </p>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   Step 2 — Date & Time
   ═══════════════════════════════════════════════ */
function StepDateTime({
  calendarMonth, calendarYear, selectedDate, selectedTime,
  onSelectDate, onSelectTime, onChangeMonth,
}) {
  const availableSlots = useMemo(() => {
    if (!selectedDate) return [];
    const now = new Date();
    if (!isSameDay(selectedDate, now)) return TIME_SLOTS;
    const minMinutes = now.getHours() * 60 + now.getMinutes() + 30;
    return TIME_SLOTS.filter((slot) => {
      const [h, m] = slot.split(':').map(Number);
      return h * 60 + m >= minMinutes;
    });
  }, [selectedDate]);

  return (
    <div className="animate-fade-in-up space-y-8">
      <div>
        <p className="text-center text-graphite-light mb-5 text-sm md:text-base">
          Escolha a data desejada:
        </p>
        <MiniCalendar
          calendarMonth={calendarMonth}
          calendarYear={calendarYear}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
          onChangeMonth={onChangeMonth}
        />
      </div>

      {/* Time slots */}
      {selectedDate && (
        <div className="animate-fade-in-up">
          {(selectedDate.getDay() === 0 || selectedDate.getDay() === 6) && (
            <p className="text-center text-xs text-graphite bg-gold/10 border border-gold/30 rounded-xl py-2 px-3 mb-4 max-w-md mx-auto">
              Sábado e Domingo atendemos por agendamento — confirmamos seu horário pelo WhatsApp.
            </p>
          )}
          <p className="text-center text-graphite-light mb-4 text-sm md:text-base">
            Escolha o horário:
          </p>
          {availableSlots.length === 0 ? (
            <p className="text-center text-sm text-rose-dark bg-rose-salon/10 rounded-xl p-3 max-w-md mx-auto">
              Os horários de hoje já encerraram. Escolha outra data acima.
            </p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-7 gap-2 md:gap-3 max-w-lg mx-auto">
              {availableSlots.map((time) => {
                const isSelected = selectedTime === time;
                return (
                  <button
                    key={time}
                    type="button"
                    onClick={() => onSelectTime(time)}
                    className={`
                      py-2.5 px-2 rounded-xl text-sm font-medium transition-all duration-300
                      cursor-pointer border
                      ${isSelected
                        ? 'bg-gold text-white border-gold shadow-md shadow-gold/25 scale-105'
                        : 'bg-white text-graphite border-nude-light/60 hover:border-rose-light hover:bg-nude-light/30'
                      }
                    `}
                  >
                    {time}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   Step 3 — Contact Data
   ═══════════════════════════════════════════════ */
function StepContact({ name, phone, onChangeName, onChangePhone, selectedService, selectedDate, selectedTime }) {
  return (
    <div className="animate-fade-in-up max-w-md mx-auto">
      {/* Booking summary */}
      <div className="bg-white rounded-2xl p-5 md:p-6 border border-nude-light/50 shadow-sm mb-8">
        <h4 className="font-display text-base font-semibold text-graphite mb-3">Resumo do Agendamento</h4>
        <div className="space-y-2 text-sm text-graphite-light">
          <p>
            <span className="font-medium text-graphite">{selectedService?.name}</span>
            <span className="text-rose-salon ml-2">A partir de R$ {selectedService?.price}</span>
          </p>
          <p>
            <span className="font-medium text-graphite">{selectedDate ? formatDateBR(selectedDate) : '—'}</span>
          </p>
          <p>
            <span className="font-medium text-graphite">{selectedTime || '—'}</span>
          </p>
        </div>
      </div>

      <p className="text-center text-graphite-light mb-6 text-sm md:text-base">
        Preencha seus dados para confirmar:
      </p>

      <div className="space-y-5">
        {/* Name field */}
        <div className="relative">
          <input
            type="text"
            id="booking-name"
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder=" "
            className="
              peer w-full px-4 pt-5 pb-2 rounded-xl border-2 border-nude-light/60
              bg-white text-graphite text-sm font-medium
              focus:border-rose-salon focus:outline-none focus:ring-2 focus:ring-rose-salon/20
              transition-all duration-300 placeholder-transparent
            "
          />
          <label
            htmlFor="booking-name"
            className="
              absolute left-4 top-1/2 -translate-y-1/2 text-graphite-light text-sm
              transition-all duration-300 pointer-events-none
              peer-focus:top-3 peer-focus:text-[11px] peer-focus:text-rose-salon
              peer-not-placeholder-shown:top-3 peer-not-placeholder-shown:text-[11px]
            "
          >
            Nome completo *
          </label>
        </div>

        {/* Phone field */}
        <div className="relative">
          <input
            type="tel"
            id="booking-phone"
            value={phone}
            onChange={(e) => onChangePhone(formatPhone(e.target.value))}
            placeholder=" "
            maxLength={16}
            className="
              peer w-full px-4 pt-5 pb-2 rounded-xl border-2 border-nude-light/60
              bg-white text-graphite text-sm font-medium
              focus:border-rose-salon focus:outline-none focus:ring-2 focus:ring-rose-salon/20
              transition-all duration-300 placeholder-transparent
            "
          />
          <label
            htmlFor="booking-phone"
            className="
              absolute left-4 top-1/2 -translate-y-1/2 text-graphite-light text-sm
              transition-all duration-300 pointer-events-none
              peer-focus:top-3 peer-focus:text-[11px] peer-focus:text-rose-salon
              peer-not-placeholder-shown:top-3 peer-not-placeholder-shown:text-[11px]
            "
          >
            WhatsApp / Telefone *
          </label>
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] text-graphite-light/50 pointer-events-none">
            (XX) XXXXX-XXXX
          </span>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   Main BookingForm Component
   ═══════════════════════════════════════════════ */
export default function BookingForm({ preselectedService }) {
  const [step, setStep] = useState(1);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  const [{ month: calendarMonth, year: calendarYear }, setCalendarState] = useState(() => {
    const now = new Date();
    return { month: now.getMonth(), year: now.getFullYear() };
  });

  useEffect(() => {
    if (!preselectedService?.name) return;
    const matched = SERVICES.find((s) => s.name === preselectedService.name);
    if (matched) {
      setSelectedService(matched);
      setStep(1);
    }
  }, [preselectedService]);

  /* Navigation guards */
  const canAdvanceStep1 = selectedService !== null;
  const canAdvanceStep2 = selectedDate !== null && selectedTime !== null;
  const canSubmit = name.trim().length >= 3 && phone.replace(/\D/g, '').length >= 10;

  const handleChangeMonth = useCallback((dir) => {
    setCalendarState(({ month, year }) => {
      let newMonth = month + dir;
      let newYear = year;
      if (newMonth < 0) { newMonth = 11; newYear -= 1; }
      if (newMonth > 11) { newMonth = 0; newYear += 1; }
      return { month: newMonth, year: newYear };
    });
  }, []);

  const handleSelectDate = useCallback((date) => {
    setSelectedDate(date);
    setSelectedTime(null); // reset time when date changes
  }, []);

  const handleNext = useCallback(() => {
    setStep((s) => Math.min(s + 1, 3));
  }, []);

  const handleBack = useCallback(() => {
    setStep((s) => Math.max(s - 1, 1));
  }, []);

  const handleSubmit = useCallback(() => {
    if (!canSubmit) return;

    const dateStr = formatDateBR(selectedDate);
    const text = `Olá, Salão Ginnas! Gostaria de confirmar meu agendamento:

Serviço: ${selectedService.name} (A partir de R$ ${selectedService.price})
Data: ${dateStr}
Horário: ${selectedTime}
Nome: ${name.trim()}
WhatsApp: ${phone}

Obrigada!`;

    const url = buildSalonWhatsAppUrl(text);
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      window.location.href = url;
    }
  }, [canSubmit, selectedService, selectedDate, selectedTime, name, phone]);

  /* ─── Render ─── */
  return (
    <section
      id="agendamento"
      className="py-16 md:py-24 bg-gradient-to-b from-nude-lightest to-white relative overflow-hidden"
    >
      {/* Decorative blobs */}
      <div className="absolute top-0 left-0 w-72 h-72 bg-rose-salon/5 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-gold/5 rounded-full blur-3xl translate-x-1/3 translate-y-1/3 pointer-events-none" />

      <div className="container mx-auto px-4 md:px-6 relative z-10">
        {/* ── Section Header ── */}
        <div className="text-center mb-10 md:mb-14">
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-graphite mb-4">
            Agende seu Horário
          </h2>
          {/* Gold decorative line */}
          <div className="flex items-center justify-center gap-3 mb-4">
            <span className="block w-12 h-px bg-gold/40" />
            <span className="block w-12 h-px bg-gold/40" />
          </div>
          <p className="text-graphite-light text-sm md:text-base max-w-md mx-auto">
            Reserve seu momento de beleza em 3 passos simples
          </p>
        </div>

        {/* ── Progress Bar ── */}
        <ProgressBar step={step} />

        {/* ── Form Card ── */}
        <div className="max-w-3xl mx-auto bg-offwhite/80 backdrop-blur-sm rounded-3xl p-5 md:p-10 shadow-xl shadow-rose-salon/5 border border-nude-light/30">
          {/* Steps */}
          <div className="min-h-[340px]">
            {step === 1 && (
              <StepService
                selectedService={selectedService}
                onSelect={setSelectedService}
              />
            )}

            {step === 2 && (
              <StepDateTime
                calendarMonth={calendarMonth}
                calendarYear={calendarYear}
                selectedDate={selectedDate}
                selectedTime={selectedTime}
                onSelectDate={handleSelectDate}
                onSelectTime={setSelectedTime}
                onChangeMonth={handleChangeMonth}
              />
            )}

            {step === 3 && (
              <StepContact
                name={name}
                phone={phone}
                onChangeName={setName}
                onChangePhone={setPhone}
                selectedService={selectedService}
                selectedDate={selectedDate}
                selectedTime={selectedTime}
              />
            )}
          </div>

          {/* ── Navigation Buttons ── */}
          <div className="flex items-center justify-between mt-8 pt-6 border-t border-nude-light/40">
            {step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                className="
                  flex items-center gap-2 px-5 py-2.5 rounded-xl
                  text-graphite-light text-sm font-medium
                  hover:text-graphite hover:bg-nude-light/50
                  transition-all duration-300 cursor-pointer
                "
              >
                <span className="text-lg leading-none">‹</span> Voltar
              </button>
            ) : (
              <div /> /* spacer */
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={
                  (step === 1 && !canAdvanceStep1) ||
                  (step === 2 && !canAdvanceStep2)
                }
                className={`
                  flex items-center gap-2 px-7 py-3 rounded-xl
                  text-sm font-semibold transition-all duration-300
                  ${(step === 1 && canAdvanceStep1) || (step === 2 && canAdvanceStep2)
                    ? 'bg-rose-salon text-white hover:bg-rose-dark shadow-md shadow-rose-salon/20 hover:shadow-lg cursor-pointer'
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }
                `}
              >
                Próximo <span className="text-lg leading-none">›</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSubmit}
                className={`
                  px-7 py-3 rounded-xl text-sm font-semibold transition-all duration-300
                  ${canSubmit
                    ? 'btn-cta shadow-lg cursor-pointer'
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }
                `}
              >
                Confirmar Agendamento
              </button>
            )}
          </div>
        </div>

        {/* Bottom note */}
        <p className="text-center text-graphite-light/60 text-xs mt-6 max-w-md mx-auto">
          Ao confirmar, você será redirecionada ao WhatsApp para finalizar o agendamento com nossa equipe.
        </p>
      </div>
    </section>
  );
}
