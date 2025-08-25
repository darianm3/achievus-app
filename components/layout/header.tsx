'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { User } from '@supabase/supabase-js'
import Link from 'next/link'
import { Menu, X, Home, Target, Activity, CheckCircle, Calendar, MessageSquare, Settings, LogOut } from 'lucide-react'

interface HeaderProps {
  user: User | null
}

export default function Header({ user }: HeaderProps) {
  const router = useRouter()
  const supabase = createClient()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const navItems = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/goals', label: 'Goals', icon: Target },
    { href: '/activities', label: 'Activities', icon: Activity },
    { href: '/checkin', label: 'Check-in', icon: CheckCircle },
    { href: '/planning', label: 'Planning', icon: Calendar },
    { href: '/chat', label: 'Chat', icon: MessageSquare },
    { href: '/settings', label: 'Settings', icon: Settings },
  ]

  return (
    <header className="sticky top-0 z-50" style={{
      background: 'rgba(255, 255, 255, 0.8)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      borderBottom: '1px solid rgba(255, 255, 255, 0.3)',
      boxShadow: '0 4px 30px rgba(0, 0, 0, 0.05)'
    }}>
      <div className="container mx-auto px-4">
        {/* Mobile Header */}
        <div className="flex justify-between items-center h-14 lg:hidden">
          <Link href="/" onClick={() => setIsMobileMenuOpen(false)}>
            <h1 className="text-xl font-extrabold" style={{
              background: 'linear-gradient(135deg, #2196F3, #673AB7)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              textShadow: '0 2px 10px rgba(33, 150, 243, 0.2)'
            }}>
              Achievus
            </h1>
          </Link>
          {user && (
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5 text-gray-700" />
              ) : (
                <Menu className="w-5 h-5 text-gray-700" />
              )}
            </button>
          )}
        </div>

        {/* Desktop Header */}
        <div className="hidden lg:flex justify-between items-center h-16">
          <div className="flex items-center gap-8">
            <Link href="/">
              <h1 className="text-2xl font-extrabold" style={{
                background: 'linear-gradient(135deg, #2196F3, #673AB7)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
                textShadow: '0 2px 10px rgba(33, 150, 243, 0.2)'
              }}>
                Achievus
              </h1>
            </Link>
            {user && (
              <nav className="flex gap-1">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900 rounded-lg transition-all"
                    style={{
                      transition: 'all 0.3s ease'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.5)';
                      e.currentTarget.style.backdropFilter = 'blur(10px)';
                      (e.currentTarget.style as any).WebkitBackdropFilter = 'blur(10px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.backdropFilter = 'none';
                      (e.currentTarget.style as any).WebkitBackdropFilter = 'none';
                    }}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            )}
          </div>
          {user && (
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">{user.email?.split('@')[0]}</span>
              <Button 
                onClick={handleSignOut} 
                size="sm"
                className="font-medium"
                style={{
                  background: 'rgba(255, 255, 255, 0.5)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.6)',
                  transition: 'all 0.3s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.7)';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 4px 20px rgba(0, 0, 0, 0.1)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.5)';
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                Sign out
              </Button>
            </div>
          )}
        </div>

        {/* Mobile Menu Dropdown */}
        {user && isMobileMenuOpen && (
          <div className="lg:hidden border-t" style={{
            borderTop: '1px solid rgba(255, 255, 255, 0.3)',
            background: 'rgba(255, 255, 255, 0.9)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)'
          }}>
            <nav className="py-2">
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-gray-700 transition-all"
                    style={{
                      transition: 'all 0.3s ease'
                    }}
                    onTouchStart={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.5)';
                    }}
                    onTouchEnd={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <Icon className="w-5 h-5 text-gray-500" />
                    <span className="font-medium">{item.label}</span>
                  </Link>
                )
              })}
              <div className="border-t mt-2 pt-2">
                <div className="px-4 py-2">
                  <p className="text-sm text-gray-500">Signed in as</p>
                  <p className="text-sm font-medium text-gray-700 truncate">{user.email}</p>
                </div>
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-3 px-4 py-3 text-red-600 transition-all w-full"
                  style={{
                    transition: 'all 0.3s ease'
                  }}
                  onTouchStart={(e) => {
                    e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                  }}
                  onTouchEnd={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <LogOut className="w-5 h-5" />
                  <span className="font-medium">Sign out</span>
                </button>
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}