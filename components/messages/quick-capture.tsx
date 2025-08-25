'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'

interface QuickCaptureProps {
  onCapture: (message: string) => Promise<void>
}

export default function QuickCapture({ onCapture }: QuickCaptureProps) {
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) return

    setLoading(true)
    try {
      await onCapture(message)
      setMessage('')
    } catch (error) {
      console.error('Error capturing message:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.metaKey) {
      handleSubmit(e)
    }
  }

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Textarea
            placeholder="What's on your mind? (Cmd+Enter to save)"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            className="min-h-[100px] resize-none"
            disabled={loading}
          />
          <div className="flex justify-end">
            <Button type="submit" disabled={loading || !message.trim()}>
              {loading ? 'Saving...' : 'Capture'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}