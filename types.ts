
export interface Message {
  id: string;
  type: 'user' | 'model';
  text: string;
  timestamp: Date;
}

export enum SessionStatus {
  IDLE = 'IDLE',
  CONNECTING = 'CONNECTING',
  ACTIVE = 'ACTIVE',
  ERROR = 'ERROR'
}

export interface VoiceConfig {
  name: string;
  id: string;
}

export const VOICES: VoiceConfig[] = [
  { name: 'Kore (Female)', id: 'Kore' },
  { name: 'Puck (Male)', id: 'Puck' },
  { name: 'Charon (Deep)', id: 'Charon' },
  { name: 'Fenrir (Cool)', id: 'Fenrir' },
  { name: 'Zephyr (Friendly)', id: 'Zephyr' }
];
