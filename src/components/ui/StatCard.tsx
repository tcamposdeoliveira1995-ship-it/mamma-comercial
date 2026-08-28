interface StatCardProps {
  label: string
  value: string | number
  sub?: string
  icon?: string
  accent?: boolean
}

export default function StatCard({ label, value, sub, icon, accent }: StatCardProps) {
  return (
    <div className={`mm-card ${accent ? 'border-l-4 border-l-mm-gold' : ''}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-mm-text/50 font-medium mb-1">{label}</p>
          <p className="text-2xl font-semibold text-mm-gold-dk">{value}</p>
          {sub && <p className="text-xs text-mm-text/40 mt-0.5">{sub}</p>}
        </div>
        {icon && <span className="text-2xl opacity-70">{icon}</span>}
      </div>
    </div>
  )
}
