'use client';

import { DeviceProvider } from '@/contexts/device-context';

export function ClientProviders({ children }: { children: React.ReactNode }) {
  return (
    <DeviceProvider>
      {children}
    </DeviceProvider>
  );
}
