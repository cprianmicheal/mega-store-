import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, ShieldCheck, Star } from 'lucide-react';
import { useStore } from '../store';

interface VerifiedBrandsSliderProps {
  autoPlayInterval?: number;
}

export const VerifiedBrandsSlider: React.FC<VerifiedBrandsSliderProps> = ({
  autoPlayInterval = 5000,
}) => {
  const stores = useStore((state) => state.stores);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const verifiedStores = stores.filter((s) => s.status === 'active');

  useEffect(() => {
    if (isPaused || verifiedStores.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % verifiedStores.length);
    }, autoPlayInterval);
    return () => clearInterval(timer);
  }, [isPaused, verifiedStores.length, autoPlayInterval]);

  if (verifiedStores.length === 0) return null;
  const activeStore = verifiedStores[currentIndex % verifiedStores.length];

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="bg-[#142B4A] text-white rounded-3xl p-6 sm:p-8 border border-slate-700/60 shadow-lg flex flex-col md:flex-row items-center justify-between gap-6"
    >
      <div className="flex items-start gap-4 max-w-2xl">
        <img
          src={activeStore.logo_url || '/images/hero-marketplace.jpg'}
          alt={activeStore.name}
          className="w-16 h-16 rounded-2xl object-cover border border-white/20 shrink-0"
        />
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" /> Verified Seller Store
            </span>
            {activeStore.rating && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {activeStore.rating.toFixed(1)} ({activeStore.reviews_count || 0})
              </span>
            )}
          </div>
          <h3 className="text-xl font-extrabold">{activeStore.name}</h3>
          <p className="text-xs text-slate-300 line-clamp-2">{activeStore.description}</p>
          {activeStore.location && (
            <div className="flex items-center gap-1 text-[11px] text-slate-300">
              <MapPin className="w-3.5 h-3.5 text-[#F47B20]" />
              <span>{activeStore.location}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {verifiedStores.length > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setCurrentIndex((prev) => (prev - 1 + verifiedStores.length) % verifiedStores.length)
              }
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              aria-label="Previous store"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentIndex((prev) => (prev + 1) % verifiedStores.length)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              aria-label="Next store"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
        <Link
          to={`/store/${activeStore.slug}`}
          className="px-5 py-2.5 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <span>Visit Store</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
};
export default VerifiedBrandsSlider;
