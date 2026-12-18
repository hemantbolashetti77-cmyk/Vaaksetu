import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mic, MessageSquare, ChevronDown, CheckCircle, Volume2, Brain, Activity } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useScrollAnimation } from '@/hooks/useScrollAnimation';
import { fadeUpVariants, slideLeftVariants } from '@/utils/constants';

/** Top Hero section with the Vaaksetu tagline, action buttons, and animated mic SVG. */
function HeroSection() {
  return (
    <section className="relative min-h-screen flex items-center bg-[#F1EFE8] overflow-hidden">
      <div className="absolute inset-0 dot-pattern" aria-hidden="true" />

      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className={`absolute rounded-full bg-[#D85A30]/10 animate-float-delay-${i < 5 ? i : 4}`}
          style={{
            width: 12 + (i * 6),
            height: 12 + (i * 6),
            top: `${15 + i * 12}%`,
            right: `${8 + i * 3}%`,
          }}
        />
      ))}

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FFF5EE] border border-[#F5C4B3] text-xs font-medium text-[#D85A30] mb-6">
            AI-Powered Medical Companion
          </span>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#2C2C2A] leading-tight mb-6">
            Speak. Describe.{' '}
            <span className="text-[#D85A30]">Understand.</span>
          </h1>
          <p className="text-lg text-[#5F5E5A] leading-relaxed mb-8 max-w-lg">
            Your AI-powered medical companion — speak your symptoms, get clear insights. Calm, compassionate, and always available.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/voice">
              <Button variant="primary" size="lg">
                <Mic size={18} />
                Start Voice Session
              </Button>
            </Link>
            <Link to="/chat">
              <Button variant="secondary" size="lg">
                <MessageSquare size={18} />
                Type Instead
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="ghost" size="lg">
                Admin Login
              </Button>
            </Link>
          </div>
          <p className="text-xs text-[#888780] mt-4">
            Not a substitute for professional medical advice.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="flex justify-center lg:justify-end"
          aria-hidden="true"
        >
          <svg width="360" height="280" viewBox="0 0 360 280" fill="none" aria-hidden="true">
            <circle cx="180" cy="140" r="100" stroke="#F5C4B3" strokeWidth="2" strokeDasharray="6 4" />
            <circle cx="180" cy="140" r="70" fill="#FFF5EE" />
            <path
              className="stroke-draw"
              d="M180 80 C180 80 180 100 180 140"
              stroke="#D85A30"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="180" cy="155" r="22" fill="#D85A30" />
            <path d="M172 155 L180 155 M176 148 L176 162" stroke="white" strokeWidth="2.5" strokeLinecap="round" />

            {[0,1,2,3,4,5,6].map(i => (
              <motion.rect
                key={i}
                x={105 + i * 22}
                y={200 - (i % 3 === 0 ? 18 : i % 3 === 1 ? 28 : 12)}
                width="10"
                height={i % 3 === 0 ? 18 : i % 3 === 1 ? 28 : 12}
                rx="5"
                fill="#D85A30"
                opacity={0.6 + i * 0.05}
                animate={{ scaleY: [1, 1.5, 0.7, 1] }}
                transition={{ duration: 1.2, delay: i * 0.12, repeat: Infinity, ease: 'easeInOut' }}
                style={{ transformOrigin: 'bottom' }}
              />
            ))}

            <path
              className="stroke-draw"
              d="M80 140 Q100 125 120 140 Q140 155 160 140 Q180 125 200 140 Q220 155 240 140 Q260 125 280 140"
              stroke="#D85A30"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
              style={{ animationDelay: '0.5s' }}
            />
          </svg>
        </motion.div>
      </div>

      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 text-[#D85A30]"
        aria-hidden="true"
      >
        <ChevronDown size={28} />
      </motion.div>
    </section>
  );
}

/** "How It Works" 3-step visual guide section on the home page. */
function HowItWorksSection() {
  const { ref, isInView } = useScrollAnimation();
  const steps = [
    {
      icon: <Mic size={28} />,
      color: '#D85A30',
      bg: '#FFF5EE',
      title: 'Speak or Type',
      desc: 'Describe your symptoms naturally — by voice or text. No medical jargon required.',
    },
    {
      icon: <Brain size={28} />,
      color: '#BA7517',
      bg: '#FAEEDA',
      title: 'AI Analyses',
      desc: 'Our intelligent system processes your input, cross-referencing medical knowledge to understand context.',
    },
    {
      icon: <Volume2 size={28} />,
      color: '#D4537E',
      bg: '#FBEAF0',
      title: 'Hear Your Results',
      desc: 'Receive a clear, compassionate response — read it or listen to audio playback.',
    },
  ];

  return (
    <section className="bg-white py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          ref={ref}
          variants={fadeUpVariants}
          initial="hidden"
          animate={isInView ? 'visible' : 'hidden'}
          className="text-center mb-14"
        >
          <h2 className="text-3xl font-semibold tracking-tight text-[#2C2C2A] mb-3">
            How Vaaksetu works
          </h2>
          <p className="text-[#5F5E5A] max-w-lg mx-auto">
            Three simple steps from symptom to insight.
          </p>
        </motion.div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((step, i) => (
            <motion.div
              key={step.title}
              variants={fadeUpVariants}
              initial="hidden"
              animate={isInView ? 'visible' : 'hidden'}
              custom={i}
            >
              <Card hoverable className="text-center h-full">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                  style={{ backgroundColor: step.bg }}
                >
                  <span style={{ color: step.color }}>{step.icon}</span>
                </div>
                <h3 className="font-semibold text-[#2C2C2A] mb-2">{step.title}</h3>
                <p className="text-sm text-[#5F5E5A] leading-relaxed">{step.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturesSection() {
  const { ref, isInView } = useScrollAnimation();
  const features = [
    'Real-time voice transcription',
    'Natural language symptom analysis',
    'Audio playback of AI responses',
    'Session history and export',
    'Private and secure conversations',
    'Available in text and voice modes',
  ];

  return (
    <section className="bg-[#F1EFE8] py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div>
            <motion.h2
              ref={ref}
              variants={fadeUpVariants}
              initial="hidden"
              animate={isInView ? 'visible' : 'hidden'}
              className="text-3xl font-semibold tracking-tight text-[#2C2C2A] mb-6"
            >
              Designed with your wellbeing in mind
            </motion.h2>
            <ul className="space-y-3">
              {features.map((feat, i) => (
                <motion.li
                  key={feat}
                  variants={slideLeftVariants}
                  initial="hidden"
                  animate={isInView ? 'visible' : 'hidden'}
                  custom={i}
                  className="flex items-center gap-3"
                >
                  <CheckCircle size={18} className="text-[#D85A30] flex-shrink-0" />
                  <span className="text-[#2C2C2A] text-sm">{feat}</span>
                </motion.li>
              ))}
            </ul>
          </div>

          <motion.div
            variants={fadeUpVariants}
            initial="hidden"
            animate={isInView ? 'visible' : 'hidden'}
            custom={1}
          >
            <Card className="p-0 overflow-hidden">
              <div className="bg-[#2C2C2A] px-5 py-3 flex items-center gap-2">
                <div className="flex gap-1.5">
                  {['#993C1D', '#BA7517', '#D85A30'].map(c => (
                    <div key={c} className="w-3 h-3 rounded-full" style={{ backgroundColor: c }} />
                  ))}
                </div>
                <span className="text-xs text-[#888780] ml-2">Vaaksetu — Live Demo</span>
              </div>
              <div className="p-6 space-y-3">
                <div className="flex justify-end">
                  <div className="bg-[#FFF5EE] border-l-4 border-[#D85A30] rounded-2xl rounded-tl-sm px-4 py-3 max-w-[80%]">
                    <p className="text-sm text-[#2C2C2A]">I've had a headache on my left side for two days.</p>
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="bg-white border border-[#D3D1C7] rounded-2xl rounded-bl-sm px-4 py-3 max-w-[80%]">
                    <p className="text-sm text-[#2C2C2A]">Based on your description, this may be a <strong>tension headache</strong>. Common triggers include:</p>
                    <ul className="text-sm text-[#2C2C2A] mt-1 ml-3 list-disc space-y-0.5">
                      <li>Stress or anxiety</li>
                      <li>Dehydration</li>
                      <li>Poor posture</li>
                    </ul>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <Activity size={14} className="text-[#D85A30]" />
                  <div className="flex gap-0.5">
                    {[...Array(20)].map((_, i) => (
                      <div key={i} className="w-1 rounded-sm bg-[#D85A30]" style={{ height: 4 + Math.random() * 14 }} />
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function CTASection() {
  const { ref, isInView } = useScrollAnimation();

  return (
    <section className="relative bg-[#2C2C2A] py-16 overflow-hidden">
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className={`absolute rounded-full bg-[#D85A30]/20 animate-float-delay-${i}`}
          style={{
            width: 20 + i * 15,
            height: 20 + i * 15,
            top: `${20 + i * 15}%`,
            left: `${5 + i * 18}%`,
          }}
        />
      ))}
      <div className="relative max-w-3xl mx-auto px-4 text-center">
        <motion.div
          ref={ref}
          variants={fadeUpVariants}
          initial="hidden"
          animate={isInView ? 'visible' : 'hidden'}
        >
          <h2 className="text-3xl font-semibold text-white mb-4">
            Start understanding your health today
          </h2>
          <p className="text-[#888780] mb-8 text-lg">
            No appointments. No waiting rooms. Just clear, compassionate AI-powered insights.
          </p>
          <Link to="/voice">
            <Button variant="primary" size="lg">
              <Mic size={18} />
              Start now for free
            </Button>
          </Link>
        </motion.div>
      </div>
    </section>
  );
}

export function Home() {
  return (
    <PageWrapper noPadding>
      <HeroSection />
      <HowItWorksSection />
      <FeaturesSection />
      <CTASection />
    </PageWrapper>
  );
}
