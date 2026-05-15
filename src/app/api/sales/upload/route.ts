/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

function getClient() {
  return getSupabaseClient();
}

interface SalesRecord {
  year: number;
  quarter: number;
  metric_type: string;
  metric_name: string;
  unit: string;
  china_zone: string;
  china_zone_leader: string;
  region: string;
  position_type: string;
  person_name: string;
  dimension_type: string;
  dimension_name: string;
  target_value: number;
  actual_value: number | null;
}

interface UpdateDetail {
  index: string;  // 索引字段描述
  oldValue: Record<string, any>;  // 原来的值
  newValue: Record<string, any>;  // 更新后的值
}

export async function POST(request: NextRequest) {
  const client = getClient();
  try {
    const body = await request.json();
    const { records, mode } = body as { records: SalesRecord[]; mode?: 'insert' | 'update' | 'upsert' };

    // 默认使用 upsert 模式
    const operationMode = mode || 'upsert';

    if (!records || !Array.isArray(records) || records.length === 0) {
      return NextResponse.json({ error: '无效的数据' }, { status: 400 });
    }

    // 打印第一条数据用于调试
    console.log('收到数据条数:', records.length);
    console.log('操作模式:', operationMode);
    console.log('第一条数据示例:', JSON.stringify(records[0], null, 2));

    // 验证数据格式
    for (const record of records) {
      if (!record.year || !record.quarter || !record.metric_type || 
          !record.dimension_type || !record.dimension_name) {
        console.error('数据格式不完整:', record);
        return NextResponse.json({ error: '数据格式不完整' }, { status: 400 });
      }
    }

    let insertedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const updateDetails: UpdateDetail[] = [];  // 记录更新详情

    // 逐条处理，使用唯一约束字段判断是否存在
    // 唯一约束：year + quarter + metric_name + region + person_name
    for (const record of records) {
      // 根据操作模式执行不同逻辑
      if (operationMode === 'insert') {
        // Insert 模式：直接插入所有数据，不检查是否存在
        const insertData = {
          year: record.year,
          quarter: record.quarter,
          metric_type: record.metric_type,
          metric_name: record.metric_name,
          unit: record.unit,
          china_zone: record.china_zone,
          china_zone_leader: record.china_zone_leader,
          region: record.region,
          position_type: record.position_type,
          person_name: record.person_name,
          dimension_type: record.dimension_type,
          dimension_name: record.dimension_name,
          target_value: record.target_value,
          actual_value: record.actual_value,
          data_source: 'upload',
        };
        
        const { error: insertError } = await client
          .from('sales_data')
          .insert(insertData);

        if (!insertError) {
          insertedCount++;
        } else {
          console.error('插入错误:', insertError);
          skippedCount++;
        }

      } else if (operationMode === 'update') {
        // Update 模式：只更新已存在的记录
        const { data: existing, error: queryError } = await client
          .from('sales_data')
          .select('*')
          .eq('year', record.year)
          .eq('quarter', record.quarter)
          .eq('metric_name', record.metric_name)
          .eq('region', record.region)
          .eq('person_name', record.person_name)
          .maybeSingle();

        if (queryError) {
          console.error('查询错误:', queryError);
          skippedCount++;
          continue;
        }

        if (!existing) {
          // 不存在，跳过
          skippedCount++;
          continue;
        }

        // 检查所有字段是否相同
        const allFieldsSame = 
          existing.metric_type === record.metric_type &&
          existing.metric_name === record.metric_name &&
          existing.unit === record.unit &&
          existing.china_zone === record.china_zone &&
          existing.china_zone_leader === record.china_zone_leader &&
          existing.region === record.region &&
          existing.position_type === record.position_type &&
          existing.person_name === record.person_name &&
          existing.dimension_type === record.dimension_type &&
          existing.dimension_name === record.dimension_name &&
          Number(existing.target_value) === record.target_value &&
          ((existing.actual_value === null && record.actual_value === null) ||
           (existing.actual_value !== null && record.actual_value !== null && 
            Number(existing.actual_value) === record.actual_value));

        if (allFieldsSame) {
          // 所有字段相同，跳过
          skippedCount++;
          continue;
        }

        // 记录原来的值
        const oldValues = {
          metric_type: existing.metric_type,
          metric_name: existing.metric_name,
          unit: existing.unit,
          china_zone: existing.china_zone,
          china_zone_leader: existing.china_zone_leader,
          region: existing.region,
          position_type: existing.position_type,
          person_name: existing.person_name,
          dimension_type: existing.dimension_type,
          dimension_name: existing.dimension_name,
          target_value: Number(existing.target_value),
          actual_value: existing.actual_value !== null ? Number(existing.actual_value) : null,
        };

        // 有字段不同，更新
        const { error: updateError } = await client
          .from('sales_data')
          .update({
            metric_type: record.metric_type,
            metric_name: record.metric_name,
            unit: record.unit,
            china_zone: record.china_zone,
            china_zone_leader: record.china_zone_leader,
            region: record.region,
            position_type: record.position_type,
            person_name: record.person_name,
            dimension_type: record.dimension_type,
            dimension_name: record.dimension_name,
            target_value: record.target_value,
            actual_value: record.actual_value,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);

        if (!updateError) {
          updatedCount++;
          // 记录更新详情
          updateDetails.push({
            index: `${record.year}年 Q${record.quarter} | ${record.metric_name} | ${record.region} | ${record.person_name}`,
            oldValue: oldValues,
            newValue: {
              metric_type: record.metric_type,
              metric_name: record.metric_name,
              unit: record.unit,
              china_zone: record.china_zone,
              china_zone_leader: record.china_zone_leader,
              region: record.region,
              position_type: record.position_type,
              person_name: record.person_name,
              dimension_type: record.dimension_type,
              dimension_name: record.dimension_name,
              target_value: record.target_value,
              actual_value: record.actual_value,
            },
          });
        } else {
          console.error('更新错误:', updateError);
          skippedCount++;
        }

      } else {
        // Upsert 模式（默认）：存在则更新，不存在则插入
        const { data: existing, error: queryError } = await client
          .from('sales_data')
          .select('*')
          .eq('year', record.year)
          .eq('quarter', record.quarter)
          .eq('metric_name', record.metric_name)
          .eq('region', record.region)
          .eq('person_name', record.person_name)
          .maybeSingle();

        if (queryError) {
          console.error('查询错误:', queryError);
          skippedCount++;
          continue;
        }

        if (existing) {
          // 检查所有字段是否相同
          const allFieldsSame = 
            existing.metric_type === record.metric_type &&
            existing.metric_name === record.metric_name &&
            existing.unit === record.unit &&
            existing.china_zone === record.china_zone &&
            existing.china_zone_leader === record.china_zone_leader &&
            existing.region === record.region &&
            existing.position_type === record.position_type &&
            existing.person_name === record.person_name &&
            existing.dimension_type === record.dimension_type &&
            existing.dimension_name === record.dimension_name &&
            Number(existing.target_value) === record.target_value &&
            ((existing.actual_value === null && record.actual_value === null) ||
             (existing.actual_value !== null && record.actual_value !== null && 
              Number(existing.actual_value) === record.actual_value));

          if (allFieldsSame) {
            // 所有字段相同，跳过
            skippedCount++;
            continue;
          }

          // 记录原来的值
          const oldValues = {
            metric_type: existing.metric_type,
            metric_name: existing.metric_name,
            unit: existing.unit,
            china_zone: existing.china_zone,
            china_zone_leader: existing.china_zone_leader,
            region: existing.region,
            position_type: existing.position_type,
            person_name: existing.person_name,
            dimension_type: existing.dimension_type,
            dimension_name: existing.dimension_name,
            target_value: Number(existing.target_value),
            actual_value: existing.actual_value !== null ? Number(existing.actual_value) : null,
          };

          // 有字段不同，更新
          const { error: updateError } = await client
            .from('sales_data')
            .update({
              metric_type: record.metric_type,
              metric_name: record.metric_name,
              unit: record.unit,
              china_zone: record.china_zone,
              china_zone_leader: record.china_zone_leader,
              region: record.region,
              position_type: record.position_type,
              person_name: record.person_name,
              dimension_type: record.dimension_type,
              dimension_name: record.dimension_name,
              target_value: record.target_value,
              actual_value: record.actual_value,
              updated_at: new Date().toISOString(),
            })
            .eq('id', existing.id);

          if (!updateError) {
            updatedCount++;
            // 记录更新详情
            updateDetails.push({
              index: `${record.year}年 Q${record.quarter} | ${record.metric_name} | ${record.region} | ${record.person_name}`,
              oldValue: oldValues,
              newValue: {
                metric_type: record.metric_type,
                metric_name: record.metric_name,
                unit: record.unit,
                china_zone: record.china_zone,
                china_zone_leader: record.china_zone_leader,
                region: record.region,
                position_type: record.position_type,
                person_name: record.person_name,
                dimension_type: record.dimension_type,
                dimension_name: record.dimension_name,
                target_value: record.target_value,
                actual_value: record.actual_value,
              },
            });
          } else {
            console.error('更新错误:', updateError);
            skippedCount++;
          }
        } else {
          // 数据不存在，插入
          const insertData = {
            year: record.year,
            quarter: record.quarter,
            metric_type: record.metric_type,
            metric_name: record.metric_name,
            unit: record.unit,
            china_zone: record.china_zone,
            china_zone_leader: record.china_zone_leader,
            region: record.region,
            position_type: record.position_type,
            person_name: record.person_name,
            dimension_type: record.dimension_type,
            dimension_name: record.dimension_name,
            target_value: record.target_value,
            actual_value: record.actual_value,
            data_source: 'upload',
          };
          
          const { error: insertError } = await client
            .from('sales_data')
            .insert(insertData);

          if (!insertError) {
            insertedCount++;
          } else {
            console.error('插入错误:', insertError);
            console.error('插入数据:', JSON.stringify(insertData, null, 2));
            skippedCount++;
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: '数据处理完成',
      mode: operationMode,
      inserted: insertedCount,
      updated: updatedCount,
      skipped: skippedCount,
      total: records.length,
      updateDetails: updateDetails,  // 更新详情
    });

  } catch (error) {
    console.error('上传处理错误:', error);
    return NextResponse.json(
      { error: '服务器处理错误' },
      { status: 500 }
    );
  }
}

// GET 接口：获取已上传数据统计
export async function GET(request: NextRequest) {
  const client = getClient();
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year');

    let query = client
      .from('sales_data')
      .select('year, quarter, metric_type, dimension_type, dimension_name', { count: 'exact' });

    if (year) {
      query = query.eq('year', Number(year));
    }

    const { data, count, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 按年份、季度、指标统计
    const stats: Record<string, { year: number; quarter: number; metric: string; count: number }> = {};
    
    for (const row of data || []) {
      const key = `${row.year}-${row.quarter}-${row.metric_type}`;
      if (!stats[key]) {
        stats[key] = {
          year: row.year,
          quarter: row.quarter,
          metric: row.metric_type,
          count: 0,
        };
      }
      stats[key].count++;
    }

    return NextResponse.json({
      total: count,
      stats: Object.values(stats),
    });

  } catch (error) {
    console.error('查询错误:', error);
    return NextResponse.json({ error: '查询失败' }, { status: 500 });
  }
}
