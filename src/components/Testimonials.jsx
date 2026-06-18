import { useState, useEffect, useCallback } from 'react';

const testimonials = [
  {
    name: 'Ana Clara M.',
    initials: 'AC',
    text: 'O Salão Ginnas é simplesmente incrível! A Gina tem um dom para entender exatamente o que queremos. Minhas mechas ficaram perfeitas, naturais e com um brilho maravilhoso. Já sou cliente há 2 anos e não troco por nada!',
    rating: 5,
    service: 'Mechas & Balayage',
    color: 'bg-[#C4868B]',
  },
  {
    name: 'Beatriz Santos',
    initials: 'BS',
    text: 'Fui pela primeira vez para fazer maquiagem do meu casamento e fiquei encantada. Profissionalismo, carinho e resultado impecável. Todas as convidadas perguntaram onde eu tinha feito! Super recomendo.',
    rating: 5,
    service: 'Maquiagem para Noiva',
    color: 'bg-[#D4A98C]',
  },
  {
    name: 'Camila Rodrigues',
    initials: 'CR',
    text: 'Ambiente super aconchegante, atendimento nota 10! Faço unhas e cabelo lá e sempre saio me sentindo renovada. A Gina é muito atenciosa e caprichosa. Melhor salão de Fortaleza, sem dúvidas!',
    rating: 5,
    service: 'Manicure & Corte',
    color: 'bg-[#B8860B]',
  },
];

function StarIcon() {
  return (
    <svg
      className="w-5 h-5 text-[#DAA520]"
      fill="currentColor"
      viewBox="0 0 20 20"
      aria-hidden="true"
    >
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
  );
}

function QuoteIcon() {
  return (
    <svg
      className="w-10 h-10 text-[#C4868B]/20 md:w-12 md:h-12"
      fill="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10H14.017zM0 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151C7.546 6.068 5.983 8.789 5.983 11H10v10H0z" />
    </svg>
  );
}

function ArrowButton({ direction, onClick }) {
  const isLeft = direction === 'left';
  return (
    <button
      onClick={onClick}
      aria-label={isLeft ? 'Depoimento anterior' : 'Próximo depoimento'}
      className="absolute top-1/2 -translate-y-1/2 z-10 w-10 h-10 md:w-12 md:h-12 rounded-full bg-white/80 backdrop-blur-sm shadow-lg flex items-center justify-center text-[#2D2D2D] hover:bg-[#C4868B] hover:text-white transition-all duration-300 cursor-pointer group
        ${isLeft ? 'left-2 md:-left-4 lg:-left-6' : 'right-2 md:-right-4 lg:-right-6'}"
      style={isLeft ? { left: 'clamp(0.5rem, 2vw, -1.5rem)' } : { right: 'clamp(0.5rem, 2vw, -1.5rem)' }}
    >
      <svg
        className="w-5 h-5 md:w-6 md:h-6 transition-transform duration-300 group-hover:scale-110"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        viewBox="0 0 24 24"
      >
        {isLeft ? (
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
        )}
      </svg>
    </button>
  );
}

export default function Testimonials() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [slideDirection, setSlideDirection] = useState('right');

  const goTo = useCallback(
    (index) => {
      if (isAnimating || index === currentIndex) return;
      setSlideDirection(index > currentIndex ? 'right' : 'left');
      setIsAnimating(true);
      setTimeout(() => {
        setCurrentIndex(index);
        setTimeout(() => setIsAnimating(false), 50);
      }, 300);
    },
    [currentIndex, isAnimating]
  );

  const goNext = useCallback(() => {
    const next = (currentIndex + 1) % testimonials.length;
    goTo(next);
  }, [currentIndex, goTo]);

  const goPrev = useCallback(() => {
    const prev = (currentIndex - 1 + testimonials.length) % testimonials.length;
    goTo(prev);
  }, [currentIndex, goTo]);

  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(goNext, 5000);
    return () => clearInterval(interval);
  }, [isPaused, goNext]);

  const current = testimonials[currentIndex];

  return (
    <section
      id="depoimentos"
      className="py-16 md:py-24 lg:py-28"
      style={{
        background: 'linear-gradient(180deg, #FFFAF5 0%, #F5E6D8 50%, #FFFAF5 100%)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-12 md:mb-16">
          <h2
            className="text-3xl md:text-4xl lg:text-5xl font-bold text-[#2D2D2D] mb-4"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            O que Nossas Clientes Dizem
          </h2>
          <div className="flex items-center justify-center gap-3">
            <span className="block w-12 h-[2px] bg-gradient-to-r from-transparent to-[#DAA520]" />
            <svg className="w-5 h-5 text-[#DAA520]" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
            <span className="block w-12 h-[2px] bg-gradient-to-l from-transparent to-[#DAA520]" />
          </div>
          <p
            className="mt-4 text-[#2D2D2D]/60 text-base md:text-lg max-w-xl mx-auto"
            style={{ fontFamily: "'Inter', sans-serif" }}
          >
            A satisfação de quem confia no nosso trabalho
          </p>
        </div>

        {/* Carousel */}
        <div
          className="relative max-w-3xl mx-auto"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          {/* Arrow Buttons */}
          <ArrowButton direction="left" onClick={goPrev} />
          <ArrowButton direction="right" onClick={goNext} />

          {/* Testimonial Card */}
          <div className="overflow-hidden px-2 md:px-8">
            <div
              className={`bg-white rounded-2xl shadow-xl p-6 md:p-10 transition-all duration-300 ease-in-out
                ${isAnimating
                  ? slideDirection === 'right'
                    ? 'opacity-0 translate-x-8'
                    : 'opacity-0 -translate-x-8'
                  : 'opacity-100 translate-x-0'
                }`}
            >
              {/* Quote Icon */}
              <div className="mb-4">
                <QuoteIcon />
              </div>

              {/* Testimonial Text */}
              <p
                className="text-[#2D2D2D]/80 text-base md:text-lg leading-relaxed mb-6 italic"
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                &ldquo;{current.text}&rdquo;
              </p>

              {/* Stars */}
              <div className="flex gap-1 mb-6">
                {Array.from({ length: current.rating }).map((_, i) => (
                  <StarIcon key={i} />
                ))}
              </div>

              {/* Divider */}
              <div className="w-full h-px bg-gradient-to-r from-transparent via-[#D4A98C]/40 to-transparent mb-6" />

              {/* Author */}
              <div className="flex items-center gap-4">
                {/* Avatar */}
                <div
                  className={`w-12 h-12 md:w-14 md:h-14 rounded-full ${current.color} flex items-center justify-center shadow-md`}
                >
                  <span
                    className="text-white font-semibold text-sm md:text-base tracking-wide"
                    style={{ fontFamily: "'Inter', sans-serif" }}
                  >
                    {current.initials}
                  </span>
                </div>

                <div>
                  <h4
                    className="text-[#2D2D2D] font-semibold text-base md:text-lg"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {current.name}
                  </h4>
                  <span
                    className="text-[#C4868B] text-sm font-medium"
                    style={{ fontFamily: "'Inter', sans-serif" }}
                  >
                    {current.service}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Dots */}
          <div className="flex justify-center gap-3 mt-8">
            {testimonials.map((_, index) => (
              <button
                key={index}
                onClick={() => goTo(index)}
                aria-label={`Ir para depoimento ${index + 1}`}
                className={`rounded-full transition-all duration-300 cursor-pointer
                  ${index === currentIndex
                    ? 'w-8 h-3 bg-gradient-to-r from-[#C4868B] to-[#DAA520]'
                    : 'w-3 h-3 bg-[#D4A98C]/40 hover:bg-[#D4A98C]/70'
                  }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
