import { pgTable, serial, timestamp, varchar, integer, numeric, text, index, boolean } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

// 系统健康检查表（必须保留）
export const healthCheck = pgTable("health_check", {
  id: serial().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

// 区域表 - 组织架构（南北中国区、大区）
export const regions = pgTable(
  "regions",
  {
    id: serial().primaryKey(),
    name: varchar("name", { length: 50 }).notNull(),           // 区域名称，如"北中国区"、"华北一区"
    type: varchar("type", { length: 20 }).notNull(),           // 类型: 'china_zone'(南北中国区) | 'region'(大区)
    parent_id: integer("parent_id"),                           // 父区域ID（大区归属南北中国区）
    leader_name: varchar("leader_name", { length: 50 }),       // 负责人姓名
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("regions_type_idx").on(table.type),
    index("regions_parent_id_idx").on(table.parent_id),
  ]
);

// 省份映射表 - 省份与大区的对应关系
export const provinceMappings = pgTable(
  "province_mappings",
  {
    id: serial().primaryKey(),
    province_name: varchar("province_name", { length: 20 }).notNull(),  // 省份名称，如"北京"、"上海"
    region_id: integer("region_id").notNull().references(() => regions.id), // 所属大区
    province_manager: varchar("province_manager", { length: 100 }),     // 省区负责人
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("province_mappings_province_name_idx").on(table.province_name),
    index("province_mappings_region_id_idx").on(table.region_id),
  ]
);

// 销售人员表
export const salesPeople = pgTable(
  "sales_people",
  {
    id: serial().primaryKey(),
    name: varchar("name", { length: 50 }).notNull(),           // 姓名
    role: varchar("role", { length: 30 }).notNull(),           // 角色: 'china_leader'(南北中国区负责人) | 'region_manager'(大区经理) | 'province_manager'(省区经理) | 'sales_rep'(销售代表)
    region_id: integer("region_id").references(() => regions.id),      // 所属区域ID
    province_id: integer("province_id").references(() => provinceMappings.id), // 所属省份ID
    is_active: boolean("is_active").default(true).notNull(),   // 是否在职
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("sales_people_name_idx").on(table.name),
    index("sales_people_role_idx").on(table.role),
    index("sales_people_region_id_idx").on(table.region_id),
    index("sales_people_province_id_idx").on(table.province_id),
  ]
);

// 销售数据表 - 核心数据存储
export const salesData = pgTable(
  "sales_data",
  {
    id: serial().primaryKey(),
    year: integer("year").notNull(),                           // 年份，如 2026
    quarter: varchar("quarter", { length: 2 }).notNull(),           // 季度 Q1-Q4
    
    // 指标类型
    metric_type: varchar("metric_type", { length: 30 }).notNull(), // 'hospital_implant'(医院植入量) | 'new_hospital'(新医院开发) | 'channel_sales'(渠道销售)
    unit: varchar("unit", { length: 10 }),                      // 单位：万元、家、台
    
    // 组织架构信息
    china_zone: varchar("china_zone", { length: 20 }),          // 南北中国区：南中国区、北中国区
    china_zone_leader: varchar("china_zone_leader", { length: 50 }), // 南北中国区负责人
    region: varchar("region", { length: 50 }),                  // 大区：华东区、华北一区等
    
    // 人员信息
    position_type: varchar("position_type", { length: 30 }),    // 职位类别：大区经理、省区经理、销售代表
    person_name: varchar("person_name", { length: 50 }),        // 姓名
    employee_id: varchar("employee_id", { length: 20 }),        // 工号
    
    // 数据维度层级
    dimension_type: varchar("dimension_type", { length: 30 }).notNull(), // 'china'(中国区) | 'china_zone'(南北中国区) | 'region'(大区) | 'province'(省区) | 'person'(个人)
    dimension_id: integer("dimension_id"),                      // 对应维度的ID（region_id 或 sales_people_id）
    dimension_name: varchar("dimension_name", { length: 100 }).notNull(), // 维度名称（用于显示，如"北中国区"、"华北一区"）
    
    // 目标与业绩
    target_value: numeric("target_value", { precision: 15, scale: 2 }).notNull(), // 目标值
    actual_value: numeric("actual_value", { precision: 15, scale: 2 }), // 业绩值（可为空）
    
    // 数据来源
    data_source: varchar("data_source", { length: 50 }).default('upload'), // 数据来源: 'upload' | 'system'
    
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("sales_data_year_quarter_idx").on(table.year, table.quarter),
    index("sales_data_metric_type_idx").on(table.metric_type),
    index("sales_data_dimension_type_idx").on(table.dimension_type),
    index("sales_data_dimension_id_idx").on(table.dimension_id),
    index("sales_data_person_name_idx").on(table.person_name),
    index("sales_data_region_idx").on(table.region),
    index("sales_data_year_quarter_metric_idx").on(table.year, table.quarter, table.metric_type, table.dimension_type, table.dimension_name),
  ]
);

// 数据上传日志表 - 记录上传历史
export const uploadLogs = pgTable(
  "upload_logs",
  {
    id: serial().primaryKey(),
    file_name: varchar("file_name", { length: 200 }).notNull(),  // 上传文件名
    file_type: varchar("file_type", { length: 50 }).notNull(),   // 文件类型
    record_count: integer("record_count").notNull(),             // 记录数量
    is_success: boolean("is_success").default(true).notNull(),   // 是否成功
    error_message: text("error_message"),                        // 错误信息
    uploaded_by: varchar("uploaded_by", { length: 50 }),         // 上传人
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("upload_logs_created_at_idx").on(table.created_at),
  ]
);
