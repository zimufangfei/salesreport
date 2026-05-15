// 销售数据分析类型定义

// 季度类型
export type Quarter = 'Q1' | 'Q2' | 'Q3' | 'Q4';

// 指标类型
export type MetricType = 'hospital_implant' | 'new_hospital' | 'channel_sales';

export const MetricTypeLabels: Record<MetricType, string> = {
  hospital_implant: '医院植入量-PFO',
  new_hospital: '新医院开发-PFO',
  channel_sales: '渠道销售',
};

// 维度类型
export type DimensionType = 'china' | 'china_zone' | 'region' | 'province' | 'person';

export const DimensionTypeLabels: Record<DimensionType, string> = {
  china: '中国区',
  china_zone: '南北中国区',
  region: '大区',
  province: '省区',
  person: '个人',
};

// 区域类型
export type RegionType = 'china_zone' | 'region';

// 角色类型
export type RoleType = 'china_leader' | 'region_manager' | 'province_manager' | 'sales_rep';

// 区域数据
export interface Region {
  id: number;
  name: string;
  type: RegionType;
  parent_id: number | null;
  leader_name: string | null;
}

// 省份映射
export interface ProvinceMapping {
  id: number;
  province_name: string;
  region_id: number;
  province_manager: string | null;
}

// 销售人员
export interface SalesPerson {
  id: number;
  name: string;
  role: RoleType;
  region_id: number | null;
  province_id: number | null;
  is_active: boolean;
}

// 销售数据
export interface SalesDataRecord {
  id: number;
  year: number;
  quarter: Quarter;
  month: number | null;
  metric_type: MetricType;
  dimension_type: DimensionType;
  dimension_id: number | null;
  dimension_name: string;
  target_value: number;
  actual_value: number;
  data_source: string;
  created_at: string;
  updated_at: string | null;
  // 扩展字段
  unit?: string;
  china_zone?: string;
  china_zone_leader?: string;
  region?: string;
  position_type?: string;
  person_name?: string;
  metric_name?: string;
  employee_id?: string; // 工号
}

// 分析结果
export interface AnalysisResult {
  year: number;
  quarter: Quarter | null;
  metric_type: MetricType;
  dimension_type: DimensionType;
  dimension_name: string;
  
  // 目标与业绩
  target_value: number;
  actual_value: number;
  
  // 达成率
  achievement_rate: number;
  gap: number;
  
  // 累计数据（用于年度累计）
  ytd_target?: number;
  ytd_actual?: number;
  ytd_achievement_rate?: number;
  
  // 同比环比
  yoy_growth?: number;
  qoq_growth?: number;
}

// 排名数据
export interface RankingData {
  rank: number;
  dimension_name: string;
  dimension_type: DimensionType;
  target_value: number;
  actual_value: number;
  achievement_rate: number;
  gap: number;
}

// 图表数据点
export interface ChartDataPoint {
  name: string;
  target: number;
  actual: number;
  rate: number;
}

// 季度选项
export interface QuarterOption {
  year: number;
  quarter: Quarter;
  label: string;
}

// 获取季度标签
export function getQuarterLabel(quarter: Quarter): string {
  const labels: Record<Quarter, string> = {
    'Q1': 'Q1 (1-3月)',
    'Q2': 'Q2 (4-6月)',
    'Q3': 'Q3 (7-9月)',
    'Q4': 'Q4 (10-12月)',
  };
  return labels[quarter];
}

// 获取当前季度
export function getCurrentQuarter(): { year: number; quarter: Quarter } {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  
  if (month <= 3) return { year, quarter: 'Q1' };
  if (month <= 6) return { year, quarter: 'Q2' };
  if (month <= 9) return { year, quarter: 'Q3' };
  return { year, quarter: 'Q4' };
}

// 获取上一季度
export function getPreviousQuarter(): { year: number; quarter: Quarter } {
  const current = getCurrentQuarter();
  if (current.quarter === 'Q1') {
    return { year: current.year - 1, quarter: 'Q4' };
  }
  const quarterOrder: Quarter[] = ['Q1', 'Q2', 'Q3', 'Q4'];
  const currentIndex = quarterOrder.indexOf(current.quarter);
  return { year: current.year, quarter: quarterOrder[currentIndex - 1] };
}

// 格式化金额（取整）
export function formatCurrency(value: number): string {
  const rounded = Math.round(value);
  if (rounded >= 10000) {
    return `¥${Math.round(rounded / 10000)}万`;
  }
  return `¥${rounded.toLocaleString('zh-CN')}`;
}

// 格式化数字（取整）
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return '-';
  }
  const rounded = Math.round(value);
  if (rounded >= 10000) {
    return `${Math.round(rounded / 10000)}万`;
  }
  return rounded.toLocaleString('zh-CN');
}

// 格式化达成率
export function formatRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined) {
    return '-';
  }
  return `${Math.round(rate * 100)}%`;
}

// 计算达成率评级（绩效等级）
// O-卓越: >=125%, E-优秀: >=105%, M-合格: >=85%, B-不合格: >=65%, N-差: <65%
export function getPerformanceGrade(rate: number): { grade: string; label: string; color: string; bgColor: string } {
  if (rate >= 1.25) return { grade: 'O', label: '卓越', color: 'text-purple-600', bgColor: 'bg-purple-100' };
  if (rate >= 1.05) return { grade: 'E', label: '优秀', color: 'text-green-600', bgColor: 'bg-green-100' };
  if (rate >= 0.85) return { grade: 'M', label: '合格', color: 'text-blue-600', bgColor: 'bg-blue-100' };
  if (rate >= 0.65) return { grade: 'B', label: '不合格', color: 'text-orange-600', bgColor: 'bg-orange-100' };
  return { grade: 'N', label: '差', color: 'text-red-600', bgColor: 'bg-red-100' };
}

// 兼容旧函数
export function getAchievementRating(rate: number): { label: string; color: string } {
  const { label, color } = getPerformanceGrade(rate);
  return { label, color };
}
