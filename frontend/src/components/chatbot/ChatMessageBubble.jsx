import React from 'react';
import { Bot, User, AlertTriangle } from 'lucide-react';
import SourceCitationCard from './SourceCitationCard.jsx';
import Badge from '../common/Badge.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import './ChatMessageBubble.css';

export function ChatMessageBubble({ message }) {
  const { t } = useTranslation();
  const isUser = message.role === 'user';
  return (
    <div className={`chat-bubble-row ${isUser ? 'chat-bubble-row--user' : ''}`}>
      <div className={`chat-bubble-avatar ${isUser ? 'chat-bubble-avatar--user' : ''}`}>
        {isUser ? <User size={16} /> : <Bot size={16} />}
      </div>
      <div className="chat-bubble-content">
        <div className={`chat-bubble ${isUser ? 'chat-bubble--user' : 'chat-bubble--assistant'}`}>
          {!isUser && message.is_fallback ? (
            <div className="chat-bubble__fallback">
              <AlertTriangle size={13} />
              <span>{t('chat.retrievalBadge')}</span>
            </div>
          ) : null}
          <p className="chat-bubble__text">{message.content}</p>
        </div>
        {!isUser && message.sources && message.sources.length > 0 ? (
          <div className="chat-bubble__sources">
            <span className="text-muted chat-bubble__sources-label">{t('chat.sourcesLabel')}</span>
            {message.sources.map((source, idx) => (
              <SourceCitationCard key={source.chunk_id || idx} source={source} />
            ))}
          </div>
        ) : null}
        {!isUser && message.has_sufficient_context === false ? (
          <Badge tone="warning">{t('chat.limitedContext')}</Badge>
        ) : null}
      </div>
    </div>
  );
}

export default ChatMessageBubble;
