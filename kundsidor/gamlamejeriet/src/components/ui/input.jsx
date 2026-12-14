import { forwardRef } from 'react';
import { cn } from '../../lib.js';

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        'ui h-12 w-full rounded-[3px] border border-svartgron/30 bg-white/70 px-3 text-[16px] text-svartgron',
        'hover:border-svartgron/60 focus-visible:border-oxblod aria-[invalid=true]:border-[#8a1e1e]',
        className,
      )}
      {...props}
    />
  );
});
