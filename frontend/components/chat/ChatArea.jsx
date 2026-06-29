import { useEffect, useRef } from 'react'
import MessageBubble from './MessageBubble'
import TypingIndicator from './TypingIndicator'
import EmptyState from './EmptyState'

export default function ChatArea({ messages, isTyping, onRelatedTopicClick, onModeSelect, onRegenerate, userName }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  return (
    <div className="flex-1 overflow-y-auto px-4 py-8">
      <div className="max-w-2xl mx-auto">
        {messages.length === 0 && !isTyping ? (
          <EmptyState onSuggestionClick={onRelatedTopicClick} onModeSelect={onModeSelect} userName={userName} />
        ) : (
          messages.map((msg, i) => (
            <MessageBubble
              key={i}
              message={msg}
              onRelatedTopicClick={onRelatedTopicClick}
              isLast={i === messages.length - 1}
              onRegenerate={
                msg.role === 'assistant' && i === messages.length - 1
                  ? onRegenerate
                  : null
              }
            />
          ))
        )}
        {isTyping && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
