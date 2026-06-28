import { useState, useRef, useEffect } from 'react'
import { ChevronDown } from 'lucide-react'

export interface Option {
  value: string
  label: string
}

interface CustomSelectProps {
  options: Option[]
  value: string
  onChange: (value: string) => void
  className?: string
  buttonClassName?: string
  align?: 'left' | 'right'
}

export function CustomSelect({ options, value, onChange, className = '', buttonClassName = '', align = 'right' }: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const selectedOption = options.find(o => o.value === value) || options[0]

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full h-full flex items-center justify-between outline-none bg-transparent cursor-pointer hover:opacity-80 transition-opacity ${buttonClassName}`}
      >
        <span className="truncate pr-4">{selectedOption?.label}</span>
        <ChevronDown className={`w-4 h-4 text-slate-400 pointer-events-none transition-transform duration-200 flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className={`absolute z-50 top-[calc(100%+8px)] ${align === 'right' ? 'right-0' : 'left-0'} min-w-full w-max bg-[#0f172a] border border-slate-700/80 rounded-xl shadow-[0_12px_40px_rgb(0,0,0,0.6)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200`}>
          <div className="max-h-60 overflow-y-auto custom-scrollbar p-1.5 flex flex-col gap-0.5">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value)
                  setIsOpen(false)
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                  value === option.value 
                    ? 'bg-cyan-500/15 text-cyan-400' 
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-slate-100'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
