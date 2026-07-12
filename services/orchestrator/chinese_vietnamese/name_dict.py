"""
Name Dictionary — Chinese to Vietnamese
Xianxia, Wuxia, and Modern Chinese novel character names.
Organized by gender, series, and category for structured lookup.
"""
from typing import Dict, List, Optional

# ─────────────────────────────────────────────────────────────────
# MALE CHARACTER NAMES (Xianxia / Tu Tiên)
# ─────────────────────────────────────────────────────────────────
MALE_XIANXIA: Dict[str, str] = {
    "苏辰": "Tô Thần",
    "叶凡": "Diệp Phàm",
    "林风": "Lâm Phong",
    "萧炎": "Tiêu Viêm",
    "杨开": "Dương Khai",
    "林动": "Lâm Động",
    "陈长生": "Trần Trường Sinh",
    "宁缺": "Ninh Khuyết",
    "李七夜": "Lý Thất Dạ",
    "武庚": "Vũ Canh",
    "苏铭": "Tô Minh",
    "白小纯": "Bạch Tiểu Thuần",
    "林天": "Lâm Thiên",
    "陈元": "Trần Nguyên",
    "吴明": "Ngô Minh",
    "李浩": "Lý Hạo",
    "张三丰": "Trương Tam Phong",
    "张无忌": "Trương Vô Kỵ",
    "令狐冲": "Lệnh Hồ Xung",
    "杨过": "Dương Quá",
    "郭靖": "Quách Tĩnh",
    "韦小宝": "Vi Tiểu Bảo",
    "段誉": "Đoàn Dự",
    "乔峰": "Kiều Phong",
    "萧峰": "Tiêu Phong",
    "石破天": "Thạch Phá Thiên",
    "陈近南": "Trần Cận Nam",
    "曹正淳": "Tào Chánh Thuần",
    "金轮法王": "Kim Luân Pháp Vương",
    "王重阳": "Vương Trùng Dương",
    "林平之": "Lâm Bình Chi",
    "东方不败": "Đông Phương Bất Bại",
    "岳不群": "Nhạc Bất Quần",
    "左冷禅": "Tả Lãnh Thiền",
    "任我行": "Nhậm Ngã Hành",
    "向问天": "Hướng Vấn Thiên",
    "唐三": "Đường Tam",
    "萧战": "Tiêu Chiến",
    "萧薰儿": "Tiêu Huân Nhi",
    "云韵": "Vân Vận",
    "美杜莎": "Medusa",
    "汉枫": "Hán Phong",
    "苏宇": "Tô Vũ",
    "唐舞桐": "Đường Vũ Đồng",
    "霍雨浩": "Hoắc Vũ Hạo",
    "陈天": "Trần Thiên",
    "白泽": "Bạch Trạch",
    "秦风": "Tần Phong",
    "叶辰": "Diệp Thần",
    "李浩": "Lý Hạo",
    "孙悟空": "Tôn Ngộ Không",
    "猪八戒": "Trư Bát Giới",
    "沙悟净": "Sa Ngộ Tịnh",
    "唐僧": "Đường Tăng",
    "牛魔王": "Ngưu Ma Vương",
    "二郎神": "Nhị Lang Thần",
    "玉帝": "Ngọc Hoàng",
    "太白金星": "Thái Bạch Kim Tinh",
    "太上老君": "Thái Thượng Lão Quân",
    "如来佛祖": "Như Lai Phật Tổ",
    "观音菩萨": "Quan Âm Bồ Tát",
}

# ─────────────────────────────────────────────────────────────────
# FEMALE CHARACTER NAMES
# ─────────────────────────────────────────────────────────────────
FEMALE_XIANXIA: Dict[str, str] = {
    "萧薰儿": "Tiêu Huân Nhi",
    "云韵": "Vân Vận",
    "唐舞桐": "Đường Vũ Đồng",
    "韩雪": "Hàn Tuyết",
    "林婉儿": "Lâm Uyển Nhi",
    "赵丽颖": "Triệu Lệ Dĩnh",
    "白雪": "Bạch Tuyết",
    "碧瑶": "Bích Dao",
    "小龙女": "Tiểu Long Nữ",
    "黄蓉": "Hoàng Dung",
    "阿朱": "A Châu",
    "阿碧": "A Bích",
    "王语嫣": "Vương Ngữ Yên",
    "赵敏": "Triệu Mẫn",
    "周芷若": "Chu Chi Nhược",
    "殷素素": "Ân Tố Tố",
    "任盈盈": "Nhậm Doanh Doanh",
    "岳灵珊": "Nhạc Linh San",
    "蓝凤凰": "Lam Phụng Hoàng",
    "美杜莎": "Medusa",
    "小医仙": "Tiểu Y Tiên",
    "商毒": "Thương Độc",
    "海波东": "Hải Ba Đông",
    "雪月": "Tuyết Nguyệt",
    "冰皇": "Băng Hoàng",
    "凌浩": "Lăng Hạo",
    "灵儿": "Linh Nhi",
    "容若": "Dung Nhược",
    "忆如": "Ức Như",
}

# ─────────────────────────────────────────────────────────────────
# SECT / ORGANIZATION NAMES
# ─────────────────────────────────────────────────────────────────
SECT_NAMES: Dict[str, str] = {
    "天宗": "Thiên Tông",
    "人宗": "Nhân Tông",
    "魔宗": "Ma Tông",
    "剑宗": "Kiếm Tông",
    "丹宗": "Đan Tông",
    "炼体宗": "Luyện Thể Tông",
    "药宗": "Dược Tông",
    "玄宗": "Huyền Tông",
    "冥宗": "Minh Tông",
    "神宗": "Thần Tông",
    "魂殿": "Hồn Điện",
    "迦南学院": "Ca Nam Học Viện",
    "少林寺": "Thiếu Lâm Tự",
    "武当派": "Võ Đang Phái",
    "峨眉派": "Nga Mi Phái",
    "华山派": "Hoa Sơn Phái",
    "泰山派": "Thái Sơn Phái",
    "嵩山派": "Tung Sơn Phái",
    "恒山派": "Hằng Sơn Phái",
    "衡山派": "Hoành Sơn Phái",
    "明教": "Minh Giáo",
    "丐帮": "Cái Bang",
    "逍遥派": "Tiêu Dao Phái",
    "天龙寺": "Thiên Long Tự",
    "全真教": "Toàn Chân Giáo",
    "古墓派": "Cổ Mộ Phái",
    "日月神教": "Nhật Nguyệt Thần Giáo",
    "五岳剑派": "Ngũ Nhạc Kiếm Phái",
    "萧家": "Tiêu Gia",
    "云岚宗": "Vân Lam Tông",
    "斗气大陆": "Đấu Khí Đại Lục",
    "斗帝": "Đấu Đế",
    "天阶": "Thiên Giai",
    "斗宗": "Đấu Tông",
    "魂兽": "Hồn Thú",
    "魂师": "Hồn Sư",
}

# ─────────────────────────────────────────────────────────────────
# BEAST / SPIRIT NAMES
# ─────────────────────────────────────────────────────────────────
BEAST_NAMES: Dict[str, str] = {
    "龙": "Rồng / Long",
    "凤凰": "Phụng Hoàng",
    "麒麟": "Kỳ Lân",
    "玄武": "Huyền Vũ",
    "白虎": "Bạch Hổ",
    "朱雀": "Chu Tước",
    "青龙": "Thanh Long",
    "九尾妖狐": "Cửu Vĩ Yêu Hồ",
    "蛟龙": "Giao Long",
    "天马": "Thiên Mã",
    "玄鸟": "Huyền Điểu",
    "饕餮": "Thao Thiết",
    "混沌": "Hỗn Độn",
    "毕方": "Tất Phương",
    "应龙": "Ứng Long",
    "烛龙": "Chúc Long",
    "雷兽": "Lôi Thú",
    "冰雪熊": "Băng Tuyết Hùng",
    "黑鳞蛇": "Hắc Lân Xà",
    "火焰鸟": "Hỏa Diễm Điểu",
}

# ─────────────────────────────────────────────────────────────────
# UNIFIED LOOKUP
# ─────────────────────────────────────────────────────────────────
ALL_NAMES: Dict[str, str] = {
    **MALE_XIANXIA,
    **FEMALE_XIANXIA,
    **SECT_NAMES,
    **BEAST_NAMES,
}


def lookup_name(chinese_name: str) -> Optional[str]:
    """Look up a Chinese name and return the Vietnamese equivalent."""
    return ALL_NAMES.get(chinese_name.strip())


def detect_all_names(text: str) -> List[tuple]:
    """
    Scan text for all known Chinese names.
    Returns list of (chinese_name, vietnamese_name) tuples found.
    """
    found = []
    for cn, vi in ALL_NAMES.items():
        if cn in text:
            found.append((cn, vi))
    # Sort by length desc to prefer longer matches first
    found.sort(key=lambda x: len(x[0]), reverse=True)
    return found


def apply_name_dict(text: str) -> str:
    """Replace all known Chinese names with Vietnamese equivalents."""
    result = text
    # Sort by length descending to avoid partial matches
    for cn, vi in sorted(ALL_NAMES.items(), key=lambda x: len(x[0]), reverse=True):
        result = result.replace(cn, vi)
    return result
