// Knapp i shadcn-stil med Gamla Mejeriets värden: oxblod som dörrarna, rak kant med liten rundning, ingen skugga.
import { forwardRef } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib.js';

export const buttonVariants = cva(
  'r-knapp ui inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[3px] font-medium select-none no-underline disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primar: 'bg-oxblod text-kalk hover:bg-oxblod-mork',
        kontur: 'border border-svartgron/40 text-svartgron hover:border-svartgron',
        ljus: 'bg-kalk text-svartgron hover:bg-white',
      },
      size: {
        stor: 'h-14 px-7 text-[17px]',
        normal: 'h-12 px-5 text-[16px]',
        liten: 'h-10 px-4 text-[15px]',
      },
    },
    defaultVariants: { variant: 'primar', size: 'normal' },
  },
);

export const Button = forwardRef(function Button({ className, variant, size, ...props }, ref) {
  return <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
