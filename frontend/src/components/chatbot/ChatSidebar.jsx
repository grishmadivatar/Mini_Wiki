import React from 'react';
import { Plus, MessageSquare, Trash2 } from 'lucide-react';
import './ChatSidebar.css';

export function ChatSidebar({ conversations, activeId, onSelect, onNew, onDelete }) {
  return (
    <aside className="chat-sidebar">
      <button type="button" className="chat-sidebar__new" onClick={onNew}>
        <Plus size={16} /> New conversation
      </button>
      <div className="chat-sidebar__list">
        {conversations.length === 0 ? (
          <p className="text-muted chat-sidebar__empty">No conversations yet.</p>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              className={`chat-sidebar__item ${conv.id === activeId ? 'chat-sidebar__item--active' : ''}`}
              onClick={() => onSelect(conv.id)}
            >
              <MessageSquare size={14} />
              <span className="chat-sidebar__item-title">{conv.title || 'Untitled conversation'}</span>
              <button
                type="button"
                className="chat-sidebar__delete"
                aria-label="Delete conversation"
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
