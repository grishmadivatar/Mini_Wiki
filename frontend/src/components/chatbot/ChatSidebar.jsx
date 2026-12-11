import React from 'react';
import { Plus, MessageSquare, Trash2 } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation.js';
import './ChatSidebar.css';

export function ChatSidebar({ conversations, activeId, onSelect, onNew, onDelete }) {
  const { t } = useTranslation();
  return (
    <aside className="chat-sidebar">
      <button type="button" className="chat-sidebar__new" onClick={onNew}>
        <Plus size={16} /> {t('chat.newConversation')}
      </button>
      <div className="chat-sidebar__list">
        {conversations.length === 0 ? (
          <p className="text-muted chat-sidebar__empty">{t('chat.noConversations')}</p>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              className={`chat-sidebar__item ${conv.id === activeId ? 'chat-sidebar__item--active' : ''}`}
              onClick={() => onSelect(conv.id)}
            >
              <MessageSquare size={14} />
              <span className="chat-sidebar__item-title">{conv.title || t('chat.untitledConversation')}</span>
              <button
                type="button"
                className="chat-sidebar__delete"
                aria-label={t('chat.deleteConversationAria')}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(conv.id);
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

export default ChatSidebar;
