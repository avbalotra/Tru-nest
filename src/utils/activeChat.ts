/**
 * The conversation currently open on screen, so global listeners (the new
 * message alert) can stay quiet for messages the person is already reading.
 */
let activeConversationId: string | null = null;

export function setActiveChat(conversationId: string | null): void {
  activeConversationId = conversationId;
}

export function isChatOnScreen(conversationId: string): boolean {
  return activeConversationId === conversationId && typeof document !== 'undefined' && document.visibilityState === 'visible';
}
