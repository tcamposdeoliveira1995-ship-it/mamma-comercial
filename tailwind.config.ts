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
          'gold-dk': '#0F7A40', // verde escuro (hover, textos de destaque)
          'gold-lt': '#E3F3EA', // verde bem claro (fundo de itens ativos/badges)
          text:      '#231F20', // preto/grafite do logo (era marrom antes)
          bg1:       '#F5F1EC',
          bg2:       '#FFFFFF',
          border:    '#E0D8CF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
