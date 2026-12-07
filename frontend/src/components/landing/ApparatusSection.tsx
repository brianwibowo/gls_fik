'use client';

import React, { useState, useRef } from 'react';
import Image from 'next/image';
import {
  ChevronLeft,
  ChevronRight,
  Layers,
} from 'lucide-react';

export interface ApparatusInfo {
  id: string;
  code: string;
  name: string;
  categoryTag: string;
  dimensions: string;
  image: string;
  imageAlt: string;
  drillSummary: string;
  keyDrills: string[];
  safetyTip: string;
  isPrimary?: boolean;
}

export const APPARATUS_DATA: ApparatusInfo[] = [
  {
    id: 'cat-fx',
    code: 'FX',
    name: 'Floor Exercise (FX)',
    categoryTag: "Men's Artistic Gymnastics (MAG)",
    dimensions: 'Spring Floor 12 × 12 m',
    image: '/images/mag-floor.webp',
    imageAlt: 'Frederick Richard performing a floor exercise at the U.S. National Gymnastics Championships',
    drillSummary: 'Dynamic tumbling passes, acrobatic elements, balance, and controlled landings performed on the floor exercise mat.',
    keyDrills: [
      'Single Leg Balance, Forward Roll & Handstand (Level 1)',
      'Cartwheel, Bridge, Backward to Handstand & Round-off (Level 2)',
      'Press Handstand, Tiger Jump & Back Handspring (Level 3)',
    ],
    safetyTip: 'Use supplementary soft landing mats when introducing new rotational saltos.',
    isPrimary: true,
  },
  {
    id: 'cat-ph',
    code: 'PH',
    name: 'Pommel Horse (PH)',
    categoryTag: "Men's Artistic Gymnastics (MAG)",
    dimensions: 'Height 1.15 m | 2 Pommels',
    image: '/images/mag-pommel.webp',
    imageAlt: 'Male gymnast balancing above the pommel horse during a FIG competition',
    drillSummary: 'Circular swings, scissor movements, flairs, and continuous body rotations performed with precision and rhythm on the pommel horse.',
    keyDrills: [
      'Double leg circle – 5 progressive reps (Level 1)',
      'Double leg circle – 5 continuous reps (Level 2)',
      'Double leg circle – 10 continuous reps (Level 3)',
    ],
    safetyTip: 'Perform systematic wrist conditioning and warm-ups before training circles.',
    isPrimary: true,
  },
  {
    id: 'cat-sr',
    code: 'SR',
    name: 'Still Rings (SR)',
    categoryTag: "Men's Artistic Gymnastics (MAG)",
    dimensions: 'Height 2.8 m from floor',
    image: '/images/mag-rings.webp',
    imageAlt: 'Erich Upton holding an L-sit on still rings',
    drillSummary: 'Strength holds, swings, handstands, and controlled transitions demonstrating upper-body strength, stability, and precision on the rings.',
    keyDrills: [
      'Hang Position, Tuck Hang & Swing Forward-Backward (Level 1)',
      'Inverted Hang, Inlocate & Straight Jump Dismount (Level 2)',
      'Support Hold (Assisted by coach), Inlocate & Swing (Level 3)',
    ],
    safetyTip: 'Warm up rotator cuff and shoulder girdle muscles thoroughly before static holds.',
    isPrimary: true,
  },
  {
    id: 'cat-vt',
    code: 'VT',
    name: 'Vault (VT)',
    categoryTag: "Men's Artistic Gymnastics (MAG)",
    dimensions: 'Table Height 1.35 m (MAG)',
    image: '/images/mag-vault.webp',
    imageAlt: 'Jared Fry vaulting over the vault table at the Rocky Mountain Open',
    drillSummary: 'Powerful approach runs, explosive take-offs, aerial rotations, and controlled landings performed over the vault table.',
    keyDrills: [
      'Controlled Run, Hurdle, Take-off & Handstand to Flat Back (Level 1)',
      'Board Contact, Hand Contact & Handstand Flat-back (Level 2)',
      'Block, Flight phase & Handspring Vault (Level 3)',
    ],
    safetyTip: 'Calibrate springboard distance and spring count according to athlete weight and power.',
    isPrimary: false,
  },
  {
    id: 'cat-pb',
    code: 'PB',
    name: 'Parallel Bars (PB)',
    categoryTag: "Men's Artistic Gymnastics (MAG)",
    dimensions: 'Height 2.0 m | Length 3.5 m',
    image: '/images/mag-parallel.webp',
    imageAlt: 'Male gymnast performing on parallel bars at the Islamic Solidarity Games',
    drillSummary: 'Swing elements, support skills, handstands, and flight movements performed with strength, balance, and coordination on parallel bars.',
    keyDrills: [
      'Mount from box, Tuck Support & L-Sit 2 sec (Level 1)',
      'Upper arm support to straddle & Swing to handstand (Level 2)',
      'Mount without box, Kip & Swing to handstand (Level 3)',
    ],
    safetyTip: 'Verify that bar width is precisely adjusted to the athlete’s shoulder width.',
    isPrimary: false,
  },
  {
    id: 'cat-hb',
    code: 'HB',
    name: 'Horizontal Bar (HB)',
    categoryTag: "Men's Artistic Gymnastics (MAG)",
    dimensions: 'Height 2.8 m | Steel bar',
    image: '/images/mag-highbar.webp',
    imageAlt: 'Tai Gopaul performing a handstand on the horizontal bar',
    drillSummary: 'Dynamic swings, release and catch elements, turns, and dismounts performed with fluidity, control, and precision on the horizontal bar.',
    keyDrills: [
      'Safe Mount, Tuck Hang & L-Hang 2 sec (Level 1)',
      'Pull over (Assisted by coach) & Glide to basic swing (Level 2)',
      'Kip, Glide to basic swing & Swing Forward turn 180 (Level 3)',
    ],
    safetyTip: 'Always inspect gymnastic handgrips and apply chalk before mounting the bar.',
    isPrimary: false,
  },
];

interface ApparatusSectionProps {
  activeId: string;
  onSelectApparatus: (id: string) => void;
}

export function ApparatusSection({ activeId, onSelectApparatus }: ApparatusSectionProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showAllApparatus, setShowAllApparatus] = useState(false);

  const displayedApparatus = showAllApparatus
    ? APPARATUS_DATA
    : APPARATUS_DATA.filter((item) => item.isPrimary);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = 300;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
  };

  return (
    <section id="nomor-alat" className="py-16 border-b border-slate-200 bg-white scroll-mt-16 text-[#1F2A2E] relative overflow-hidden">
      {/* Scroll anchor compatibility */}
      <div id="kategori-senam" className="sr-only" />
      {/* Subtle ambient lighting blend */}
      <div className="absolute top-0 right-1/4 w-[500px] h-[350px] bg-[radial-gradient(circle,rgba(193,255,114,0.12)_0%,transparent_70%)] pointer-events-none blur-3xl -z-0" />
      <div className="absolute bottom-0 left-10 w-[400px] h-[300px] bg-[radial-gradient(circle,rgba(193,255,114,0.06)_0%,transparent_70%)] pointer-events-none blur-3xl -z-0" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header with Reference Motif */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 sm:mb-8 gap-4">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-[#C1FF72] flex items-center justify-center text-[#1F2A2E] font-black text-xs shadow-sm">
                03
              </div>
              <div className="w-8 h-[1px] bg-slate-300" />
              <div className="px-3.5 py-1 rounded-full bg-[#1F2A2E] text-white text-xs font-bold shadow-sm">
                Gymnastics Events
              </div>
            </div>

            <h2 className="text-2xl sm:text-4xl font-black text-[#1F2A2E] tracking-tight">
              Featured Apparatus
            </h2>
            <p className="text-xs sm:text-sm text-[#52636A] mt-1.5 max-w-xl">
              Explore all six Men&apos;s Artistic Gymnastics (MAG) apparatus, featuring structured instructional videos and progressive skill levels for each event: Floor Exercise, Pommel Horse, Still Rings, Vault, Parallel Bars, and Horizontal Bar.
            </p>
          </div>

          {/* Toggle & Scroll Buttons: Mobile wrap cleanly with 40px+ touch targets */}
          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setShowAllApparatus(!showAllApparatus)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-[#1F2A2E] transition-all cursor-pointer shadow-sm active:scale-95"
            >
              <Layers className="w-4 h-4 text-emerald-700" />
              <span>{showAllApparatus ? 'Show 3 Core Events' : 'Show All 6 Events (+3)'}</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scroll('left')}
                aria-label="Scroll left"
                className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[#1F2A2E] flex items-center justify-center transition-colors cursor-pointer shadow-sm active:scale-95"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scroll('right')}
                aria-label="Scroll right"
                className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[#1F2A2E] flex items-center justify-center transition-colors cursor-pointer shadow-sm active:scale-95"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal scrollable apparatus cards - Edge-to-edge swipe on phones */}
        <div
          ref={scrollRef}
          className="-mx-4 px-4 sm:mx-0 sm:px-0 flex gap-3.5 sm:gap-5 overflow-x-auto pb-4 pt-1 snap-x snap-mandatory scroll-smooth no-scrollbar"
        >
          {displayedApparatus.map((item) => {
            const isSelected = item.id === activeId;
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => onSelectApparatus(item.id)}
                className={`w-[260px] xs:w-[285px] sm:w-[310px] shrink-0 snap-start text-left rounded-2xl border p-4 transition-all cursor-pointer flex flex-col justify-between active:scale-[0.99] ${isSelected
                    ? 'bg-white border-2 border-[#1F2A2E] ring-4 ring-[#C1FF72]/50 shadow-md'
                    : 'bg-white border-slate-200 hover:border-slate-400 shadow-sm'
                  }`}
              >
                <div>
                  <div className="relative aspect-[3/2] w-full rounded-xl overflow-hidden bg-slate-100 mb-3.5 shadow-inner">
                    <Image
                      src={item.image}
                      alt={item.imageAlt}
                      fill
                      className="object-contain object-center"
                      sizes="310px"
                    />
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#C1FF72] font-black text-xs text-[#1F2A2E] shadow-sm border border-[#a8ed4b]">
                        {item.code}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-base font-black leading-snug text-[#1F2A2E]">
                    {item.name}
                  </h3>
                  <p className="text-[11px] font-bold text-[#52636A] mt-0.5">
                    {item.categoryTag}
                  </p>
                </div>

                <p className="text-xs text-[#52636A] mt-3 leading-relaxed">
                  {item.drillSummary}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
