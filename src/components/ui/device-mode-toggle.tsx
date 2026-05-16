'use client';

import { useDevice } from '@/contexts/device-context';
import { Monitor, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface DeviceModeToggleProps {
  showLabel?: boolean;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function DeviceModeToggle({ 
  showLabel = false, 
  variant = 'ghost',
  size = 'icon'
}: DeviceModeToggleProps) {
  const { mode, toggleMode } = useDevice();

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant={variant}
            size={size}
            onClick={toggleMode}
            className="gap-2"
          >
            {mode === 'mobile' ? (
              <>
                <Smartphone className="h-4 w-4" />
                {showLabel && <span>手机模式</span>}
              </>
            ) : (
              <>
                <Monitor className="h-4 w-4" />
                {showLabel && <span>电脑模式</span>}
              </>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>切换到{mode === 'mobile' ? '电脑' : '手机'}模式</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
