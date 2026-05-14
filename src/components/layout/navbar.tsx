'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { LayoutDashboard, Upload, BarChart3, Trophy, Table2, Database } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Navbar() {
  const [initialized, setInitialized] = useState(false);
  const pathname = usePathname();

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
    { href: '/performance', label: '业绩分析', icon: BarChart3 },
    { href: '/ranking', label: '龙虎榜', icon: Trophy },
    { href: '/table', label: '数据表格', icon: Table2 },
    { href: '/upload', label: '数据上传', icon: Upload },
    { href: '/database', label: '数据库', icon: Database },
  ];

  return (
    <header className="bg-white border-b sticky top-0 z-50 shadow-sm">
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold text-slate-800">销售业绩分析报表</h1>
            <Badge variant={initialized ? 'default' : 'secondary'} className={initialized ? 'bg-green-600' : ''}>
              {initialized ? '已初始化' : '初始化中...'}
            </Badge>
          </div>
          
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
          </nav>
        </div>
      </div>
    </header>
  );
}
