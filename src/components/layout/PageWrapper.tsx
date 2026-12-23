interface PageWrapperProps {
  titulo: string
  subtitulo?: string
  acao?: React.ReactNode
  children: React.ReactNode
}

export default function PageWrapper({ titulo, subtitulo, acao, children }: PageWrapperProps) {
  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="mm-page-title text-2xl">{titulo}</h1>
          {subtitulo && <p className="text-sm text-mm-text/60 mt-1">{subtitulo}</p>}
        </div>
        {acao && <div>{acao}</div>}
      </div>
      {children}
    </div>
  )
}
