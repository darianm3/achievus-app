'use client'

import { Card, CardContent } from '@/components/ui/card'

export interface Message {
  id: string
  content: string
  created_at: string
  user_id: string
}

interface MessageListProps {
  messages: Message[]
}

export default function MessageList({ messages }: MessageListProps) {
  if (messages.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-gray-500">
          No messages yet. Start capturing your thoughts above!
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <Card key={message.id}>
          <CardContent className="p-4">
            <p className="text-gray-900 whitespace-pre-wrap">{message.content}</p>
            <p className="text-sm text-gray-500 mt-2">
              {new Date(message.created_at).toLocaleString()}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}