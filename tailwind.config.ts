import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Paleta "Mamma Mia Alimentos" (logo novo). As chaves continuam
        // chamadas gold/gold-dk/gold-lt por compatibilidade com as classes
        // já usadas no app inteiro (mm-gold, mm-btn-primary, etc.) — só os
        // valores de cor mudaram, do dourado antigo para o verde do logo novo.
        mm: {
          gold:      '#169A52', // verde do logo (cor de destaque/ação)
          'gold-dk': '#0E7A40', // verde escuro (hover, textos de destaque)
          'gold-lt': '#E6F4EC', // verde bem claro (fundo de itens ativos/badges)
          text:      '#231F20', // preto/grafite do logo
          red:       '#D03443', // vermelho do logo (alertas, negativo)
          'red-lt':  '#FBEAEB', // vermelho bem claro (fundo de badges)
          bg1:       '#F7F7F6',
          bg2:       '#FFFFFF',
          border:    '#E7E5E2',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-fraunces)', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
}

export default config
