import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * 获取当前季度
 */
export function getCurrentQuarter(): { year: number; quarter: number } {
  const now = new Date();
  const month = now.getMonth() + 1; // 1-12
  const year = now.getFullYear();
  const quarter = Math.ceil(month / 3); // 1-4
  return { year, quarter };
}

/**
 * 获取上一季度
 * 如果当前是Q1，则返回上一年的Q4
 */
export function getPreviousQuarter(): { year: number; quarter: number } {
  const current = getCurrentQuarter();
  if (current.quarter === 1) {
    return { year: current.year - 1, quarter: 4 };
  }
  return { year: current.year, quarter: current.quarter - 1 };
}

/**
 * 格式化数字
 */
export function formatNumber(num: number | null | undefined): string {
  if (num === null || num === undefined) return '-';
  if (num === 0) return '0';
  return num.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}
