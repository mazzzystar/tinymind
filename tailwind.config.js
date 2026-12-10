/** @type {import('tailwindcss').Config} */
const config = {
    darkMode: ['class'],
    content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}', // Note the addition of the `app` directory.
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
 
    // Or if using `src` directory:
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
  	extend: {
  		// UI text: the system face (SF + PingFang on Apple). Reading text: the
  		// same serif stack as mazzzystar.com. Both ship with the OS — no webfont.
  		// Non-Apple systems fall back to Palatino Linotype / Georgia for Latin
  		// and to a CJK sans (YaHei), since their CJK serifs read poorly on screen.
  		fontFamily: {
  			sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"PingFang SC"', '"Hiragino Sans"', '"Apple SD Gothic Neo"', '"Noto Sans CJK SC"', '"Microsoft YaHei"', 'system-ui', 'sans-serif', '"Apple Color Emoji"', '"Segoe UI Emoji"'],
  			serif: ['"Iowan Old Style"', '"Palatino Linotype"', 'Palatino', 'Georgia', '"Songti SC"', '"Hiragino Mincho ProN"', 'AppleMyungjo', '"Noto Serif CJK SC"', '"Source Han Serif SC"', '"PingFang SC"', '"Microsoft YaHei"', 'serif', '"Apple Color Emoji"', '"Segoe UI Emoji"'],
  		},
  		boxShadow: {
  			float: 'var(--tm-shadow-float)',
  		},
  		typography: {
  			// `prose prose-paper`: Markdown in the palette from app/globals.css.
  			paper: {
  				css: {
  					'--tw-prose-body': 'rgb(var(--tm-ink-body))',
  					'--tw-prose-headings': 'rgb(var(--tm-ink))',
  					'--tw-prose-lead': 'rgb(var(--tm-ink-soft))',
  					'--tw-prose-links': 'rgb(var(--tm-ink))',
  					'--tw-prose-bold': 'rgb(var(--tm-ink))',
  					'--tw-prose-counters': 'rgb(var(--tm-ink-faint))',
  					'--tw-prose-bullets': 'rgb(var(--tm-rule-strong))',
  					'--tw-prose-hr': 'rgb(var(--tm-rule))',
  					'--tw-prose-quotes': 'rgb(var(--tm-ink-soft))',
  					'--tw-prose-quote-borders': 'rgb(var(--tm-rule-strong))',
  					'--tw-prose-captions': 'rgb(var(--tm-ink-faint))',
  					'--tw-prose-code': 'rgb(var(--tm-ink))',
  					'--tw-prose-th-borders': 'rgb(var(--tm-rule-strong))',
  					'--tw-prose-td-borders': 'rgb(var(--tm-rule))',
  				},
  			},
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
  			paper: 'rgb(var(--tm-paper) / <alpha-value>)',
  			surface: 'rgb(var(--tm-surface) / <alpha-value>)',
  			ink: {
  				DEFAULT: 'rgb(var(--tm-ink) / <alpha-value>)',
  				body: 'rgb(var(--tm-ink-body) / <alpha-value>)',
  				soft: 'rgb(var(--tm-ink-soft) / <alpha-value>)',
  				faint: 'rgb(var(--tm-ink-faint) / <alpha-value>)',
  			},
  			rule: {
  				DEFAULT: 'rgb(var(--tm-rule) / <alpha-value>)',
  				strong: 'rgb(var(--tm-rule-strong) / <alpha-value>)',
  			},
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			}
  		}
  	}
  },
  plugins: [
    require('@tailwindcss/typography'),
    require("tailwindcss-animate"),
  ],
}
export default config