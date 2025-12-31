
import React from 'react';

const Header: React.FC = () => {
  return (
    <header className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl sakura-gradient flex items-center justify-center text-white text-2xl font-bold shadow-md">
          🧠
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-800 leading-tight">Sakura Dialogue</h1>
          <p className="text-xs text-slate-400 uppercase tracking-widest font-semibold">Proactive Language Companion</p>
        </div>
      </div>
      
      <div className="hidden md:flex gap-4">
        <div className="bg-white px-4 py-2 rounded-full border border-pink-100 text-xs text-slate-500 flex items-center gap-2 shadow-sm">
          <span className="w-2 h-2 rounded-full bg-pink-400 animate-pulse"></span>
          Proactive Conversation / 主动交流模式
        </div>
      </div>
    </header>
  );
};

export default Header;
