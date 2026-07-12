"""
Cultivation Dictionary — Chinese to Vietnamese
Common Xianxia cultivation realms, techniques, pills, and spiritual objects.
"""
from typing import Dict, List, Optional

# Cultivation Realms (Cảnh giới tu tiên)
REALMS: Dict[str, str] = {
    "练气": "Luyện Khí",
    "筑基": "Trúc Cơ",
    "金丹": "Kim Đan",
    "元婴": "Nguyên Anh",
    "化神": "Hóa Thần",
    "炼虚": "Luyện Hư",
    "合体": "Hợp Thể",
    "大乘": "Đại Thừa",
    "渡劫": "Độ Kiếp",
    "地仙": "Địa Tiên",
    "天仙": "Thiên Tiên",
    "金仙": "Kim Tiên",
    "大罗金仙": "Đại La Kim Tiên",
    "仙帝": "Tiên Đế",
    "至尊": "Chí Tôn",
    "主宰": "Chủ Tể",
}

# Techniques & Magic (Công pháp & Thần thông)
TECHNIQUES: Dict[str, str] = {
    "御剑术": "Ngự Kiếm Thuật",
    "九天雷劫": "Cửu Thiên Lôi Kiếp",
    "搜魂术": "Sưu Hồn Thuật",
    "夺舍": "Đoạt Xá",
    "三昧真火": "Tam Muội Chân Hỏa",
    "八九玄功": "Bát Cửu Huyền Công",
    "天罡三十六变": "Thiên Cang Tam Thập Lục Biến",
    "地煞七十二变": "Địa Sát Thất Thập Nhị Biến",
    "缩地成寸": "Súc Địa Thành Thốn",
    "太极剑法": "Thái Cực Kiếm Pháp",
}

# Spiritual Items & Pills (Linh dược & Đan dược)
ITEMS: Dict[str, str] = {
    "筑基丹": "Trúc Cơ Đan",
    "洗髓丹": "Tẩy Tủy Đan",
    "九转金丹": "Cửu Chuyển Kim Đan",
    "灵石": "Linh Thạch",
    "仙丹": "Tiên Đan",
    "天材地宝": "Thiên Tài Địa Bảo",
    "万年人参": "Vạn Năm Nhân Sâm",
    "蟠桃": "Bàn Đào",
    "九叶重楼": "Cửu Diệp Trọng Lâu",
}

ALL_CULTIVATION: Dict[str, str] = {
    **REALMS,
    **TECHNIQUES,
    **ITEMS,
}


def lookup_cultivation(text: str) -> Optional[str]:
    """Look up a cultivation term and return its Vietnamese translation."""
    return ALL_CULTIVATION.get(text.strip())


def apply_cultivation_dict(text: str) -> str:
    """Replace cultivation terms in text with Vietnamese translations."""
    result = text
    # Sort keys by length descending to match longest terms first
    for cn, vi in sorted(ALL_CULTIVATION.items(), key=lambda x: len(x[0]), reverse=True):
        result = result.replace(cn, vi)
    return result
