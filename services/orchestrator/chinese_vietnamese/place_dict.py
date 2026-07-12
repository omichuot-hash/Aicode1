"""
Place Dictionary — Chinese to Vietnamese
Xianxia/Wuxia realms, mountain sects, palace gates, and geographic locations.
"""
from typing import Dict, List, Optional

PLACES: Dict[str, str] = {
    # Realms & Realms of Existence
    "天界": "Thiên Giới",
    "仙界": "Tiên Giới",
    "神界": "Thần Giới",
    "凡界": "Phàm Giới",
    "人界": "Nhân Giới",
    "冥界": "Minh Giới",
    "魔界": "Ma Giới",
    "妖界": "Yêu Giới",
    "修真界": "Tu Chân Giới",
    
    # Mountain Sects & Specific Locations
    "崑崙山": "Côn Lôn Sơn",
    "昆仑山": "Côn Lôn Sơn",
    "泰山": "Thái Sơn",
    "华山": "Hoa Sơn",
    "嵩山": "Tung Sơn",
    "恒山": "Hằng Sơn",
    "衡山": "Hoành Sơn",
    "少室山": "Thiếu Thất Sơn",
    "武当山": "Võ Đang Sơn",
    "黑木崖": "Hắc Mộc Nhai",
    "桃花岛": "Đào Hoa Đảo",
    "光明顶": "Quang Minh Đỉnh",
    "聚贤庄": "Tụ Hiền Trang",
    "琅琊阁": "Lang Nha Các",
    
    # Palace Gates & Temples
    "大明宫": "Đại Minh Cung",
    "紫禁城": "Tử Cấm Thành",
    "午门": "Ngọ Môn",
    "玄武门": "Huyền Vũ Môn",
    "兰若寺": "Lan Nhược Tự",
    "金銮殿": "Kim Loan Điện",
}


def lookup_place(text: str) -> Optional[str]:
    """Look up a place name and return its Vietnamese translation."""
    return PLACES.get(text.strip())


def apply_place_dict(text: str) -> str:
    """Replace place names in text with Vietnamese translations."""
    result = text
    # Sort keys by length descending to match longest terms first
    for cn, vi in sorted(PLACES.items(), key=lambda x: len(x[0]), reverse=True):
        result = result.replace(cn, vi)
    return result
