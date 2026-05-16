'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { LayoutDashboard, Upload, BarChart3, Trophy, Database, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useDevice } from '@/contexts/device-context';
import { DeviceModeToggle } from '@/components/ui/device-mode-toggle';

export function Navbar() {
  const [initialized, setInitialized] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const { isMobile } = useDevice();

  // 检查初始化状态
  useEffect(() => {
    const checkInit = async () => {
      try {
        const res = await fetch('/api/init');
        const data = await res.json();
        setInitialized(data.initialized || data.success);
      } catch {
        setInitialized(false);
      }
    };
    checkInit();
  }, []);

  const navItems = [
    { href: '/', label: '仪表盘', icon: LayoutDashboard },
    { href: '/performance', label: '业绩报表', icon: BarChart3 },
    { href: '/ranking', label: '排行榜', icon: Trophy },
    { href: '/upload', label: '数据维护', icon: Upload },
    { href: '/database', label: '数据库', icon: Database },
  ];

  // 关闭移动菜单当路径变化时
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  return (
    <header className="bg-white border-b sticky top-0 z-50 shadow-sm">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold text-slate-800">销售业绩报表</h1>
            <Badge variant={initialized ? 'default' : 'secondary'} className={initialized ? 'bg-green-600' : ''}>
              {initialized ? '已初始化' : '初始化中...'}
            </Badge>
          </div>
          
          {/* 桌面模式导航 */}
          {!isMobile && (
            <nav className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Button 
                    key={item.href}
                    variant={isActive ? 'default' : 'ghost'} 
                    size="sm" 
                    asChild
                    className={isActive ? 'bg-blue-600 hover:bg-blue-700' : ''}
                  >
                    <Link href={item.href}>
                      <Icon className="h-4 w-4 mr-1" />
                      {item.label}
                    </Link>
                  </Button>
                );
              })}
              <div className="ml-2 pl-2 border-l">
                <DeviceModeToggle />
              </div>
            </nav>
          )}

          {/* 手机模式：汉堡菜单按钮和设备切换 */}
          {isMobile && (
            <div className="flex items-center gap-2">
              <DeviceModeToggle />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </Button>
            </div>
          )}
        </div>

        {/* 手机模式：下拉菜单 */}
        {isMobile && mobileMenuOpen && (
          <nav className="mt-3 pb-2 border-t pt-3">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Button 
                    key={item.href}
                    variant={isActive ? 'default' : 'ghost'} 
                    size="sm" 
                    asChild
                    className={`justify-start ${isActive ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
                  >
                    <Link href={item.href}>
                      <Icon className="h-4 w-4 mr-2" />
                      {item.label}
                    </Link>
                  </Button>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
