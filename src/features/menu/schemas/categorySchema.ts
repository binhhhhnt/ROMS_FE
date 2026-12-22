import { z } from 'zod'

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên danh mục').max(100, 'Tên danh mục tối đa 100 ký tự'),
  description: z.string().trim().max(1000, 'Mô tả tối đa 1000 ký tự'),
  displayOrder: z.number({ error: 'Vui lòng nhập thứ tự hiển thị là số nguyên' })
    .int('Thứ tự hiển thị phải là số nguyên')
    .min(0, 'Thứ tự hiển thị phải từ 0 trở lên')
    .max(2147483647, 'Thứ tự hiển thị nằm ngoài phạm vi cho phép'),
  isActive: z.boolean(),
})

export type CategoryFormValues = z.infer<typeof categorySchema>
