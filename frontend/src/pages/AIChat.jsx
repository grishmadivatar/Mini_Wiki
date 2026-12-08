import React, { useEffect, useRef, useState } from 'react';
import { MessageSquareText, Loader2 } from 'lucide-react';
import ChatSidebar from '../components/chatbot/ChatSidebar.jsx';
import ChatMessageBubble from '../components/chatbot/ChatMessageBubble.jsx';
import ChatInput from '../components/chatbot/ChatInput.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { ConfirmDialog } from '../components/common/Modal.jsx';
import { useToast } from '../components/common/ToastProvider.jsx';
import chatService from '../services/chatService';
import { getErrorMessage } from '../utils/helpers';
import './AIChat.css';

const SUGGESTED_QUESTIONS = [
  'What is our company policy on remote work?',
  'How do I submit an expense report?',
  'Summarize the onboarding process for new hires.',
  'Where can I find the latest security guidelines?',
];

export function AIChat() {
  const toast = useToast();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [asking, setAsking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  async function loadConversations() {
    setLoadingConversations(true);
    try {
      const res = await chatService.listConversations();
      setConversations(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load conversations.'));
    } finally {
      setLoadingConversations(false);
    }
  }

  async function handleSelect(id) {
    setActiveId(id);
    setLoadingMessages(true);
    try {
      const res = await chatService.getConversation(id);
      setMessages(res.messages || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load this conversation.'));
    } finally {
      setLoadingMessages(false);
    }
  }

  function handleNew() {
    setActiveId(null);
    setMessages([]);
  }

  async function handleDeleteConfirmed() {
    if (!deleteTarget) return;
    try {
      await chatService.deleteConversation(deleteTarget);
      setConversations((prev) => prev.filter((c) => c.id !== deleteTarget));
      if (activeId === deleteTarget) handleNew();
      toast.success('Conversation deleted.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete conversation.'));
    } finally {
      setDeleteTarget(null);
    }
  }

  async function sendQuestion(question) {
    const userMessage = { id: `local-${Date.now()}`, role: 'user', content: question };
    setMessages((prev) => [...prev, userMessage]);
    setAsking(true);
    try {
      const res = await chatService.ask(question, activeId || undefined);
      const assistantMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        sources: res.sources,
        is_fallback: res.is_fallback,
        has_sufficient_context: res.has_sufficient_context,
      };
      setMessages((prev) => [...prev, assistantMessage]);
      if (!activeId) {
        setActiveId(res.conversation_id);
        loadConversations();
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not get a response from the assistant.'));
      setMessages((prev) => prev.filter((m) => m.id !== userMessage.id));
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="ai-chat">
      <ChatSidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelect}
        onNew={handleNew}
        onDelete={setDeleteTarget}
      />
      <div className="ai-chat__main">
        <div className="ai-chat__header">
          <h1>
            <MessageSquareText size={20} /> AI Assistant
          </h1>
          <p className="text-muted">Ask questions about your organization's documents.</p>
        </div>
        <div className="ai-chat__messages" ref={scrollRef}>
          {loadingConversations || loadingMessages ? (
            <div className="spinner-center">
              <Loader2 size={24} className="btn__spin" />
            </div>
          ) : messages.length === 0 ? (
            <div className="ai-chat__empty">
              <EmptyState
                icon={MessageSquareText}
                title="Start a conversation"
                message="Ask anything about your knowledge base. Try one of these:"
              />
              <div className="ai-chat__suggestions">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button key={q} type="button" className="ai-chat__suggestion" onClick={() => sendQuestion(q)}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => <ChatMessageBubble key={msg.id} message={msg} />)
          )}
          {asking ? (
            <div className="row text-muted">
              <Loader2 size={16} className="btn__spin" /> Thinking…
            </div>
          ) : null}
        </div>
        <ChatInput onSend={sendQuestion} disabled={asking} />
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete conversation"
        message="Are you sure you want to delete this conversation? This cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default AIChat;
