// 导入新销售数据脚本
import { getSupabaseClient } from './src/storage/database/supabase-client';
import fs from 'fs';

const client = getSupabaseClient();

async function importData() {
  // 读取JSON数据
  const rawData = fs.readFileSync('/tmp/new_sales_data.json', 'utf-8');
  const records = JSON.parse(rawData);
  
  console.log(`共 ${records.length} 条数据待导入`);
  
  // 分批插入，每批50条
  const batchSize = 50;
  let totalInserted = 0;
  let totalErrors = 0;
  
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    
    const { data, error } = await client
      .from('sales_data')
      .insert(batch);
    
    if (error) {
      console.log(`批次 ${Math.floor(i/batchSize) + 1} 失败: ${error.message}`);
      totalErrors += batch.length;
    } else {
      totalInserted += batch.length;
      console.log(`批次 ${Math.floor(i/batchSize) + 1}: 插入 ${batch.length} 条数据`);
    }
  }
  
  console.log(`\n导入完成: 成功 ${totalInserted}, 失败 ${totalErrors}`);
}

importData().catch(console.error);
