interface StatCardProps {
  label: string
  value: string | number
  sub?: string
  icon?: string
  accent?: boolean
  tone?: 'green' | 'red' | 'neutral'
}

const toneAccent = {
  green: 'before:bg-mm-gold',
  red: 'before:bg-mm-red',
  neutral: 'before:bg-mm-border',
}

export default function StatCard({ label, value, sub, icon, accent, tone }: StatCardProps) {
  const resolvedTone = tone ?? (accent ? 'green' : 'neutral')
  return (
    <div className={`mm-card ${toneAccent[resolvedTone]}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-mm-text/60 font-semibold uppercase tracking-wide mb-1.5">{label}</p>
          <p className="font-serif text-3xl font-semibold text-mm-text leading-none">{value}</p>
          {sub && <p className="text-xs text-mm-text/50 mt-2">{sub}</p>}
        </div>
        {icon && <span className="text-2xl opacity-70">{icon}</span>}
      </div>
    </div>
  )
}
