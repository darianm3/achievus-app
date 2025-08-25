'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { UserPlus, Mail, Lock, CheckCircle, Ticket } from 'lucide-react'

// Valid beta invite codes
const VALID_INVITE_CODES = [
  'eblockrobin',
  'eblockseane', 
  'eblockwyatt',
  'eblockkevin'
]

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    // Validate invite code
    if (!inviteCode.trim()) {
      setError('Please enter your invite code')
      setLoading(false)
      return
    }

    if (!VALID_INVITE_CODES.includes(inviteCode.toLowerCase().trim())) {
      setError('Invalid invite code. Please check your code and try again.')
      setLoading(false)
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      setLoading(false)
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      setLoading(false)
      return
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          invite_code: inviteCode.toLowerCase().trim(),
          signup_date: new Date().toISOString()
        }
      }
    })

    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      setSuccess(true)
      setTimeout(() => {
        router.push('/login')
      }, 2000)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      {/* Video Background */}
      <div className="fixed inset-0 z-0">
        <video
          autoPlay
          muted
          loop
          playsInline
          className="w-full h-full object-cover opacity-80 blur-[1px]"
        >
          <source src="/background-video.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-gradient-to-br from-purple-600/20 to-blue-600/20" />
      </div>

      <Card className="w-full max-w-md relative z-10">
        <CardHeader>
          <CardTitle gradient={true} className="text-2xl text-center">Join the Achievus Beta</CardTitle>
          <CardDescription className="text-center">Enter your invite code to get started</CardDescription>
        </CardHeader>
        <form onSubmit={handleSignup}>
          <CardContent className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl text-sm" style={{
                background: 'rgba(239, 68, 68, 0.1)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                color: 'rgb(185, 28, 28)'
              }}>
                {error}
              </div>
            )}
            {success && (
              <div className="p-3 rounded-xl text-sm flex items-center gap-2" style={{
                background: 'rgba(34, 197, 94, 0.1)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(34, 197, 94, 0.2)',
                color: 'rgb(21, 128, 61)'
              }}>
                <CheckCircle className="w-4 h-4" />
                Account created successfully! Redirecting to login...
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="inviteCode" className="flex items-center gap-2">
                <Ticket className="w-4 h-4 text-green-600" />
                Invite Code <span className="text-red-500">*</span>
              </Label>
              <Input
                id="inviteCode"
                type="text"
                placeholder="Enter your beta invite code"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                required
                disabled={loading || success}
                className="bg-white/50 backdrop-blur-sm border-white/60"
              />
              <p className="text-xs text-gray-500">Beta access is currently limited to invited users</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-600" />
                Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading || success}
                className="bg-white/50 backdrop-blur-sm border-white/60"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-purple-600" />
                Password
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading || success}
                className="bg-white/50 backdrop-blur-sm border-white/60"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-purple-600" />
                Confirm Password
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                disabled={loading || success}
                className="bg-white/50 backdrop-blur-sm border-white/60"
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-3">
            <Button type="submit" variant="glassPrimary" className="w-full" disabled={loading || success}>
              <UserPlus className="w-4 h-4 mr-2" />
              {loading ? 'Creating account...' : 'Sign up'}
            </Button>
            <p className="text-sm text-gray-600 text-center">
              Already have an account?{' '}
              <Link href="/login" className="font-semibold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent hover:from-blue-500 hover:to-purple-500 transition-colors">
                Sign in
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}