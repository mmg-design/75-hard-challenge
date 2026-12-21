'use client'

import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import { LayoutDashboard, PenLine, User, Settings } from 'lucide-react'
import { signOut } from '@/lib/auth'
import { CHALLENGE_START, getDayNumber, TOTAL_DAYS } from '@/lib/utils'
import type { Profile } from '@/types'

export default function NavBar({ profile }: { profile: Profile }) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const dayNumber = getDayNumber(CHALLENGE_START)
  const today = new Date()
  const challengeStarted = today >= new Date(CHALLENGE_START + 'T00:00:00')

  // Today's date e.g. "5/15/26"
  const todayShort = today.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' })

  // Challenge start date e.g. "5/19/26"
  const startShort = new Date(CHALLENGE_START + 'T00:00:00').toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' })

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    if (menuOpen) document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  async function handleSignOut() {
    await signOut()
    window.location.href = '/login'
  }

  function hardNav(href: string) {
    window.location.href = href
  }

  const navItems = [
    { href: '/', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { href: '/log-progress', label: 'Log Today', icon: <PenLine className="w-4 h-4" /> },
    { href: '/my-profile', label: 'My Profile', icon: <User className="w-4 h-4" /> },
  ]

  function isActive(href: string) {
    if (href === '/') return pathname === '/'
    return pathname.startsWith(href)
  }

  return (
    <header className="sticky top-0 z-40 bg-white/75 backdrop-blur-xl backdrop-saturate-150 border-b border-black/[0.06]">
      <div className="max-w-4xl mx-auto px-5 h-14 flex items-center justify-between gap-4">

        {/* Logo */}
        <button onClick={() => hardNav('/')} className="flex items-center gap-2 shrink-0">
          <Image
            src="/scaling-studio-logo.png"
            alt="Scaling Studio"
            width={32}
            height={32}
            className="rounded-lg"
          />
          <span className="font-semibold text-gray-900 text-[15px] tracking-tight hidden md:block">75 Hard</span>
        </button>

        {/* Desktop nav */}
        <nav className="hidden sm:flex items-center gap-0.5 rounded-full bg-black/[0.04] p-0.5">
          {navItems.map(item => (
            <button
              key={item.href}
              onClick={() => hardNav(item.href)}
              className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium ${
                isActive(item.href)
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              {item.label}
            </button>
          ))}
          {profile.is_admin && (
            <button
              onClick={() => hardNav('/admin')}
              className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium ${
                isActive('/admin') ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Admin
            </button>
          )}
        </nav>

        {/* Right side: day counter + date + avatar */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Day + date */}
          <div className="hidden sm:flex flex-col items-end leading-tight">
            <span className="text-xs font-semibold text-teal-600 tabular-nums">
              {challengeStarted ? `Day ${dayNumber} of ${TOTAL_DAYS}` : `Starts ${startShort}`}
            </span>
            <span className="text-[11px] text-gray-400 tabular-nums">{todayShort}</span>
          </div>

          {/* Avatar + dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Open menu"
              className="flex items-center"
            >
              {profile.profile_picture_url ? (
                <img
                  src={profile.profile_picture_url}
                  alt={profile.first_name}
                  className="w-8 h-8 rounded-full object-cover ring-1 ring-black/10"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-sm font-bold text-teal-700">
                  {profile.first_name[0]}
                </div>
              )}
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-11 bg-white/95 backdrop-blur-xl rounded-2xl py-1.5 min-w-[220px] z-50 ring-1 ring-black/[0.06]" style={{ boxShadow: 'var(--shadow-elevated)' }}>
                <div className="px-4 py-2.5 border-b border-black/[0.06]">
                  <p className="text-sm font-semibold text-gray-900">{profile.first_name} {profile.last_name}</p>
                  <p className="text-xs text-gray-400">{profile.email}</p>
                </div>
                {/* Show day/date in dropdown on mobile */}
                <div className="sm:hidden px-4 py-2.5 border-b border-black/[0.06]">
                  <p className="text-xs font-bold text-teal-600">
                    {challengeStarted ? `Day ${dayNumber} of ${TOTAL_DAYS}` : `Starts ${startShort}`}
                  </p>
                  <p className="text-xs text-gray-400">{todayShort}</p>
                </div>
                {navItems.map(item => (
                  <button
                    key={item.href}
                    onClick={() => { setMenuOpen(false); hardNav(item.href) }}
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-black/[0.04] sm:hidden text-left"
                  >
                    <span className="text-gray-500">{item.icon}</span> {item.label}
                  </button>
                ))}
                {profile.is_admin && (
                  <button
                    onClick={() => { setMenuOpen(false); hardNav('/admin') }}
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-black/[0.04] sm:hidden text-left"
                  >
                    <Settings className="w-4 h-4 text-gray-500" /> Admin
                  </button>
                )}
                <button
                  onClick={handleSignOut}
                  className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50/70"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile bottom nav */}
      <nav className="sm:hidden flex border-t border-black/[0.06]">
        {navItems.map(item => (
          <button
            key={item.href}
            onClick={() => hardNav(item.href)}
            className={`flex-1 flex flex-col items-center py-2 text-[11px] font-medium ${
              isActive(item.href) ? 'text-gray-900' : 'text-gray-400'
            }`}
          >
            <span className="text-lg leading-none flex items-center justify-center">{item.icon}</span>
            <span className="mt-0.5">{item.label}</span>
          </button>
        ))}
      </nav>
    </header>
  )
}
