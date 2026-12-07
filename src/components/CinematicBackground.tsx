import React from 'react';

/**
 * Tru-Nest 10.0 — Minimal Ambient Background
 * Soft warm-ivory canvas with subtle airy lighting and restrained architectural elegance.
 */
// Each layer mirrors one old disc: same centre, same colour, radius ≈ disc radius + ~2σ of its blur.
const AMBIENT_GLOWS = [
  // Top-right soft sage (640px disc, blur 140px, top -128px, right 5%)
  'radial-gradient(circle 620px at calc(95% - 320px) 192px, rgba(220,231,220,0.40) 0%, rgba(220,231,220,0.30) 25%, rgba(220,231,220,0.16) 50%, rgba(220,231,220,0.05) 75%, rgba(220,231,220,0) 100%)',
  // Centre-left warm neutral (580px disc, blur 160px, top 35%, left 2%)
  'radial-gradient(circle 610px at calc(2% + 290px) calc(35% + 290px), rgba(217,203,184,0.20) 0%, rgba(217,203,184,0.15) 25%, rgba(217,203,184,0.08) 50%, rgba(217,203,184,0.025) 75%, rgba(217,203,184,0) 100%)',
  // Bottom soft warm glow (500px disc, blur 120px, bottom -80px, right 25%)
  'radial-gradient(circle 490px at calc(75% - 250px) calc(100% - 170px), rgba(244,245,241,0.80) 0%, rgba(244,245,241,0.60) 25%, rgba(244,245,241,0.32) 50%, rgba(244,245,241,0.10) 75%, rgba(244,245,241,0) 100%)',
].join(', ');

interface CinematicBackgroundProps {
  imageUrl?: string;
  photoOpacity?: number;
  showAmbientGlows?: boolean;
}

export const CinematicBackground: React.FC<CinematicBackgroundProps> = ({
  showAmbientGlows = true,
}) => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none bg-[#F8F7F3]"
    >
      {/* Subtle Airy Light Accents — static radial gradients approximating the
          former blurred discs (no filter / will-change, so nothing re-rasterises). */}
      {showAmbientGlows && (
        <div
          className="absolute inset-0"
          style={{ backgroundImage: AMBIENT_GLOWS }}
        />
      )}

      {/* Ultra-subtle linear architectural grid texture (barely visible) */}
      <div 
        className="absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage: `radial-gradient(#252B28 1px, transparent 1px)`,
          backgroundSize: '32px 32px'
        }}
      />
    </div>
  );
};

export default CinematicBackground;
