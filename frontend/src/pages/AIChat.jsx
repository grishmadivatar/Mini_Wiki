import React, { useEffect, useRef, useState } from 'react';
import { MessageSquareText, Loader2, RotateCcw } from 'lucide-react';
import ChatSidebar from '../components/chatbot/ChatSidebar.jsx';
import ChatMessageBubble from '../components/chatbot/ChatMessageBubble.jsx';
import ChatInput from '../components/chatbot/ChatInput.jsx';
import Button from '../components/common/Button.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import { ConfirmDialog } from '../components/common/Modal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTranslation } from '../hooks/useTranslation.js';
import { useToast } from '../components/common/ToastProvider.jsx';
import chatService from '../services/chatService';
import { getErrorMessage } from '../utils/helpers';
import './AIChat.css';

const SUGGESTED_QUESTIONS = [
  { key: 'chat.suggested1', query: 'What is the leave and remote work policy?' },
  { key: 'chat.suggested2', query: 'How are disaster recovery drills conducted?' },
  { key: 'chat.suggested3', query: 'What are the onboarding milestones for new hires?' },
  { key: 'chat.suggested4', query: 'What is the rollback procedure for deployments?' },
];

export function AIChat() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const toast = useToast();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(Boolean(user));
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [asking, setAsking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (user) {
      loadConversations();
    } else {
      setConversations([]);
      setActiveId(null);
      setLoadingConversations(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  async function loadConversations() {
    setLoadingConversations(true);
    try {
      const res = await chatService.listConversations();
      setConversations(res);
    } catch (err) {
      toast.error(getErrorMessage(err, t('chat.loadConversationsError')));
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
      toast.error(getErrorMessage(err, t('chat.loadConversationError')));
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
      toast.success(t('chat.deletedToast'));
    } catch (err) {
      toast.error(getErrorMessage(err, t('chat.deleteError')));
    } finally {
      setDeleteTarget(null);
    }
  }

  async function sendQuestion(question) {
    const trimmed = (question || '').trim();
    if (!trimmed) {
      toast.error(t('chat.enterQuestion'));
      return;
    }
    const userMessage = { id: `local-${Date.now()}`, role: 'user', content: trimmed };
    setMessages((prev) => [...prev, userMessage]);
    setAsking(true);
    try {
      const res = await chatService.ask(trimmed, user && activeId ? activeId : undefined);
      const assistantMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        sources: res.sources,
        is_fallback: res.is_fallback,
        has_sufficient_context: res.has_sufficient_context,
      };
      setMessages((prev) => [...prev, assistantMessage]);
      if (user && !activeId && res.conversation_id && res.conversation_id !== 'public') {
        setActiveId(res.conversation_id);
        loadConversations();
      }
    } catch (err) {
      toast.error(getErrorMessage(err, t('chat.errorResponse')));
      setMessages((prev) => prev.filter((m) => m.id !== userMessage.id));
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="ai-chat">
      {user ? (
        <ChatSidebar
          conversations={conversations}
          activeId={activeId}
          onSelect={handleSelect}
          onNew={handleNew}
          onDelete={setDeleteTarget}
        />
      ) : null}
      <div className="ai-chat__main">
        <div className="ai-chat__header row-between">
          <div>
            <h1>
              <MessageSquareText size={20} /> {t('chat.title')}
            </h1>
            <p className="text-muted">
              {t('chat.subtitle')}
            </p>
          </div>
          {!user && messages.length > 0 ? (
            <Button variant="secondary" icon={RotateCcw} onClick={handleNew}>
              {t('chat.clearChat')}
            </Button>
          ) : null}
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
                title={t('chat.emptyTitle')}
                message={t('chat.emptyMsg')}
              />
              <div className="ai-chat__suggestions">
                {SUGGESTED_QUESTIONS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className="ai-chat__suggestion"
                    onClick={() => sendQuestion(item.query)}
                  >
                    {t(item.key)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => <ChatMessageBubble key={msg.id} message={msg} />)
          )}
          {asking ? (
            <div className="row text-muted">
              <Loader2 size={16} className="btn__spin" /> {t('chat.thinking')}
            </div>
          ) : null}
        </div>
        <ChatInput onSend={sendQuestion} disabled={asking} />
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('chat.deleteDialogTitle')}
        message={t('chat.deleteDialogMsg')}
        confirmLabel={t('app.delete')}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export default AIChat;
