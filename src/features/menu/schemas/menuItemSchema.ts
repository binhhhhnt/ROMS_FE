import { z } from 'zod'

export const menuItemSchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên món').max(255, 'Tên món tối đa 255 ký tự'),
  categoryId: z.number({ error: 'Vui lòng chọn danh mục' }).int().positive('Vui lòng chọn danh mục'),
  taxCategoryId: z.number({ error: 'Vui lòng chọn thuế suất' }).int().positive('Vui lòng chọn thuế suất').optional(),
  stationId: z.number().int().positive().nullable().optional(),
  description: z.string().trim().max(1000, 'Mô tả tối đa 1000 ký tự'),
  price: z.string().trim().regex(/^\d{1,10}$/, 'Giá phải là số nguyên không âm (tối đa 10 chữ số)'),
  isFeatured: z.boolean(),
  isDirectSale: z.boolean(),
  status: z.enum(['AVAILABLE', 'TEMPORARILY_UNAVAILABLE', 'DISCONTINUED']).optional(),
})

export type MenuItemFormValues = z.infer<typeof menuItemSchema>
