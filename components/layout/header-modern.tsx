'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { User } from '@supabase/supabase-js'
import Link from 'next/link'
import { 
  ChevronDown, 
  Home, 
  Target, 
  Activity, 
  CheckCircle, 
  Calendar, 
  MessageSquare, 
  Settings, 
  LogOut,
  User as UserIcon,
  Sparkles,
  Menu
} from 'lucide-react'
import Image from 'next/image'

interface HeaderProps {
  user: User | null
}

export default function ModernHeader({ user }: HeaderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const supabase = createClient()
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const primaryNavItems = [
    { href: '/', label: 'Dashboard', icon: Home },
    { href: '/goals', label: 'Goals', icon: Target },
    { href: '/activities', label: 'Activities', icon: Activity },
    { href: '/chat', label: 'Chat', icon: MessageSquare },
  ]

  const dropdownItems = [
    { href: '/checkin', label: 'Evening Check-in', icon: CheckCircle },
    { href: '/planning', label: 'Planning', icon: Calendar },
    { href: '/settings', label: 'Settings', icon: Settings },
  ]

  const isActive = (href: string) => pathname === href

  if (!user) return null

  return (
    <header className="sticky top-0 z-50" style={{
      background: 'rgba(255, 255, 255, 0.8)',
      backdropFilter: 'blur(30px)',
      WebkitBackdropFilter: 'blur(30px)',
      borderBottom: '1px solid rgba(0, 0, 0, 0.05)',
    }}>
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-14">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            {/* Logo icon for both mobile and desktop */}
            <div className="w-9 h-9 relative">
              <Image 
                src="/logo.png" 
                alt="Achievus" 
                width={36} 
                height={36}
                className="object-contain"
              />
            </div>
            
            {/* Desktop: Full "Achievus" text */}
            <h1 className="hidden lg:block text-2xl font-bold" style={{
              background: 'linear-gradient(135deg, #2196F3, #673AB7)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              Achievus
            </h1>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {primaryNavItems.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`
                    flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-full
                    transition-all duration-200
                    ${isActive(item.href) 
                      ? 'text-white' 
                      : 'text-gray-600 hover:text-gray-900'
                    }
                  `}
                  style={isActive(item.href) ? {
                    background: 'linear-gradient(135deg, #2196F3, #673AB7)',
                    boxShadow: '0 4px 15px rgba(33, 150, 243, 0.3)'
                  } : {
                    background: 'transparent'
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive(item.href)) {
                      e.currentTarget.style.background = 'rgba(0, 0, 0, 0.05)'
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive(item.href)) {
                      e.currentTarget.style.background = 'transparent'
                    }
                  }}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>

          {/* Desktop User Menu */}
          <div className="hidden lg:flex items-center gap-3">
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full transition-all duration-200"
                style={{
                  background: isDropdownOpen ? 'rgba(0, 0, 0, 0.05)' : 'transparent'
                }}
                onMouseEnter={(e) => {
                  if (!isDropdownOpen) {
                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.05)'
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isDropdownOpen) {
                    e.currentTarget.style.background = 'transparent'
                  }
                }}
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                  <UserIcon className="w-4 h-4 text-white" />
                </div>
                <span className="text-sm font-medium text-gray-700">
                  {user.email?.split('@')[0]}
                </span>
                <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${
                  isDropdownOpen ? 'rotate-180' : ''
                }`} />
              </button>

              {/* Dropdown Menu */}
              {isDropdownOpen && (
                <div 
                  className="absolute right-0 mt-2 w-56 rounded-2xl overflow-hidden shadow-xl"
                  style={{
                    background: 'rgba(255, 255, 255, 0.95)',
                    backdropFilter: 'blur(30px)',
                    WebkitBackdropFilter: 'blur(30px)',
                    border: '1px solid rgba(0, 0, 0, 0.05)',
                    animation: 'slideDown 0.2s ease-out'
                  }}
                >
                  <div className="px-4 py-3 border-b border-gray-100">
                    <p className="text-xs text-gray-500">Signed in as</p>
                    <p className="text-sm font-medium text-gray-900 truncate">{user.email}</p>
                  </div>
                  
                  <div className="py-2">
                    {dropdownItems.map((item) => {
                      const Icon = item.icon
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setIsDropdownOpen(false)}
                          className="flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          <Icon className="w-4 h-4 text-gray-500" />
                          <span>{item.label}</span>
                        </Link>
                      )
                    })}
                  </div>
                  
                  <div className="border-t border-gray-100 py-2">
                    <button
                      onClick={handleSignOut}
                      className="flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors w-full"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <Menu className="w-5 h-5 text-gray-700" />
          </button>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div 
            className="lg:hidden py-2 border-t"
            style={{
              borderTop: '1px solid rgba(0, 0, 0, 0.05)',
              animation: 'slideDown 0.2s ease-out'
            }}
          >
            {[...primaryNavItems, ...dropdownItems].map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`
                    flex items-center gap-3 px-4 py-3 text-sm font-medium
                    ${isActive(item.href) 
                      ? 'text-blue-600 bg-blue-50' 
                      : 'text-gray-700 hover:bg-gray-50'
                    }
                  `}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
            <div className="border-t border-gray-100 mt-2 pt-2">
              <div className="px-4 py-2">
                <p className="text-xs text-gray-500">Signed in as</p>
                <p className="text-sm font-medium text-gray-700 truncate">{user.email}</p>
              </div>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-3 px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition-colors w-full"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <style jsx>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </header>
  )
}