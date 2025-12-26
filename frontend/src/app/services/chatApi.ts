// API service for chat functionality

const API_BASE_URL = '/api';

// Types
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface SendMessageResponse {
  user_message: ChatMessage;
  assistant_message: ChatMessage;
}

export interface ChatHistoryResponse {
  messages: ChatMessage[];
  has_more: boolean;
}

// Chat API functions
export async function sendMessage(
  sessionId: string, 
  message: string
): Promise<SendMessageResponse> {
  const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message })
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Failed to send message' }));
    throw new Error(error.detail || 'Failed to send message');
  }
  
  return response.json();
}

export async function getChatHistory(
  sessionId: string, 
  limit?: number
): Promise<ChatHistoryResponse> {
  const params = limit ? `?limit=${limit}` : '';
  const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/chat${params}`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch chat history');
  }
  
  return response.json();
}

export async function initChat(sessionId: string): Promise<ChatMessage | null> {
  const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/chat/init`, {
    method: 'POST'
  });
  
  if (!response.ok) {
    throw new Error('Failed to initialize chat');
  }
  
  const data = await response.json();
  return data || null;
}

