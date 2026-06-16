import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
	'inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-primary)]',
	{
		variants: {
			variant: {
				default: 'bg-[var(--color-primary)] text-[#06121f] hover:opacity-90',
				outline:
					'border border-[var(--color-border)] bg-transparent hover:bg-[var(--color-surface-2)]',
				ghost: 'hover:bg-[var(--color-surface-2)]',
				danger: 'bg-[var(--color-danger)] text-white hover:opacity-90',
			},
			size: {
				sm: 'h-7 px-2.5',
				md: 'h-8 px-3',
				icon: 'h-8 w-8',
			},
		},
		defaultVariants: { variant: 'default', size: 'md' },
	},
)

export interface ButtonProps
	extends ButtonHTMLAttributes<HTMLButtonElement>,
		VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
	return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
