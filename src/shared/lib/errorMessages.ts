import axios from 'axios'

export const SYSTEM_ERROR_MESSAGE =
  'Hệ thống đang gặp sự cố tạm thời. Vui lòng thử lại sau.'

const SYSTEM_ERROR_CODES = new Set<string>([
  'INTERNAL_SERVER_ERROR',
  'TAX_CATEGORY_CREATION_FAILED',
  'EXCEL_GENERATE_ERROR',
  'EXCEL_EXPORT_ERROR',
])

export const ERROR_CODE_MESSAGES: Record<string, string> = {
  // 1. Auth & Tài khoản
  INVALID_CREDENTIALS: 'Tên đăng nhập hoặc mật khẩu không đúng.',
  UNAUTHORIZED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này.',
  RESOURCE_NOT_FOUND: 'Không tìm thấy dữ liệu yêu cầu.',
  ACCOUNT_INACTIVE: 'Tài khoản đã bị khóa hoặc tạm ngưng hoạt động.',
  INVALID_OTP: 'Mã OTP không chính xác. Vui lòng kiểm tra lại.',
  OTP_EXPIRED_OR_INVALID: 'Mã OTP đã hết hạn hoặc không hợp lệ. Vui lòng yêu cầu mã mới.',
  OTP_MAX_ATTEMPTS_EXCEEDED: 'Bạn đã nhập sai OTP quá số lần cho phép. Vui lòng yêu cầu mã mới.',
  INVALID_CURRENT_PASSWORD: 'Mật khẩu hiện tại không đúng.',
  PASSWORD_MISMATCH: 'Mật khẩu cũ không chính xác.',
  PASSWORD_UNCHANGED: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
  CANNOT_DEACTIVATE_SELF: 'Bạn không thể tự khóa tài khoản của chính mình.',
  CANNOT_DELETE_SELF: 'Bạn không thể tự xóa tài khoản của chính mình.',
  DUPLICATE_USERNAME: 'Tên đăng nhập này đã tồn tại, vui lòng chọn tên khác.',
  DUPLICATE_EMAIL: 'Địa chỉ email này đã được sử dụng bởi tài khoản khác.',
  USER_NOT_FOUND: 'Không tìm thấy tài khoản người dùng.',

  // 2. Bàn, Khu vực & Phiên phục vụ
  SERVICE_SESSION_NOT_FOUND: 'Không tìm thấy phiên phục vụ yêu cầu.',
  AREA_NOT_FOUND: 'Không tìm thấy thông tin khu vực yêu cầu.',
  DUPLICATE_AREA_NAME: 'Tên khu vực này đã tồn tại. Vui lòng chọn tên khác.',
  AREA_INACTIVE: 'Khu vực này đang tạm ẩn, không thể gán bàn mới vào.',
  AREA_HAS_ACTIVE_TABLES: 'Không thể tạm ẩn khu vực khi vẫn còn bàn đang hoạt động.',
  TABLE_NOT_FOUND: 'Không tìm thấy thông tin bàn ăn yêu cầu.',
  DUPLICATE_TABLE_CODE: 'Mã bàn này đã tồn tại. Vui lòng chọn mã bàn khác.',
  TABLE_INACTIVE: 'Bàn ăn đang tạm ngưng hoạt động.',
  TABLE_HAS_ACTIVE_SESSION: 'Không thể thao tác khi bàn đang có phiên phục vụ hoạt động.',
  TABLE_ALREADY_ASSIGNED: 'Bàn ăn này đã được liên kết với một tài khoản máy tính bảng khác.',
  TABLE_ID_REQUIRED: 'Bắt buộc phải chọn bàn ăn liên kết cho tài khoản máy tính bảng.',
  TABLE_ACCOUNT_LOCKED: 'Không thể mở phiên phục vụ cho bàn có tài khoản máy tính bảng đang bị khóa.',
  TABLE_NOT_ASSIGNED: 'Tài khoản máy tính bảng chỉ được phép thao tác trên bàn được gán.',
  INVALID_TABLE_ASSIGNMENT: 'Tài khoản nhân viên không được phép gán bàn ăn.',
  SESSION_NOT_ACTIVE: 'Phiên phục vụ hiện không còn hoạt động.',
  SESSION_ALREADY_ACTIVE: 'Bàn này đang có phiên phục vụ hoạt động.',
  SESSION_ALREADY_CLOSED: 'Phiên phục vụ đã được đóng trước đó.',
  SESSION_HAS_UNFINISHED_ITEMS: 'Bàn vẫn còn món chưa hoàn thành (đang chờ, đang xử lý hoặc chưa trả ra bàn).',
  SESSION_CANNOT_CLOSE_WITHOUT_BILL: 'Vui lòng tạo và thanh toán hóa đơn trước khi đóng phiên.',
  TRANSFER_SAME_TABLE: 'Vui lòng chọn một bàn đích khác với bàn hiện tại.',
  TARGET_TABLE_OCCUPIED: 'Bàn đích hiện đang có khách. Vui lòng chọn bàn trống.',
  TARGET_TABLE_INACTIVE: 'Bàn đích đang tạm ngưng hoạt động.',
  TARGET_TABLE_ACCOUNT_LOCKED: 'Tài khoản máy tính bảng của bàn đích đang bị khóa.',
  DUPLICATE_TABLE_IN_LAYOUT: 'Danh sách bố cục có bàn bị trùng lặp.',
  INVALID_GRID_POSITION: 'Tọa độ hàng và cột trên sơ đồ bàn không hợp lệ.',
  DUPLICATE_GRID_POSITION: 'Có hai bàn đang bị xếp trùng cùng một vị trí trên sơ đồ.',
  TABLE_AREA_MISMATCH: 'Bàn được xếp không thuộc khu vực đang chỉnh sửa.',
  MERGE_SAME_TABLE: 'Không thể gộp bàn vào chính phiên phục vụ của nó.',
  TABLE_ALREADY_MERGED: 'Bàn này đã thuộc một nhóm gộp khác.',
  SESSION_HAS_BILLS: 'Không thể gộp bàn khi phiên đã phát sinh hóa đơn thanh toán.',
  TABLE_NOT_IN_SESSION: 'Bàn xuất phát không thuộc phiên phục vụ hiện tại.',

  // 3. Gọi món QR
  QR_ORDER_NOT_FOUND: 'Không tìm thấy yêu cầu gọi món QR.',
  QR_ORDERING_DISABLED: 'Chức năng gọi món qua QR hiện đang tạm tắt.',
  PENDING_QR_ORDERS_EXIST:
    'Bàn vẫn còn yêu cầu gọi món QR đang chờ xác nhận. Vui lòng xác nhận hoặc hủy trước.',
  QR_ORDER_ALREADY_PROCESSED: 'Yêu cầu gọi món QR này đã được nhân viên khác xử lý.',

  // 4. Thực đơn, Danh mục, Công thức & Excel
  CATEGORY_NOT_FOUND: 'Không tìm thấy danh mục món yêu cầu.',
  MENU_ITEM_NOT_FOUND: 'Không tìm thấy món yêu cầu.',
  MENU_ITEM_IMAGE_NOT_FOUND: 'Không tìm thấy hình ảnh của món.',
  RECIPE_ITEM_NOT_FOUND: 'Không tìm thấy nguyên vật liệu trong công thức món.',
  CATEGORY_IN_USE: 'Danh mục đang chứa món. Vui lòng chuyển hoặc xóa món trước.',
  MENU_ITEM_IN_USE: 'Món đã phát sinh đơn hàng, không thể xóa. Bạn có thể chọn Ngưng phục vụ.',
  MENU_ITEM_NOT_SELLABLE: 'Món hiện không đủ nguyên vật liệu hoặc đang tạm ngưng phục vụ.',
  MENU_ITEM_UNAVAILABLE: 'Món hiện đang tạm hết hoặc không thể phục vụ.',
  NO_RECIPE: 'Món chưa có công thức định lượng (BOM). Vui lòng thiết lập công thức trước.',
  DUPLICATE_RECIPE_ITEM: 'Nguyên vật liệu này đã có trong công thức của món.',
  INACTIVE_INGREDIENT: 'Nguyên vật liệu đã ngưng sử dụng, không thể thêm vào công thức.',
  INVALID_FILE: 'File tải lên không hợp lệ hoặc bị rỗng.',
  INVALID_FILE_FORMAT: 'Định dạng file không được hỗ trợ. Vui lòng kiểm tra lại.',
  EMPTY_SHEET: 'File Excel không có dữ liệu. Vui lòng kiểm tra lại.',
  EXCEL_PARSE_ERROR: 'Không đọc được nội dung file Excel. Vui lòng dùng đúng file mẫu.',

  // 5. Order & Bếp
  ORDER_NOT_FOUND: 'Không tìm thấy đơn yêu cầu.',
  ORDER_ITEM_NOT_FOUND: 'Không tìm thấy món trong đơn hàng.',
  EMPTY_ORDER_ITEMS: 'Đơn hàng phải có ít nhất một món.',
  EMPTY_ITEMS: 'Danh sách món không được để trống.',
  INVALID_ORDER_STATUS: 'Trạng thái đơn hàng không hợp lệ cho thao tác này.',
  INVALID_ORDER_ITEM: 'Món trong đơn hàng không hợp lệ.',
  INVALID_ITEM_STATUS: 'Chỉ có thể xác nhận hoàn tất cho món đang ở trạng thái sẵn sàng (READY).',
  INVALID_ORDER_ITEM_STATUS: 'Trạng thái món không hợp lệ cho thao tác này.',
  INVALID_ORDER_ITEM_TRANSITION: 'Không thể chuyển trạng thái món theo thao tác này.',
  INVALID_CANCEL_QUANTITY: 'Số lượng hủy không hợp lệ.',
  INVALID_READY_QUANTITY: 'Số lượng báo xong không hợp lệ.',
  INVALID_RETURN_QUANTITY: 'Số lượng trả món không hợp lệ.',
  CANCEL_REASON_REQUIRED: 'Vui lòng nhập lý do hủy món.',
  RETURN_REASON_REQUIRED: 'Vui lòng nhập lý do kiểm đồ trả món.',
  CANCEL_REQUEST_ALREADY_PENDING: 'Món này đang có yêu cầu hủy chờ bếp duyệt.',
  CANCEL_REQUEST_NOT_PENDING: 'Yêu cầu hủy món này đã được bếp xử lý trước đó.',
  RETURN_EXCEEDS_QUANTITY: 'Số lượng trả vượt quá số lượng đã gọi.',
  NOT_DIRECT_SALE: 'Chỉ có thể trả các món bán trực tiếp.',
  ITEM_NOT_COMPLETED: 'Chỉ có thể trả món khi món đã ở trạng thái hoàn tất phục vụ.',
  ITEM_CANCELLED: 'Món này đã được hủy trước đó.',
  STATION_NOT_FOUND: 'Không tìm thấy trạm bếp yêu cầu.',
  DEFAULT_STATION_NOT_FOUND: 'Hệ thống chưa cấu hình trạm bếp mặc định.',
  DUPLICATE_STATION_NAME: 'Tên trạm bếp này đã tồn tại. Vui lòng chọn tên khác.',
  DUPLICATE_STATION_CODE: 'Mã trạm bếp này đã tồn tại. Vui lòng chọn mã khác.',
  DUPLICATE_STATION: 'Tên hoặc mã trạm bếp đã tồn tại trong hệ thống.',
  DEFAULT_STATION_PROTECTED: 'Không thể xóa hoặc ngừng hoạt động trạm bếp mặc định.',
  STATION_INACTIVE: 'Trạm bếp đang ngừng hoạt động, không thể gán món.',
  STATION_HAS_ACTIVE_ORDERS:
    'Trạm bếp đang có món chưa hoàn thành. Vui lòng xử lý xong trước khi ngừng hoạt động.',
  OPTIMISTIC_LOCK_CONFLICT:
    'Thông tin trạm bếp vừa được người khác cập nhật. Vui lòng làm mới trang và thử lại.',

  // 6. Thanh toán, Hóa đơn, Thuế & Khuyến mãi
  BILL_NOT_FOUND: 'Không tìm thấy hóa đơn yêu cầu.',
  PROMOTION_NOT_FOUND: 'Không tìm thấy chương trình khuyến mãi yêu cầu.',
  EXPENSE_NOT_FOUND: 'Không tìm thấy phiếu chi phí yêu cầu.',
  EXPENSE_ALREADY_CANCELLED: 'Phiếu chi phí này đã được hủy trước đó.',
  INVALID_EXPENSE_STATUS_FILTER: 'Bộ lọc trạng thái chi phí không hợp lệ.',
  EXPENSE_CASHIER_DATE_MUST_BE_TODAY: 'Thu ngân chỉ được ghi nhận hoặc chỉnh sửa chi phí cho ngày hôm nay.',
  EXPENSE_EDIT_FORBIDDEN_NOT_CREATOR: 'Bạn chỉ có thể chỉnh sửa khoản chi phí do chính mình tạo.',
  EXPENSE_EDIT_DATE_EXPIRED: 'Thu ngân chỉ được chỉnh sửa khoản chi phí được tạo trong ngày hôm nay.',
  BILL_ALREADY_EXISTS: 'Phiên phục vụ này đã được xuất hóa đơn trước đó.',
  EMPTY_BILL: 'Không thể tạo hóa đơn khi phiên chưa có món hợp lệ.',
  DUPLICATE_SPLIT_ITEM: 'Danh sách tách hóa đơn có món bị trùng lặp.',
  INVALID_SPLIT_QUANTITY: 'Số lượng món cần tách vượt quá số lượng chưa thanh toán.',
  PAYMENT_REQUIRED: 'Vui lòng hoàn tất thanh toán trước khi thực hiện thao tác này.',
  PAYMENT_AMOUNT_MISMATCH: 'Số tiền thanh toán không khớp với tổng tiền hóa đơn.',
  TAX_CATEGORY_NOT_FOUND: 'Không tìm thấy cấu hình thuế yêu cầu.',
  TAX_RATE_ALREADY_EXISTS: 'Mức thuế này đã tồn tại trong hệ thống.',
  INVALID_TAX_RATE: 'Mức thuế suất không hợp lệ.',
  PROMOTION_CODE_ALREADY_EXISTS: 'Mã khuyến mãi này đã tồn tại trong hệ thống.',
  INVALID_DISCOUNT_PERCENT: 'Phần trăm giảm giá phải nằm trong khoảng từ 0% đến 100%.',
  INVALID_DATE_RANGE: 'Ngày kết thúc không được trước ngày bắt đầu.',
  INVALID_PROMOTION_CODE: 'Mã khuyến mãi không tồn tại hoặc không hợp lệ.',
  PROMOTION_INACTIVE: 'Mã khuyến mãi đã bị tạm ngưng.',
  PROMOTION_NOT_STARTED: 'Mã khuyến mãi chưa đến ngày bắt đầu áp dụng.',
  PROMOTION_EXPIRED: 'Mã khuyến mãi đã hết hạn sử dụng.',
  PROMOTION_MAX_USES_REACHED: 'Mã khuyến mãi đã hết lượt sử dụng.',

  // 7. Kho & Nhập hàng
  INGREDIENT_NOT_FOUND: 'Không tìm thấy nguyên vật liệu yêu cầu.',
  INVENTORY_CHECK_NOT_FOUND: 'Không tìm thấy phiếu kiểm kho yêu cầu.',
  PURCHASE_NOT_FOUND: 'Không tìm thấy phiếu nhập hàng yêu cầu.',
  PURCHASE_ITEM_NOT_FOUND: 'Không tìm thấy dòng nguyên vật liệu trong phiếu nhập hàng.',
  PURCHASE_ALREADY_CANCELLED: 'Phiếu nhập hàng này đã được hủy trước đó.',
  PURCHASE_STAFF_DATE_MUST_BE_TODAY: 'Nhân viên kho chỉ được tạo phiếu nhập hàng cho ngày hôm nay.',
  INSUFFICIENT_STOCK: 'Nguyên vật liệu trong kho không đủ để đáp ứng yêu cầu.',
  INGREDIENT_IN_USE: 'Nguyên vật liệu đang được sử dụng trong công thức món, không thể tắt.',
  INGREDIENT_INACTIVE: 'Nguyên vật liệu đang tạm ngưng sử dụng.',
  DUPLICATE_INGREDIENT_NAME: 'Tên nguyên vật liệu này đã tồn tại.',
  INVALID_MINIMUM_STOCK: 'Mức tồn kho tối thiểu không hợp lệ.',
  INVALID_QUANTITY: 'Số lượng phải lớn hơn 0.',
  INVALID_REQUEST_PARAMETER: 'Tham số truy vấn không đúng định dạng. Vui lòng kiểm tra lại.',

  // 8. Bán thành phẩm (Preparation) & Phiếu chế biến
  INVALID_EXPECTED_YIELD: 'Sản lượng dự kiến mỗi lần chế biến của bán thành phẩm phải lớn hơn 0.',
  PREPARATION_EXCEL_IMPORT_NOT_SUPPORTED:
    'Không hỗ trợ nhập bán thành phẩm qua Excel, vui lòng tạo kèm công thức trên giao diện.',
  PREPARATION_CANNOT_BE_PURCHASED:
    'Bán thành phẩm không thể nhập mua trực tiếp, vui lòng tạo phiếu chế biến.',
  NOT_A_PREPARATION: 'Mặt hàng được chọn không phải là bán thành phẩm.',
  INACTIVE_PREPARATION: 'Bán thành phẩm đang tạm ngưng sử dụng.',
  EMPTY_PREPARATION_RECIPE: 'Công thức bán thành phẩm phải có ít nhất một nguyên liệu.',
  CYCLIC_PREPARATION_RECIPE: 'Công thức bán thành phẩm không được tham chiếu vòng lặp.',
  NO_PREPARATION_RECIPE: 'Bán thành phẩm chưa được thiết lập công thức chế biến.',
  PRODUCTION_BATCH_NOT_FOUND: 'Không tìm thấy phiếu chế biến yêu cầu.',
  INVALID_BATCH_INPUT_QUANTITY: 'Số lượng nguyên liệu đầu vào phải lớn hơn 0.',
  EMPTY_BATCH_INPUTS: 'Danh sách nguyên liệu đầu vào của phiếu không được để trống.',
  INGREDIENT_NOT_IN_RECIPE: 'Không được tự ý thêm nguyên liệu ngoài công thức vào phiếu chế biến.',
  DUPLICATE_BATCH_INPUT: 'Nguyên liệu đầu vào trong phiếu chế biến bị trùng lặp.',
  MISSING_RECIPE_INPUTS: 'Phiếu chế biến phải bao gồm đầy đủ tất cả nguyên liệu trong công thức.',
  BATCH_NOT_MODIFIABLE: 'Chỉ có thể chỉnh sửa phiếu chế biến đang ở trạng thái Đang chế biến.',
  BATCH_NOT_CANCELLABLE: 'Chỉ có thể hủy phiếu chế biến đang ở trạng thái Đang chế biến.',
  BATCH_ALREADY_COMPLETED: 'Phiếu chế biến này đã được xác nhận hoàn thành trước đó.',
  BATCH_CANCELLED: 'Không thể hoàn thành phiếu chế biến đã bị hủy.',
  INVALID_TARGET_YIELD: 'Số lượng bán thành phẩm muốn chế biến phải lớn hơn 0.',
  INTEGER_YIELD_REQUIRED: 'Đơn vị đếm của bán thành phẩm bắt buộc phải nhập số nguyên (>= 1).',
  INPUT_QUANTITY_TOO_SMALL:
    'Số lượng thành phẩm quá nhỏ khiến lượng nguyên liệu tính được bị làm tròn về 0.',
}

const PATTERN_TRANSLATIONS: Array<[RegExp, string]> = [
  [/invalid username or password|bad credentials/i, 'Tên đăng nhập hoặc mật khẩu không đúng.'],
  [/account is inactive/i, 'Tài khoản đã bị khóa hoặc tạm ngưng hoạt động.'],
  [/session has expired|session has been revoked|refresh token is required/i, 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'],
  [/cannot deactivate your own account/i, 'Bạn không thể tự khóa tài khoản của chính mình.'],
  [/cannot delete your own account/i, 'Bạn không thể tự xóa tài khoản của chính mình.'],
  [/already linked to user|already assigned/i, 'Bàn ăn này đã được liên kết với một tài khoản máy tính bảng khác.'],
  [/email is already in use|duplicate_email/i, 'Địa chỉ email này đã được sử dụng bởi tài khoản khác.'],
  [/username is already taken|duplicate_username/i, 'Tên đăng nhập này đã tồn tại trong hệ thống.'],
  [/table id is required/i, 'Bắt buộc phải chọn một bàn ăn cho máy tính bảng.'],
  [/cannot link account to an inactive table/i, 'Không thể liên kết tài khoản với bàn đang ngưng hoạt động.'],
  [/staff accounts cannot be linked to a table/i, 'Tài khoản nhân viên không được liên kết với bàn ăn.'],
  [/password must be at least|password length/i, 'Mật khẩu phải có độ dài tối thiểu 6 ký tự.'],
  [/full name cannot be blank/i, 'Họ và tên không được để trống.'],
  [/email must be valid/i, 'Địa chỉ email không đúng định dạng.'],
  [/startdate cannot be after enddate/i, 'Ngày kết thúc không được trước ngày bắt đầu.'],
  [/access is denied|forbidden|is not permitted|cannot .* order|only .* can /i, 'Bạn không có quyền thực hiện thao tác này.'],
  [/unauthorized|authentication required/i, 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'],
  [/must not be blank|must not be empty|must not be null|cannot be blank|cannot be empty|cannot be null|is required/i, 'Vui lòng nhập đầy đủ thông tin bắt buộc.'],
  [/reason must not exceed 500/i, 'Lý do không được vượt quá 500 ký tự.'],
  [/reason must not exceed/i, 'Lý do không được vượt quá 1000 ký tự.'],
  [/cancel reason cannot exceed/i, 'Lý do hủy không được vượt quá 1000 ký tự.'],
  [/note (?:must not|cannot) exceed 500/i, 'Ghi chú không được vượt quá 500 ký tự.'],
  [/note (?:must not|cannot) exceed/i, 'Ghi chú không được vượt quá 1000 ký tự.'],
  [/description (?:must not|cannot) exceed/i, 'Mô tả không được vượt quá 1000 ký tự.'],
  [/must not exceed|cannot exceed/i, 'Dữ liệu nhập vào vượt quá độ dài cho phép.'],
  [/must be positive|must be greater than 0/i, 'Giá trị nhập vào phải lớn hơn 0.'],
  [/must be at least|must be >=|greater than or equal to/i, 'Giá trị nhập vào không hợp lệ.'],
  [/network error|failed to fetch|timeout/i, 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại đường truyền mạng.'],
  [/unexpected internal server error/i, SYSTEM_ERROR_MESSAGE],
]

function hasVietnameseDiacritics(text: string): boolean {
  return /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
    text
  )
}

function looksTechnical(text: string): boolean {
  return /with id:|exception|constraint|sql|stack|request failed with status code|missing required parameter|invalid parameter format/i.test(
    text
  )
}

export function getHttpStatusFallback(status?: number): string {
  if (!status) return 'Không thể kết nối đến máy chủ. Vui lòng thử lại.'
  if (status === 400) return 'Dữ liệu gửi lên chưa hợp lệ. Vui lòng kiểm tra lại.'
  if (status === 401) return 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.'
  if (status === 403) return 'Bạn không có quyền thực hiện hành động này.'
  if (status === 404) return 'Không tìm thấy dữ liệu yêu cầu.'
  if (status === 409) return 'Dữ liệu đang có xung đột. Vui lòng kiểm tra lại.'
  if (status >= 500) return SYSTEM_ERROR_MESSAGE
  return 'Có lỗi xảy ra. Vui lòng thử lại sau.'
}

function translateRawMessage(message: string, status?: number): string {
  const trimmed = message.trim()
  if (!trimmed) return getHttpStatusFallback(status)

  for (const [pattern, viText] of PATTERN_TRANSLATIONS) {
    if (pattern.test(trimmed)) {
      return viText
    }
  }

  // Giữ lại thông báo tiếng Việt có ngữ cảnh (ví dụ lỗi từng dòng Excel) nếu không chứa lỗi kỹ thuật
  if (hasVietnameseDiacritics(trimmed) && !looksTechnical(trimmed)) {
    return trimmed
  }

  // Không để lọt message tiếng Anh/kỹ thuật nguyên văn từ BE lên UI
  return getHttpStatusFallback(status)
}

function extractUniqueNames(items?: Array<{ name?: string }>): string[] {
  return Array.from(
    new Set(
      (items ?? [])
        .map((item) => item.name?.trim())
        .filter((name): name is string => Boolean(name))
    )
  )
}

export function resolveApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status
    if (status && status >= 500) {
      return SYSTEM_ERROR_MESSAGE
    }

    const responseData = error.response?.data as
      | { message?: string; error?: { code?: string; details?: unknown } }
      | undefined
    const errorCode = responseData?.error?.code
    const errorDetails = responseData?.error?.details
    const rawMessage = responseData?.message

    if (errorCode && SYSTEM_ERROR_CODES.has(errorCode)) {
      return SYSTEM_ERROR_MESSAGE
    }

    if (errorCode === 'VALIDATION_ERROR' && errorDetails && typeof errorDetails === 'object') {
      const firstDetail = Object.values(errorDetails as Record<string, unknown>).find(
        (val): val is string => typeof val === 'string' && val.trim().length > 0
      )
      if (firstDetail) {
        return translateRawMessage(firstDetail, status ?? 400)
      }
    }

    if (errorCode === 'UNAUTHORIZED' && rawMessage) {
      return translateRawMessage(rawMessage, status ?? 401)
    }

    if (errorCode === 'INSUFFICIENT_STOCK' && errorDetails && typeof errorDetails === 'object') {
      const details = errorDetails as {
        affectedMenuItems?: Array<{ name?: string }>
        insufficientIngredients?: Array<{ name?: string }>
      }
      const dishNames = extractUniqueNames(details.affectedMenuItems)

      if (dishNames.length > 0) {
        return `Không đủ nguyên liệu cho món: ${dishNames.join(', ')}.`
      }

      const ingNames = extractUniqueNames(details.insufficientIngredients)

      if (ingNames.length > 0) {
        return `Không đủ nguyên liệu trong kho: ${ingNames.join(', ')}.`
      }
    }

    if (errorCode === 'INGREDIENT_INACTIVE' && errorDetails && typeof errorDetails === 'object') {
      const details = errorDetails as {
        inactiveIngredients?: Array<{ name?: string }>
      }
      const ingNames = extractUniqueNames(details.inactiveIngredients)

      if (ingNames.length > 0) {
        return `Nguyên vật liệu đang tạm ngưng sử dụng: ${ingNames.join(', ')}.`
      }
    }

    if (
      (errorCode === 'NO_RECIPE' ||
        errorCode === 'MENU_ITEM_UNAVAILABLE' ||
        errorCode === 'MENU_ITEM_NOT_SELLABLE') &&
      errorDetails &&
      typeof errorDetails === 'object'
    ) {
      const itemName = (errorDetails as { name?: string }).name?.trim()
      if (itemName) {
        if (errorCode === 'NO_RECIPE') {
          return `Món "${itemName}" chưa có công thức định lượng (BOM). Vui lòng thiết lập công thức trước.`
        }
        if (errorCode === 'MENU_ITEM_UNAVAILABLE') {
          return `Món "${itemName}" hiện đang tạm hết hoặc không thể phục vụ.`
        }
        return `Món "${itemName}" hiện không đủ nguyên vật liệu hoặc đang tạm ngưng phục vụ.`
      }
    }

    if (errorCode && ERROR_CODE_MESSAGES[errorCode]) {
      return ERROR_CODE_MESSAGES[errorCode]
    }

    if (rawMessage) {
      return translateRawMessage(rawMessage, status)
    }

    if (status) {
      return getHttpStatusFallback(status)
    }

    return translateRawMessage(error.message || '', undefined)
  }

  if (error instanceof Error) {
    return translateRawMessage(error.message, undefined)
  }

  return SYSTEM_ERROR_MESSAGE
}

export function getApiErrorCode(error: unknown): string | undefined {
  if (!axios.isAxiosError(error)) return undefined
  const responseData = error.response?.data as
    | { errorCode?: string; code?: string; error?: { code?: string } }
    | undefined
  return responseData?.error?.code || responseData?.errorCode || responseData?.code
}

const MENU_REFRESH_ERROR_CODES = new Set<string>([
  'NO_RECIPE',
  'MENU_ITEM_UNAVAILABLE',
  'MENU_ITEM_NOT_SELLABLE',
  'MENU_ITEM_NOT_FOUND',
  'INSUFFICIENT_STOCK',
])

export function shouldRefreshMenuOnOrderError(error: unknown): boolean {
  const code = getApiErrorCode(error)
  return !!code && MENU_REFRESH_ERROR_CODES.has(code)
}
