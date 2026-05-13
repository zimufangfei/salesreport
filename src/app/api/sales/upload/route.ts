import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

const client = getSupabaseClient();

interface SalesRecord {
  year: number;
  quarter: number;
  metric_type: string;
  dimension_type: string;
  dimension_name: string;
  target_value: number;
  actual_value: number;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { records } = body as { records: SalesRecord[] };

    if (!records || !Array.isArray(records) || records.length === 0) {
      return NextResponse.json({ error: '无效的数据' }, { status: 400 });
    }

    // 验证数据格式
    for (const record of records) {
      if (!record.year || !record.quarter || !record.metric_type || 
          !record.dimension_type || !record.dimension_name) {
        return NextResponse.json({ error: '数据格式不完整' }, { status: 400 });
      }
    }

    let insertedCount = 0;
    let updatedCount = 0;

    // 逐条处理，检查是否存在
    for (const record of records) {
      // 查找是否已存在
      const { data: existing, error: queryError } = await client
        .from('sales_data')
        .select('*')
        .eq('year', record.year)
        .eq('quarter', record.quarter)
        .eq('metric_type', record.metric_type)
        .eq('dimension_type', record.dimension_type)
        .eq('dimension_name', record.dimension_name)
        .maybeSingle();

      if (queryError) {
        console.error('查询错误:', queryError);
        continue;
      }

      if (existing) {
        // 检查数据是否相同
        const targetSame = Number(existing.target_value) === record.target_value;
        const actualSame = Number(existing.actual_value) === record.actual_value;

        if (!targetSame || !actualSame) {
          // 数据不同，更新
          const { error: updateError } = await client
            .from('sales_data')
            .update({
              target_value: record.target_value,
              actual_value: record.actual_value,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existing.id);

          if (!updateError) {
            updatedCount++;
          }
        }
      } else {
        // 数据不存在，插入
        const { error: insertError } = await client
          .from('sales_data')
          .insert({
            year: record.year,
            quarter: record.quarter,
            metric_type: record.metric_type,
            dimension_type: record.dimension_type,
            dimension_name: record.dimension_name,
            target_value: record.target_value,
            actual_value: record.actual_value,
            data_source: 'upload',
          });

        if (!insertError) {
          insertedCount++;
        }
      }
    }

    // 记录上传日志
    await client
      .from('upload_logs')
      .insert({
        file_name: 'manual_upload',
        file_type: 'manual',
        record_count: records.length,
        is_success: true,
      });

    return NextResponse.json({
      success: true,
      count: records.length,
      inserted: insertedCount,
      updated: updatedCount,
      message: `成功处理 ${records.length} 条数据（新增 ${insertedCount} 条，更新 ${updatedCount} 条）`,
    });
  } catch (error) {
    console.error('上传错误:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}
