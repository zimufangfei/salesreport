'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronUp, ChevronDown } from 'lucide-react';

export function PageNavigation() {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(true);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const windowHeight = window.innerHeight;
      const documentHeight = document.documentElement.scrollHeight;
      
      // 显示向上箭头：滚动超过 200px 时显示
      setShowScrollTop(scrollTop > 200);
      
      // 显示向下箭头：距离底部超过 200px 时显示
      setShowScrollBottom(scrollTop + windowHeight < documentHeight - 200);
    };

    // 初始检查
    handleScroll();
    
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToBottom = () => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
  };

  return (
    <div className="fixed right-6 bottom-6 flex flex-col gap-2 z-50">
      {showScrollTop && (
        <Button
          variant="secondary"
          size="icon"
          className="h-10 w-10 rounded-full shadow-lg bg-white/90 hover:bg-white border border-gray-200"
          onClick={scrollToTop}
          title="回到顶部"
        >
          <ChevronUp className="h-5 w-5" />
        </Button>
      )}
      {showScrollBottom && (
        <Button
          variant="secondary"
          size="icon"
          className="h-10 w-10 rounded-full shadow-lg bg-white/90 hover:bg-white border border-gray-200"
          onClick={scrollToBottom}
          title="滚动到底部"
        >
          <ChevronDown className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
}
