import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

function getClient() {
  return getSupabaseClient();
}

export async function POST(request: NextRequest) {
  const supabase = getClient();
  try {
    const body = await request.json();
    const { updates } = body;

    if (!updates || !Array.isArray(updates) || updates.length === 0) {
      return NextResponse.json({
        success: false,
        error: '没有提供更新数据',
      }, { status: 400 });
    }

    let successCount = 0;
    let failCount = 0;
    const errors: string[] = [];

    for (const update of updates) {
      const { id, ...updateData } = update;

      if (!id) {
        failCount++;
        errors.push('缺少记录ID');
        continue;
      }

      // 转换数值字段
      if (updateData.target_value !== undefined) {
        updateData.target_value = Number(updateData.target_value) || 0;
      }
      if (updateData.actual_value !== undefined) {
        updateData.actual_value = Number(updateData.actual_value) || 0;
      }
      if (updateData.year !== undefined) {
        updateData.year = Number(updateData.year) || new Date().getFullYear();
      }
      if (updateData.quarter !== undefined) {
        updateData.quarter = Number(updateData.quarter) || 1;
      }

      const { error } = await supabase
        .from('sales_data')
        .update(updateData)
        .eq('id', id);

      if (error) {
        failCount++;
        errors.push(`ID ${id}: ${error.message}`);
      } else {
        successCount++;
      }
    }

    return NextResponse.json({
      success: true,
      message: `成功更新 ${successCount} 条记录，失败 ${failCount} 条`,
      successCount,
      failCount,
      errors: errors.slice(0, 10), // 只返回前10个错误
    });
  } catch (error: unknown) {
    console.error('批量更新错误:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '批量更新失败',
    }, { status: 500 });
  }
}
