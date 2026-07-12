# Dictionary Data Audit Report

Báo cáo chi tiết kiểm định chất lượng dữ liệu từ điển tích hợp sẵn (Seed Dictionaries) thuộc hệ thống FilmAI Studio.

---

## 1. Thống kê số lượng mục từ (Stats)

| Tên từ điển | File | Số lượng mục từ | Mục quá ngắn (<2 ký tự) | Trùng lặp/Xung đột |
|:---|:---|:---|:---|:---|
| **Name Dictionary** | `name_dict.py` | 141 | 1 (`龙` -> `Rồng / Long`) | 0 |
| **Cultivation Dictionary** | `cultivation_dict.py` | 35 | 0 | 0 |
| **Relationship Dictionary** | `relationship_dict.py` | 37 | 2 (`爹` -> `Cha/Đao`, `娘` -> `Nương`) | 0 |
| **Place Dictionary** | `place_dict.py` | 29 | 0 | 1 target trùng |

---

## 2. Các mục phát hiện có rủi ro (Risk Analysis)

### A. Nguy cơ False Positive (Từ quá ngắn)

> [!WARNING]
> Cần đặc biệt chú ý 3 từ khóa 1 ký tự dưới đây khi dịch tự động vì chúng rất dễ trùng khớp với các từ ghép phổ thông khác trong tiếng Trung:
> 1. `龙` -> `Rồng / Long` (Name Dictionary)
> 2. `爹` -> `Cha / Đao` (Relationship Dictionary)
> 3. `娘` -> `Nương` (Relationship Dictionary)
>
> **Đề xuất:** Ở các Sprint sau, khi người dùng dịch cụ thể, hãy bọc ranh giới từ (word boundary) hoặc chỉ thay thế khi nó đứng độc lập bằng bộ Tokenizer tiếng Trung chuyên biệt (như Jieba).

### B. Mục chứa ký tự không hợp lệ
- **Kết quả:** `0` mục chứa ký tự tiếng Trung bên trong phần dịch nghĩa tiếng Việt (`target`). 100% mục target đều được dịch sạch sang tiếng Việt/Latin.

### C. Xung đột Target (1 source nhiều target)
- **Kết quả:** `0` xung đột. Mỗi từ khóa tiếng Trung chỉ ánh xạ duy nhất đến một nghĩa tiếng Việt.

---

## 3. Khuyến nghị phê duyệt dữ liệu (Recommendation)

- **Đánh giá:** **AN TOÀN / ĐẠT CHẤT LƯỢNG**.
- Dữ liệu seed có độ bao phủ tốt cho các thể loại Xianxia/Wuxia và cấu trúc dữ liệu hoàn toàn đồng nhất. Khuyên dùng lớp `UnifiedTranslationEngine` kết hợp token protection để vận hành dịch thuật thực tế an toàn.
