
import React, { useEffect, useRef } from 'react';
import { Message } from '../types';

interface Props {
  messages: Message[];
}

const ChatLog: React.FC<Props> = ({ messages }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="flex-1 glass-card rounded-3xl p-6 shadow-lg min-h-[300px] flex flex-col">
      <div className="flex items-center justify-between mb-4 px-2">
        <h3 className="font-bold text-slate-700 flex items-center gap-2">
          <span>📜</span> Transcription History
        </h3>
        <span className="text-xs text-slate-400">{messages.length} messages</span>
      </div>

      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar"
        style={{ scrollBehavior: 'smooth' }}
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-300 opacity-60">
            <span className="text-4xl mb-2">💬</span>
            <p className="text-sm">Start talking to see transcriptions</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div 
              key={msg.id} 
              className={`flex flex-col ${msg.type === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div 
                className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm shadow-sm ${
                  msg.type === 'user' 
                    ? 'bg-white border border-slate-100 text-slate-700 rounded-tr-none' 
                    : 'sakura-gradient text-white rounded-tl-none font-medium'
                }`}
              >
                {msg.text}
              </div>
              <span className="text-[10px] text-slate-300 mt-1 px-1">
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default ChatLog;
