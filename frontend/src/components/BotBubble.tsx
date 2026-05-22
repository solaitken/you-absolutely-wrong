import type { ChatMessage } from '../types'
import './BotBubble.css'

interface BotBubbleProps {
  message: ChatMessage
  showAvatar: boolean
}

export function BotBubble({ message, showAvatar }: BotBubbleProps) {
  return (
    <article
      aria-label="You Are Absolutely Wrong replied"
      className="bot-message message-enter"
      data-testid="bot-message"
    >
      {showAvatar ? (
        <img alt="" className="bot-message__avatar" height="128" src="/bot-avatar.png" width="128" />
      ) : (
        <span aria-hidden="true" className="bot-message__avatar-spacer" />
      )}

      <div className="bot-message__bubble">
        <p>{message.content}</p>
      </div>
    </article>
  )
}
