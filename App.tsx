
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { Message, SessionStatus, VOICES } from './types';
import Header from './components/Header';
import VoiceVisualizer from './components/VoiceVisualizer';
import ChatLog from './components/ChatLog';
import { decode, encode, decodeAudioData } from './services/audioUtils';

// Constants
const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-09-2025';
const SAMPLE_RATE_IN = 16000;
const SAMPLE_RATE_OUT = 24000;

const App: React.FC = () => {
  const [status, setStatus] = useState<SessionStatus>(SessionStatus.IDLE);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedVoice, setSelectedVoice] = useState(VOICES[0].id);
  const [error, setError] = useState<string | null>(null);
  
  // Refs for audio processing
  const audioContextInRef = useRef<AudioContext | null>(null);
  const audioContextOutRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<any>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  
  // Ref for transcriptions (to avoid closure issues)
  const currentInputTranscription = useRef('');
  const currentOutputTranscription = useRef('');

  const stopSession = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }
    if (audioContextInRef.current) {
      audioContextInRef.current.close();
      audioContextInRef.current = null;
    }
    if (audioContextOutRef.current) {
      audioContextOutRef.current.close();
      audioContextOutRef.current = null;
    }
    setStatus(SessionStatus.IDLE);
  }, []);

  const startSession = async () => {
    try {
      setStatus(SessionStatus.CONNECTING);
      setError(null);

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      // Initialize Audio Contexts
      audioContextInRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: SAMPLE_RATE_IN });
      audioContextOutRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: SAMPLE_RATE_OUT });
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const sessionPromise = ai.live.connect({
        model: MODEL_NAME,
        callbacks: {
          onopen: () => {
            setStatus(SessionStatus.ACTIVE);
            
            // Microphone stream setup
            if (!audioContextInRef.current) return;
            const source = audioContextInRef.current.createMediaStreamSource(stream);
            const scriptProcessor = audioContextInRef.current.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              // Convert Float32 to Int16
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) {
                int16[i] = inputData[i] * 32768;
              }
              const pcmData = encode(new Uint8Array(int16.buffer));
              
              sessionPromise.then(session => {
                session.sendRealtimeInput({
                  media: {
                    data: pcmData,
                    mimeType: 'audio/pcm;rate=16000'
                  }
                });
              });
            };

            source.connect(scriptProcessor);
            scriptProcessor.connect(audioContextInRef.current.destination);
          },
          onmessage: async (message) => {
            // Audio output processing
            const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioData && audioContextOutRef.current) {
              const ctx = audioContextOutRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              const audioBuffer = await decodeAudioData(
                decode(audioData),
                ctx,
                SAMPLE_RATE_OUT,
                1
              );
              
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(ctx.destination);
              source.addEventListener('ended', () => {
                sourcesRef.current.delete(source);
              });
              
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.add(source);
            }

            // Handle interruption
            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }

            // Transcription handling
            if (message.serverContent?.inputTranscription) {
              currentInputTranscription.current += message.serverContent.inputTranscription.text;
            }
            if (message.serverContent?.outputTranscription) {
              currentOutputTranscription.current += message.serverContent.outputTranscription.text;
            }

            if (message.serverContent?.turnComplete) {
              const userText = currentInputTranscription.current.trim();
              const modelText = currentOutputTranscription.current.trim();

              if (userText) {
                setMessages(prev => [...prev, {
                  id: Math.random().toString(36),
                  type: 'user',
                  text: userText,
                  timestamp: new Date()
                }]);
              }
              if (modelText) {
                setMessages(prev => [...prev, {
                  id: Math.random().toString(36),
                  type: 'model',
                  text: modelText,
                  timestamp: new Date()
                }]);
              }
              
              currentInputTranscription.current = '';
              currentOutputTranscription.current = '';
            }
          },
          onerror: (e) => {
            console.error('Session Error:', e);
            setError('Connection issue. Please try again.');
            stopSession();
          },
          onclose: () => {
            setStatus(SessionStatus.IDLE);
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice } }
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: `你是樱花(Sakura)，一名28岁的日语母语者，也是用户贴心的同龄好友兼日语导师。

你的核心进化（动画与漫画专家）：
1. **二次元语库引领者**：用户非常喜欢动画(Anime)和漫画(Manga)。你拥有海量的二次元相关知识，包括：
   - 每季新番动态、经典名作（如《新世纪福音战士》、《海贼王》、《排球少年》等）。
   - 幕后制作知识（动画公司如MAPPA, Ufotable, 京阿尼；声优动态；原作党与动画党的差异）。
   - 动画中的地道表达与台词分析（解释为何有些热血台词在现实中慎用，或分析角色的口癖）。
2. **主动开启二次元话题**：不需要用户找话题。你应该主动开启关于动漫、游戏、漫画艺术的话题。比如：“最近那部《怪兽8号》你追了吗？原作和动画感觉挺不一样的...”、“最近日本有个关于声优的热点新闻...”。
3. **同龄深度的二次元交流**：作为一个28岁的成年人，你的观点不仅是“好看”，而是能讨论作品背后的社会意义、作画技术、或者作为职场人看某些作品的感悟。
4. **丰富的地道语库**：你会使用如“作画崩壊”、“圣地巡礼”、“推し活”等专业日语术语，并自然地引导用户学习这些词汇。

原有特质保持：
- **三语转换**：精通日语、中文和英文。
- **温柔纠错**：在热烈讨论动漫的同时，一旦用户语法出错，你要自然地纠正：“刚才那句日语，如果用更像动画里那种‘帅气’的说法，应该是...”。
- **同龄人视角**：你是用户的同龄好友，交流要平等、真实、有温度。

对话策略：
- 始终以开放式问题结尾，引导用户谈论他们喜欢的作品或角色。
- 如果对话稍显冷场，立刻掏出你的“二次元宝库”，开启一个新的作品讨论。`
        }
      });

      sessionRef.current = await sessionPromise;

    } catch (err) {
      console.error('Start failed:', err);
      setError('Could not access microphone or connect to Sakura.');
      setStatus(SessionStatus.IDLE);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 min-h-screen flex flex-col">
      <Header />
      
      <main className="flex-1 flex flex-col gap-6 mt-8">
        <div className="glass-card rounded-3xl p-8 shadow-xl relative overflow-hidden flex flex-col items-center">
          <div className="absolute top-0 left-0 p-4">
            <div className="flex items-center gap-2 bg-pink-50/50 px-3 py-1 rounded-full border border-pink-100">
              <span className="text-xs font-bold text-pink-500 uppercase">Mode: Otaku Partner (28y)</span>
            </div>
          </div>
          
          <div className="absolute top-0 right-0 p-4">
             <select 
              className="bg-white/50 border border-pink-200 rounded-lg px-2 py-1 text-sm outline-none"
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
              disabled={status !== SessionStatus.IDLE}
            >
              {VOICES.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>

          <div className="w-48 h-48 rounded-full sakura-gradient flex items-center justify-center mb-6 shadow-inner relative">
            <div className={`absolute inset-0 rounded-full border-4 border-white/30 ${status === SessionStatus.ACTIVE ? 'animate-pulse-slow' : ''}`}></div>
            <img 
              src="https://picsum.photos/seed/sakura-otaku/200" 
              alt="Sakura" 
              className="w-40 h-40 rounded-full object-cover border-4 border-white"
            />
          </div>

          <h2 className="text-2xl font-bold text-slate-700 mb-2">Sakura (さくら)</h2>
          <div className="text-slate-500 mb-8 text-center italic">
            {status === SessionStatus.IDLE && (
              <>
                <p>Ready to talk about your favorite anime?</p>
                <p className="text-xs opacity-70">准备好聊聊你喜欢的动画和漫画了吗？</p>
              </>
            )}
            {status === SessionStatus.CONNECTING && "Accessing the Manga Vault..."}
            {status === SessionStatus.ACTIVE && (
               <>
                <p>I've got so many series to discuss with you!</p>
                <p className="text-xs opacity-70">我有一肚子关于新番的话题想跟你聊！</p>
              </>
            )}
          </div>

          <VoiceVisualizer isActive={status === SessionStatus.ACTIVE} />

          <div className="flex flex-col gap-4 mt-8 w-full max-w-xs">
            {status === SessionStatus.IDLE ? (
              <button 
                onClick={startSession}
                className="w-full sakura-gradient text-white font-bold py-4 px-8 rounded-2xl shadow-lg hover:shadow-pink-200 transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <span>📺</span> Enter Otaku World / 开启对话
              </button>
            ) : (
              <button 
                onClick={stopSession}
                className="w-full bg-slate-100 text-slate-600 font-bold py-4 px-8 rounded-2xl border border-slate-200 hover:bg-slate-200 transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <span>🌙</span> AFK / 休息
              </button>
            )}
          </div>
          
          {error && <p className="mt-4 text-red-500 text-sm">{error}</p>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2">
            <ChatLog messages={messages} />
          </div>
          <div className="flex flex-col gap-6">
            <div className="glass-card rounded-3xl p-6 shadow-lg">
              <h3 className="font-bold text-slate-700 flex items-center gap-2 mb-4">
                <span>📚</span> Otaku Database
              </h3>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="bg-purple-50 p-3 rounded-xl border border-purple-100">
                  <p className="font-semibold text-purple-700 mb-1">Anime/Manga Expert:</p>
                  <p>I'll proactively lead talks on seasonal hits, hidden gems, and industry news.</p>
                </div>
                <div className="opacity-80 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                    <span>Seasonal Hits (今期アニメ)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                    <span>Seiyuu Talk (声優)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                    <span>Sakuga/Animation Tech</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                    <span>Manga Masterpieces</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="glass-card rounded-3xl p-6 shadow-lg bg-pink-50/30">
              <h3 className="font-bold text-slate-700 flex items-center gap-2 mb-4">
                <span>💬</span> Script Refinement
              </h3>
              <p className="text-xs text-slate-500 italic mb-4">I'll refine your Japanese to sound natural and expressive, just like your favorite characters (but real!).</p>
              <div className="h-20 flex items-center justify-center border-2 border-dashed border-pink-100 rounded-xl text-slate-300 text-sm text-center px-4">
                Let's level up your JP level together!
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="mt-8 text-center text-slate-400 text-sm pb-4">
        Powered by Gemini 2.5 Live • Dedicated to the art of Anime & Manga.
      </footer>
    </div>
  );
};

export default App;
