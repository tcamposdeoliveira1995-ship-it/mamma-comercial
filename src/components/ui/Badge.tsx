interface BadgeProps {
  children: React.ReactNode
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'gold'
}

const variants = {
  success: 'bg-green-100 text-green-800',
  warning: 'bg-amber-100 text-amber-800',
  danger:  'bg-red-100 text-red-800',
  info:    'bg-blue-100 text-blue-800',
  neutral: 'bg-gray-100 text-gray-700',
  gold:    'bg-mm-gold-lt text-mm-gold-dk',
}

export default function Badge({ children, variant = 'neutral' }: BadgeProps) {
  return (
    <span className={`inline-block text-xs font-medium px-2.5 py-0.5 rounded-full ${variants[variant]}`}>
      {children}
    </span>
  )
}
