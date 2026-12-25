export type ParticipantRole = 'CUSTOMER' | 'VENDOR'

export interface Conversation {
  id: string
  counterpart: { name: string, role: ParticipantRole }
  product: { id: string, name: string } | null
  lastMessage: { body: string, fromMe: boolean } | null
  lastMessageAt: string
  unreadCount: number
  counterpartLastReadAt: string | null
  counterpartPresence: Presence
}

export interface Presence {
  online: boolean
  lastSeenAt: string | null
}

export interface ChatMessage {
  id: string
  body: string
  fromMe: boolean
  createdAt: string
  /** Client-only: message is still being sent, or failed to send. */
  pending?: boolean
  failed?: boolean
}

export interface MessagePage {
  messages: ChatMessage[]
  counterpartLastReadAt: string | null
}

export const MESSAGE_MAX_LENGTH = 2000
