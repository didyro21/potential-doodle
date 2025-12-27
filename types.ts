
export interface User {
  username: string;
  inviteCode: string;
}

export interface Message {
  id: string;
  role: 'user' | 'bot';
  content: string;
  imageUrl?: string;
  resultImageUrl?: string;
  timestamp: Date;
  status?: 'pending' | 'completed' | 'error';
}

export interface AppState {
  messages: Message[];
  isGenerating: boolean;
  selectedImage: string | null;
  error: string | null;
}
