'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

type DeviceMode = 'mobile' | 'desktop';

interface DeviceContextType {
  mode: DeviceMode;
  isMobile: boolean;
  isDesktop: boolean;
  toggleMode: () => void;
  setMode: (mode: DeviceMode) => void;
}

const DeviceContext = createContext<DeviceContextType | undefined>(undefined);

// 检测是否为移动设备
function detectDevice(): DeviceMode {
  if (typeof window === 'undefined') return 'desktop';
  
  // 检测屏幕宽度
  const isMobileScreen = window.innerWidth < 768;
  
  // 检测用户代理
  const userAgent = navigator.userAgent.toLowerCase();
  const isMobileUA = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent);
  
  // 如果屏幕宽度小于768或者是移动设备UA，则认为是移动设备
  return isMobileScreen || isMobileUA ? 'mobile' : 'desktop';
}

export function DeviceProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<DeviceMode>('desktop');
  const [initialized, setInitialized] = useState(false);

  // 初始化时检测设备
  useEffect(() => {
    const detected = detectDevice();
    setModeState(detected);
    setInitialized(true);
  }, []);

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      // 只有当用户没有手动切换模式时，才自动切换
      const stored = localStorage.getItem('device-mode');
      if (!stored) {
        const detected = detectDevice();
        setModeState(detected);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 从 localStorage 恢复用户偏好
  useEffect(() => {
    if (initialized) {
      const stored = localStorage.getItem('device-mode') as DeviceMode | null;
      if (stored && (stored === 'mobile' || stored === 'desktop')) {
        setModeState(stored);
      }
    }
  }, [initialized]);

  const setMode = useCallback((newMode: DeviceMode) => {
    setModeState(newMode);
    localStorage.setItem('device-mode', newMode);
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === 'mobile' ? 'desktop' : 'mobile');
  }, [mode, setMode]);

  const value: DeviceContextType = {
    mode,
    isMobile: mode === 'mobile',
    isDesktop: mode === 'desktop',
    toggleMode,
    setMode,
  };

  return (
    <DeviceContext.Provider value={value}>
      {children}
    </DeviceContext.Provider>
  );
}

export function useDevice() {
  const context = useContext(DeviceContext);
  if (context === undefined) {
    throw new Error('useDevice must be used within a DeviceProvider');
  }
  return context;
}
