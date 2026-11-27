import json
import os
import re
import sys
import pymupdf

PDF_PATH = r"C:\Users\OS\Desktop\Từ vựng N3 từ 2010 đến 2024.pdf"
OUT_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "src", "data", "n3_vocab.json")

TOPICS = [
    ("work", "Công việc & Công sở"),
    ("travel", "Giao thông & Du lịch"),
    ("food", "Ẩm thực & Mua sắm"),
    ("study", "Giáo dục & Học tập"),
    ("health", "Sức khỏe & Cơ thể"),
    ("daily", "Đời sống & Nhà cửa"),
    ("emotion", "Cảm xúc & Con người"),
    ("nature", "Thiên nhiên & Thời tiết"),
    ("society", "Xã hội & Truyền thông"),
    ("action", "Hành động & Biến đổi"),
    ("abstract", "Trạng thái & Phó từ"),
]

# Keyword classification rules (checked against Vietnamese meaning + Hán Việt + Japanese word)
TOPIC_RULES = {
    "work": [
        "công việc", "công ty", "doanh nghiệp", "kinh doanh", "văn phòng", "nhân viên",
        "giám đốc", "trưởng phòng", "hội nghị", "cuộc họp", "công tác", "lương", "tuyển",
        "phỏng vấn", "thư ký", "đồng nghiệp", "khách hàng", "hợp đồng", "quản lý",
        "làm thêm", "bài phát biểu", "chức vụ", "công sở", "hạn chót", "tài liệu",
        "thuyết minh", "bộ phận", "phòng ban", "tài chính", "kế toán", "sản xuất",
        "nghề", "việc làm", "xí nghiệp", "công nghiệp", "thương mại", "báo cáo",
        "hợp tác", "nỗ lực", "kế hoạch", "cạnh tranh", "thành công", "thất bại",
        "trách nhiệm", "nhiệm vụ", "chuyên môn", "kỹ thuật", "sáng kiến", "đầu tư",
        "lợi nhuận", "chi nhánh", "trụ sở", "bận rộn", "tan làm", "đi làm", "nghỉ hưu",
        "thăng chức", "họp", "会社", "仕事", "会議", "営業", "出張", "出勤", "残業",
        "社長", "部長", "課長", "社員", "給料", "面接", "アルバイト", "企業", "資料",
        "締め切り", "職場", "業務", "職業", "就職", "退職", "経験", "能力", "担当",
    ],
    "travel": [
        "du lịch", "tàu", "xe", "ga", "sân bay", "máy bay", "đường", "tắc đường",
        "khách sạn", "hành lý", "hộ chiếu", "vé", "đặt trước", "bản đồ", "hướng dẫn",
        "khởi hành", "xuất phát", "đến nơi", "chuyến", "giao thông", "ngã tư", "đèn đỏ",
        "bến", "cảng", "biển", "núi", "phong cảnh", "chụp ảnh", "ngoại quốc", "nước ngoài",
        "lối ra", "lối vào", "đỗ xe", "lái xe", "công viên", "bảo tàng", "đền", "chùa",
        "hành khách", "phi công", "tiếp viên", "sảnh", "新幹線", "空港", "旅行", "予約",
        "渋滞", "案内", "出発", "到着", "観光", "交通", "道路", "駐車場", "運転",
        "海外", "外国", "パスポート", "ホテル", "切符", "荷物", "地図", "ロビー",
        "駅", "電車", "バス", "自転車", "飛行機", "船",
    ],
    "food": [
        "ăn", "uống", "nấu", "món", "cơm", "thịt", "cá", "rau", "trái cây", "quả",
        "bánh", "nước", "cà phê", "trà", "rượu", "bia", "nhà hàng", "quán", "thực đơn",
        "ngon", "ngọt", "cay", "mặn", "chua", "đắng", "nhạt", "mua", "bán", "giá",
        "giảm giá", "miễn phí", "tiền", "phí", "lệ phí", "cửa hàng", "siêu thị", "chợ",
        "sản phẩm", "hàng hóa", "quà", "tặng", "đặt hàng", "hóa đơn", "thanh toán",
        "tiết kiệm", "chi tiêu", "bữa", "sáng", "trưa", "tối", "bếp", "tủ lạnh",
        "料理", "喫茶店", "レストラン", "飲食店", "甘い", "辛い", "美味", "食事",
        "昼食", "夕食", "朝食", "野菜", "果物", "肉", "魚", "米", "パン", "菓子",
        "コーヒー", "紅茶", "お酒", "牛乳", "塩", "砂糖", "割引", "無料", "料金",
        "商品", "買い物", "スーパー", "コンビニ", "プレゼント", "値段", "財布", "現金",
    ],
    "study": [
        "học", "trường", "lớp", "giáo viên", "thầy", "cô", "sinh viên", "học sinh",
        "thi", "bài kiểm tra", "điểm", "sách", "từ điển", "thư viện", "ngôn ngữ",
        "tiếng nhật", "tiếng anh", "chữ", "kanji", "văn hóa", "nghiên cứu", "khoa học",
        "toán", "lịch sử", "địa lý", "du học", "tốt nghiệp", "nhập học", "bài tập",
        "kiến thức", "hiểu", "luyện tập", "ôn tập", "giải thích", "câu hỏi", "trả lời",
        "ghi chú", "bút", "vở", "giấy", "tạp chí", "báo", "tiểu thuyết", "đọc", "viết",
        "留学", "図書館", "大学", "高校", "中学", "小学校", "学生", "先生", "教師",
        "試験", "テスト", "合格", "卒業", "入学", "勉強", "練習", "復習", "予習",
        "辞書", "数学", "歴史", "科学", "文化", "専門", "知識", "質問", "説明",
    ],
    "health": [
        "sức khỏe", "bệnh", "thuốc", "bác sĩ", "y tá", "bệnh viện", "khám", "đau",
        "sốt", "cảm", "ho", "mệt", "nghỉ ngơi", "ngủ", "giấc ngủ", "cơ thể", "đầu",
        "mắt", "tai", "mũi", "miệng", "răng", "tay", "chân", "lưng", "bụng", "tim",
        "da", "tóc", "máu", "thể thao", "vận động", "chạy", "bơi", "khỏe", "yếu",
        "bị thương", "phẫu thuật", "ăn kiêng", "dinh dưỡng", "hít thở", "tuổi", "già",
        "健康", "薬", "病院", "医者", "病気", "熱", "風邪", "体", "頭", "顔", "目",
        "耳", "鼻", "口", "歯", "手", "足", "お腹", "心", "血", "痛い", "疲れる",
        "眠る", "休む", "運動", "スポーツ", "試合", "優勝", "怪我", "年齢", "若い",
    ],
    "daily": [
        "nhà", "phòng", "cửa", "bàn", "ghế", "giường", "tủ", "đèn", "điều hòa",
        "máy giặt", "tivi", "đồ gia dụng", "quần áo", "áo", "quần", "giày", "mũ",
        "túi", "kính", "đồng hồ", "chìa khóa", "dọn dẹp", "sắp xếp", "giặt", "rửa",
        "tắm", "rác", "hàng xóm", "gia đình", "bố", "mẹ", "anh", "chị", "em", "vợ",
        "chồng", "con", "ông", "bà", "cưới", "sinh hoạt", "hàng ngày", "địa chỉ",
        "thuê nhà", "chuyển nhà", "mở", "đóng", "bật", "tắt", "hỏng", "sửa",
        "家具", "エアコン", "掃除", "洗濯", "整理", "部屋", "玄関", "台所", "住所",
        "引っ越し", "家賃", "家族", "両親", "兄弟", "姉妹", "子供", "結婚", "夫婦",
        "服", "靴", "帽子", "眼鏡", "鍵", "時計", "ゴミ", "壊れる", "直す",
    ],
    "emotion": [
        "cảm giác", "tình cảm", "vui", "buồn", "giận", "lo lắng", "sợ", "ngạc nhiên",
        "hạnh phúc", "thích", "ghét", "yêu", "nhớ", "hy vọng", "kỳ vọng", "tin tưởng",
        "nghi ngờ", "ấn tượng", "chán", "thất vọng", "hài lòng", "xấu hổ", "căng thẳng",
        "thoải mái", "bình tĩnh", "tính cách", "hiền", "tốt bụng", "nghiêm khắc",
        "thông minh", "chăm chỉ", "lười", "giỏi", "kém", "bạn bè", "người yêu",
        "tâm trạng", "nước mắt", "cười", "khóc", "tức", "cảm ơn", "xin lỗi", "khen",
        "気持ち", "心配", "期待", "希望", "印象", "退屈", "驚く", "信じる", "疑う",
        "得意", "苦手", "安心", "緊張", "満足", "不満", "我慢", "恥ずかしい",
        "優しい", "厳しい", "親切", "真面目", "涙", "笑う", "泣く", "怒る", "喜ぶ",
    ],
    "nature": [
        "thiên nhiên", "thời tiết", "mưa", "nắng", "gió", "mây", "tuyết", "sấm",
        "bão", "lạnh", "nóng", "ấm", "mát", "ẩm", "khô", "mùa", "xuân", "hạ", "thu",
        "đông", "hoa", "cây", "cỏ", "rừng", "sông", "hồ", "đất", "đá", "bầu trời",
        "mặt trời", "mặt trăng", "sao", "động vật", "chó", "mèo", "chim", "cá",
        "côn trùng", "môi trường", "ô nhiễm", "tái chế", "tiết kiệm năng lượng",
        "động đất", "thiên tai", "nhiệt độ", "ánh sáng", "bóng tối",
        "季節", "天気", "春", "夏", "秋", "冬", "雲", "雨", "雪", "風", "太陽",
        "月", "星", "空", "海", "川", "山", "森", "木", "花", "桜", "動物", "犬",
        "猫", "鳥", "虫", "環境", "自然", "温度", "気温", "地震", "台風",
    ],
    "society": [
        "xã hội", "chính trị", "kinh tế", "pháp luật", "quy tắc", "luật", "công dân",
        "thành phố", "ủy ban", "chính phủ", "quốc gia", "thế giới", "tin tức", "thông tin",
        "truyền thông", "mạng", "internet", "máy tính", "điện thoại", "email", "tin nhắn",
        "quảng cáo", "khảo sát", "chương trình", "hội trường", "sự kiện", "lễ hội",
        "đại hội", "cuộc thi", "tình nguyện", "an toàn", "nguy hiểm", "tai nạn",
        "tội phạm", "cảnh sát", "cứu hỏa", "ngân hàng", "bưu điện", "văn hóa",
        "社会", "政治", "経済", "法律", "規則", "市民", "市役所", "情報", "広告",
        "アンケート", "会場", "大会", "電話", "メール", "パソコン", "インターネット",
        "テレビ", "ラジオ", "新聞", "危険", "安全", "事故", "事件", "警察", "銀行",
        "郵便局", "世界", "国際", "人口", "歴史", "伝統", "文化",
    ],
}

VERB_INDICATORS = ["る", "う", "く", "ぐ", "す", "つ", "ぬ", "ぶ", "む"]


def clean_cell(val) -> str:
    if val is None:
        return ""
    s = str(val).replace("\r", " ").replace("\n", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def classify_topic(word: str, reading: str, hanviet: str, meaning: str) -> str:
    haystack = f"{meaning.lower()} {hanviet.lower()} {word} {reading}"
    scores = {}
    for topic, keywords in TOPIC_RULES.items():
        score = 0
        for kw in keywords:
            if kw in haystack:
                score += 2 if len(kw) > 3 else 1
        if score > 0:
            scores[topic] = score

    if scores:
        return max(scores.items(), key=lambda x: x[1])[0]

    # Secondary structural heuristics
    if any(k in meaning.lower() for k in ["càng", "rất", "luôn", "thường", "khoảng", "hầu như", "nhất định", "quả nhiên", "bỗng", "tự nhiên", "có lẽ", "chắc chắn", "đột nhiên", "dần dần", "hoàn toàn", "chỉ", "ngay cả", "tất cả"]):
        return "abstract"

    # Verbs in dictionary form ending in u-row kana
    if word and word[-1] in VERB_INDICATORS and not all("\u30a0" <= ch <= "\u30ff" or ch == "ー" for ch in word):
        return "action"

    if any(k in meaning.lower() for k in ["làm ", "đi ", "đến ", "lấy ", "đưa ", "giữ ", "gửi ", "thay ", "đổi ", "tăng ", "giảm ", "chọn ", "quyết ", "bắt đầu", "kết thúc", "tiếp tục", "sử dụng", "tạo "]):
        return "action"

    return "abstract"


def detect_script_type(word: str) -> str:
    if all("\u30a0" <= ch <= "\u30ff" or ch == "ー" for ch in word):
        return "katakana"
    if all("\u3040" <= ch <= "\u309f" or ch == "ー" for ch in word):
        return "hiragana"
    return "kanji"


def main():
    doc = pymupdf.open(PDF_PATH)
    entries = []
    seen_ids = set()

    for page in doc:
        tables = page.find_tables()
        for table in tables.tables:
            for row in table.extract():
                if not row or len(row) != 6:
                    continue
                stt = clean_cell(row[0])
                if not stt.isdigit():
                    continue
                item_id = int(stt)
                if item_id in seen_ids:
                    continue
                seen_ids.add(item_id)

                word = clean_cell(row[1])
                freq_str = clean_cell(row[2])
                freq = int(freq_str) if freq_str.isdigit() else 1
                hanviet = clean_cell(row[3])
                if hanviet == "-":
                    hanviet = ""
                reading = clean_cell(row[4])
                meaning = clean_cell(row[5])

                topic = classify_topic(word, reading, hanviet, meaning)
                script_type = detect_script_type(word)

                entries.append({
                    "id": item_id,
                    "word": word,
                    "frequency": freq,
                    "hanviet": hanviet,
                    "reading": reading,
                    "meaning": meaning,
                    "topic": topic,
                    "scriptType": script_type,
                })

    entries.sort(key=lambda x: x["id"])
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)

    print(f"Extracted {len(entries)} entries -> {OUT_PATH}")
    topic_counts = {}
    for e in entries:
        topic_counts[e["topic"]] = topic_counts.get(e["topic"], 0) + 1
    for t_key, t_label in TOPICS:
        print(f"  {t_key:10s} ({t_label}): {topic_counts.get(t_key, 0)}")

    assert len(entries) == 1653, f"Expected 1653 entries, got {len(entries)}"
    for e in entries:
        assert e["word"] and e["reading"] and e["meaning"], f"Missing field in {e}"


if __name__ == "__main__":
    main()
