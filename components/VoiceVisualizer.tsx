
import React from 'react';

interface Props {
  isActive: boolean;
}

const VoiceVisualizer: React.FC<Props> = ({ isActive }) => {
  return (
    <div className="flex items-center gap-1.5 h-12">
      {[...Array(12)].map((_, i) => (
        <div
          key={i}
          className={`w-1.5 rounded-full transition-all duration-300 ${
            isActive ? 'bg-pink-400' : 'bg-slate-200'
          }`}
          style={{
            height: isActive ? `${Math.random() * 100}%` : '20%',
            opacity: isActive ? 0.4 + (i / 12) * 0.6 : 0.5,
            transition: isActive ? 'height 0.1s ease-out' : 'height 0.5s ease-in'
          }}
        />
      ))}
    </div>
  );
};

export default VoiceVisualizer;
