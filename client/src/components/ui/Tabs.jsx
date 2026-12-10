import React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '../../lib/utils';

export const Tabs = TabsPrimitive.Root;

export const TabsList = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar',
      className
    )}
    {...props}
  />
));
TabsList.displayName = 'TabsList';

export const TabsTrigger = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold transition',
      'bg-white text-stone-600 border-stone-200 hover:bg-stone-50',
      'data-[state=active]:bg-charcoal-900 data-[state=active]:text-white data-[state=active]:border-charcoal-900 data-[state=active]:shadow-sm',
      'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
      className
    )}
    {...props}
  />
));
TabsTrigger.displayName = 'TabsTrigger';

export const TabsContent = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn('focus:outline-none', className)}
    {...props}
  />
));
TabsContent.displayName = 'TabsContent';
