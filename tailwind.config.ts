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
        mm: {
          gold:      '#C8A46A',
          'gold-dk': '#A88752',
          'gold-lt': '#F5ECD8',
          text:      '#4D443D',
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
