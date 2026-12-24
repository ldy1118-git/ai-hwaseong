#!/usr/bin/env python3
"""지원대상 문장을 규칙이 맞게 읽는지 확인한다. 네트워크 없이 돈다.

    python3 scripts/test_notice_rules.py

여기 문장은 실제 공고의 지원대상을 그대로 옮긴 것이다. 한 번씩 틀리게
판정한 적이 있는 것들이라, extract.py 의 규칙을 고친 뒤에는 꼭 돌릴 것.
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "policy_data"), str(ROOT / "backend")]

from extract import decide_eligibility  # noqa: E402
from matching import match_policy  # noqa: E402

OWNER = {"age": 45, "region": "화성시", "business_status": "운영중", "category": "음식점",
         "business_period_months": 24, "entity_type": "개인"}
CAFE_CORP = {**OWNER, "category": "카페", "entity_type": "법인"}
RETAIL = {**OWNER, "category": "소매업"}
NEW_SHOP = {**OWNER, "business_period_months": 5}
FOUNDER = {**OWNER, "business_status": "예비창업자", "business_period_months": ""}

SOSANG = "「소상공인기본법」 제2조에 따른 소상공인"

# (제목, 지원대상, 첨부에서 읽은 조건, 프로필, 나와야 하는 판정)
CASES = [
    # 다른 시·군만 받는 사업이 음식점 사장님 1위로 떴다
    ("[경기] 음식점 미세먼지ㆍ악취 방지시설 설치 지원사업",
     "공고일 기준 사업대상 지역(의정부시, 구리시)에 소재한 미세먼지ㆍ악취 배출 음식점", {}, OWNER, "대상아님"),
    # 서점만 받는 사업
    ("[경기] 화성시 지역서점 인증(갱신) 신청 접수 공고",
     "화성시 관내에서 사업자등록증 상 “소매 서적업”으로 등록되어 있고 도서 판매를 주종으로 하며, "
     "불특정 다수를 대상으로 1년 이상 영업을 지속하는 서점", {}, OWNER, "대상아님"),
    ("[경기] 화성시 지역서점 인증(갱신) 신청 접수 공고",
     "화성시 관내에서 사업자등록증 상 “소매 서적업”으로 등록되어 있는 서점", {}, RETAIL, "확인필요"),
    # 프로필로 알 수 없는 조건은 다른 규칙이 걸려도 확인필요로 남아야 한다
    ("소상공인 고용보험료 지원사업", "'자영업자 고용보험'에 가입한 소상공인(사업주)", {}, OWNER, "확인필요"),
    ("립스(LIPS) 프로그램", "중기부가 지정한 운영사로부터 先투자받은 유망 소상공인(업력 1년이상)", {}, OWNER, "확인필요"),
    ("백년소상공인 위생컨설팅", "식품안심업소 대상 업종을 영위하는 백년소상공인",
     {"business_status": ["운영중"]}, OWNER, "확인필요"),
    ("일ㆍ생활 균형 컨설팅", "경기도에 소재지를 둔 상시근로자 10인 이상 중소기업", {}, OWNER, "확인필요"),
    # 소상공인이면 다 되는 사업은 신청가능이어야 한다
    ("스마트상점 기술보급사업", SOSANG + "으로, 신청일 현재 정상적으로 영업 중인 점포 "
     "※ 중소기업현황정보시스템(sminfo.mss.go.kr)에서 소상공인확인서 발급 가능한 점포", {}, OWNER, "신청가능"),
    ("스마트상점 기술보급사업", SOSANG + "으로, 신청일 현재 정상적으로 영업 중인 점포",
     {"business_status": ["예비창업자", "운영중"]}, FOUNDER, "대상아님"),
    ("소상공인 무료 법률ㆍ세무ㆍ노무 간편상담", "소상공인이라면 누구나", {}, CAFE_CORP, "신청가능"),
    ("화성시 소상공인 자금지원사업",
     "「소상공인 보호 및 지원에 관한 법률」에 따른 소상공인 중 화성시 관내에 사업장을 두고, 사업자등록증 상 "
     "개업일 및 사업자등록일부터 2개월 이상 경과한 사업자로서 신청일 현재 사업 중인 자", {}, OWNER, "신청가능"),
    # 「개인사업자 포함」은 개인만 받는다는 뜻이 아니다
    ("해외 상표 무단선점 심층조사", "국내 사업자로 등록된 기업으로 피해가 예상되는 중소(개인사업자 포함)ㆍ중견기업",
     {}, CAFE_CORP, "확인필요"),
    ("소상공인(개인사업자) 비즈플러스카드",
     "NCB 595점 ~ 964점이고, 업력이 6개월 이상이며, 매출액 기준을 충족하는 개인사업자(소상공인)",
     {}, CAFE_CORP, "대상아님"),
    ("[경기] 화성시 창업기업 CES 탐방단",
     "본사가 화성특례시에 소재한 기술창업기업 - 사업체를 보유하고 있는 사업자(개인 또는 법인) - 창업일은 "
     "개인사업자의 경우 사업개시일, 법인기업의 경우 회사성립연월일을 기준", {}, CAFE_CORP, "확인필요"),
    # 「사업자등록일로부터 1년 이상」
    ("[경기] 화성시 중소기업 특례보증",
     "「중소기업기본법」제2조에 따른 중소기업으로, 사업자등록일로부터 1년 이상 경과한 관내 중소기업",
     {}, NEW_SHOP, "대상아님"),
    # 채용할 청년의 나이를 사장님 나이로 읽었다
    ("[경기] 화성시 청년일자리도약장려금", "만 15-34세 취업애로청년을 정규직으로 신규 채용한 기업",
     {"min_age": 15, "max_age": 34}, OWNER, "확인필요"),
]


def main() -> int:
    wrong = 0
    for title, target, attached, profile, want in CASES:
        eligibility, _ = decide_eligibility(title, target, dict(attached))
        policy = {"notice_id": "TEST", "title": title, "eligibility": eligibility,
                  "summary": f"설명 ☞ {target} ☞ 지원내용"}
        got = match_policy(policy, profile)["overall_status"]
        if got != want:
            wrong += 1
            print(f"✗ {title}\n    나온 판정 {got} · 맞는 판정 {want}\n    읽은 조건 {eligibility}")
    # 1억 400만원에서 400만원을 버리면 매출 1억 200만원인 가게가 빠진다
    revenue, _ = decide_eligibility("바우처", "'25년 연 매출액 0원 초과 1억 400만원 미만이며, 영업중인 소상공인", {})
    if revenue.get("max_annual_revenue_krw") != 104_000_000:
        wrong += 1
        print(f"✗ 매출 상한 {revenue.get('max_annual_revenue_krw')}")
    # 지원대상을 모르는 공고에서 「충족」이라고 하면서 확인하라고 하면 안 된다
    unknown = match_policy({"notice_id": "TEST", "title": "화성시 지원사업 공고", "eligibility": {}, "summary": "설명만 있는 공고"}, OWNER)
    mixed = [row["detail"] for row in unknown["condition_results"]
             if row["status"] == "충족" and "확인해주세요" in row["detail"]]
    if mixed:
        wrong += 1
        print(f"✗ 충족인데 확인하라는 문구 {mixed}")
    print(f"{len(CASES) + 2}가지 중 틀린 것 {wrong}가지")
    return 1 if wrong else 0


if __name__ == "__main__":
    raise SystemExit(main())
