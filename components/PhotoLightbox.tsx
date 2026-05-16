'use client'

import { useEffect, useRef, useState } from 'react'
import { formatDate } from '@/lib/utils'

interface Photo {
  url: string
  date: string
  complete: boolean
}

interface Props {
  photos: Photo[]
  initialIndex: number
  onClose: () => void
}

export default function PhotoLightbox({ photos, initialIndex, onClose }: Props) {
  const [index, setIndex] = useState(initialIndex)
  const touchStartX = useRef<number | null>(null)

  const photo = photos[index]
  const total = photos.length

  function prev() { setIndex(i => (i > 0 ? i - 1 : i)) }
  function next() { setIndex(i => (i < total - 1 ? i + 1 : i)) }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return
    const delta = e.changedTouches[0].clientX - touchStartX.current
    if (delta < -50) next()
    else if (delta > 50) prev()
    touchStartX.current = null
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-5 py-4 z-10">
        <span className="text-white/60 text-sm font-medium">{index + 1} / {total}</span>
        <button
          onClick={onClose}
          className="text-white/60 hover:text-white text-2xl leading-none transition-colors w-10 h-10 flex items-center justify-center"
        >
          ✕
        </button>
      </div>

      {/* Photo */}
      <div className="relative flex items-center justify-center w-full h-full px-16 py-16">
        <img
          key={photo.url}
          src={photo.url}
          alt={formatDate(photo.date)}
          className="max-h-full max-w-full object-contain rounded-xl shadow-2xl"
          style={{ maxHeight: 'calc(100vh - 140px)' }}
        />

        {/* Complete badge */}
        {photo.complete && (
          <div className="absolute top-4 right-20 bg-teal-500 text-white text-xs font-bold rounded-full px-2.5 py-1">
            ✓ All 5
          </div>
        )}
      </div>

      {/* Prev arrow */}
      <button
        onClick={prev}
        disabled={index === 0}
        className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white text-xl flex items-center justify-center transition-all disabled:opacity-20 disabled:cursor-not-allowed"
      >
        ‹
      </button>

      {/* Next arrow */}
      <button
        onClick={next}
        disabled={index === total - 1}
        className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white text-xl flex items-center justify-center transition-all disabled:opacity-20 disabled:cursor-not-allowed"
      >
        ›
      </button>

      {/* Bottom date label */}
      <div className="absolute bottom-0 left-0 right-0 flex justify-center pb-5">
        <div className="bg-white/10 rounded-full px-4 py-1.5 text-white/80 text-sm font-medium">
          {formatDate(photo.date)}
        </div>
      </div>

      {/* Dot strip */}
      {total <= 30 && (
        <div className="absolute bottom-12 flex gap-1.5 justify-center flex-wrap max-w-xs px-4">
          {photos.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              className={`w-1.5 h-1.5 rounded-full transition-all ${
                i === index ? 'bg-white scale-125' : 'bg-white/30 hover:bg-white/60'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  )
}
