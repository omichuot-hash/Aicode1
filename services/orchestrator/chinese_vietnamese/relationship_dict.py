"""
Relationship Dictionary — Chinese to Vietnamese
Wuxia/Xianxia period-accurate family honorifics, titles, and relationship terms.
"""
from typing import Dict, List, Optional

RELATIONSHIPS: Dict[str, str] = {
    # Sect Roles
    "师父": "Sư Phụ",
    "徒儿": "Đồ Nhi",
    "徒弟": "Đồ Đệ",
    "大师兄": "Đại Sư Huynh",
    "二师兄": "Nhị Sư Huynh",
    "师兄": "Sư Huynh",
    "师弟": "Sư Đệ",
    "师姐": "Sư Tỷ",
    "师妹": "Sư Muội",
    "掌门": "Chưởng Môn",
    "长老": "Trưởng Lão",
    "太上长老": "Thái Thượng Trưởng Lão",
    "盟主": "Minh Chủ",
    "护法": "Hộ Pháp",
    "堂主": "Đường Chủ",
    "香主": "Hương Chủ",
    "舵主": "Đà Chủ",
    
    # Family & Honorifics
    "父亲": "Phụ Thân",
    "母亲": "Mẫu Thân",
    "爹": "Cha / Đao",
    "娘": "Nương",
    "兄长": "Huynh Trưởng",
    "二哥": "Nhị Ca",
    "三哥": "Tam Ca",
    "贤弟": "Hiền Đệ",
    "表哥": "Biểu Ca",
    "夫人": "Phu Nhân",
    "娘子": "Nương Tử",
    "相公": "Tướng Công",
    "阁下": "Các Hạ",
    "前辈": "Tiền Bối",
    "晚辈": "Hậu Bối",
    "道友": "Đạo Hữu",
    "陛下": "Bệ Hạ",
    "殿下": "Điện Hạ",
    "爱妃": "Ái Phi",
    "臣妾": "Thần Thiếp",
}


def lookup_relationship(text: str) -> Optional[str]:
    """Look up a relationship term and return its Vietnamese translation."""
    return RELATIONSHIPS.get(text.strip())


def apply_relationship_dict(text: str) -> str:
    """Replace relationship terms in text with Vietnamese translations."""
    result = text
    # Sort keys by length descending to match longest terms first
    for cn, vi in sorted(RELATIONSHIPS.items(), key=lambda x: len(x[0]), reverse=True):
        result = result.replace(cn, vi)
    return result
