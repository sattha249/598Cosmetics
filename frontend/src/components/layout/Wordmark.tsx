import { cn } from '@/lib/utils'

/** 598 wordmark — serif numerals with a champagne rule */
export function Wordmark({
  size = 'md',
  tone = 'ink',
  className,
}: {
  size?: 'sm' | 'md' | 'lg'
  tone?: 'ink' | 'light'
  className?: string
}) {
  const num = { sm: 'text-[22px]', md: 'text-[30px]', lg: 'text-[64px]' }[size]
  const sub = { sm: 'text-[8.5px]', md: 'text-[9.5px]', lg: 'text-[12px]' }[size]
  return (
    <div className={cn('inline-flex flex-col leading-none', className)}>
      <span
        className={cn(
          'font-display font-semibold tracking-[-0.04em]',
          num,
          tone === 'ink' ? 'text-ink' : 'text-[#f5efe6]',
        )}
      >
        598
      </span>
      <span className="mt-1.5 flex items-center gap-2">
        <span className={cn('h-px bg-gold', size === 'lg' ? 'w-10' : 'w-4')} aria-hidden />
        <span
          className={cn(
            'font-medium uppercase tracking-[0.32em]',
            sub,
            tone === 'ink' ? 'text-ink-3' : 'text-[#c9bba8]',
          )}
        >
          Cosmetics
        </span>
      </span>
    </div>
  )
}
