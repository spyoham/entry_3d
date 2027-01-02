# 블록표 엑셀: py make-table.py 자료.json 나올파일.xlsx  (자료는 node make-table.mjs 가 만듦, openpyxl 이 있어야 함)
import json, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

data = json.load(open(sys.argv[1], encoding='utf-8'))
wb = Workbook()
BODY, MONO = 'Malgun Gothic', 'D2Coding'
HEAD = PatternFill('solid', fgColor='DCE6F1'); BAND = PatternFill('solid', fgColor='F3F3F3')
thin = Side(style='thin', color='D0D0D0'); BOX = Border(bottom=thin)
def sheet(name, heads, widths, rows, mono=(), intro=None):
    ws = wb.create_sheet(name); at = 1
    if intro:
        ws.cell(1, 1, intro).font = Font(name=BODY, size=10, italic=True, color='555555'); at = 2
    for i, h in enumerate(heads, 1):
        c = ws.cell(at, i, h); c.font = Font(name=BODY, size=10, bold=True); c.fill = HEAD; c.border = BOX; c.alignment = Alignment(vertical='center')
        ws.column_dimensions[get_column_letter(i)].width = widths[i - 1]
    last, band = None, False
    for r, row in enumerate(rows, at + 1):
        if row[0] != last: band, last = not band, row[0]
        for i, v in enumerate(row, 1):
            # (= 로 시작하는 글이 수식이 되지 않게)
            c = ws.cell(r, i); c.value = v
            if isinstance(v, str): c.data_type = 's'
            c.font = Font(name='Consolas' if i in mono else BODY, size=10); c.alignment = Alignment(vertical='top', wrap_text=True); c.border = BOX
            if band and i == 1: c.fill = BAND
    ws.freeze_panes = ws.cell(at + 1, 1); ws.auto_filter.ref = f'A{at}:{get_column_letter(len(heads))}{at + len(rows)}'
    return ws

guide = wb.active; guide.title = '안내'
basic = sheet('블록 표기', ['분류', '일반 모드', '전문 모드', '예 (일반)', '예 (전문)', '초안에서 바뀐 점', 'EntryJS 블록 id'], [11, 52, 48, 50, 44, 46, 30], data['basic'], mono=(2, 3, 4, 5, 7))
sheet('줄임', ['번호', '무엇을', '줄이기 전 (엔트리의 블록 그대로)', '일반 모드', '전문 모드', '작품 21개에서', '규칙'], [6, 22, 52, 46, 42, 22, 60], [
    [1, '쉬지 않고 도는 반복', '<반복 10번>\n  …\n  ?(?(이번 반복 건너뛰기) 가 아니다) 가 될 때까지 기다리기\n</반복>', '<반복 10번 쉬지 않고>\n  …\n</반복>', '<loop 10 fast>\n  …\n</loop>', '5,606번 (12작품)', "반복의 마지막 블록이 이 묘수일 때만. 반복이 프레임을 넘기지 않고 돕니다. 반복 중간에 있으면 '쉬지 않고 이번 반복 건너뛰기' / continue fast"],
    [2, '아니면 만일', '<아니면>\n  <만일 ?(…)>\n  …\n  </만일>\n</만일>', '<아니면 만일 ?(…)>\n  …\n</만일>', '<else if ?(…)>\n  …\n</if>', '2,806번 (20작품)', '아니면 안에 만일 블록 하나만 있을 때. 안쪽 만일에 메모가 붙어 있으면 풀어서 적음'],
    [3, '계산·비교의 안쪽 괄호', '?((((점수) x 2) + 1) >= 10)\n(("점수: " & (점수)) & "점")', '?((점수) x 2 + 1 >= 10)\n("점수: " & (점수) & "점")', '?((점수) * 2 + 1 >= 10)\n"점수: " & (점수) & "점"', '기호 안의 기호 39,405곳 (20작품)', '세기: x / (그리고 // %) → + - → & → 비교 → 그리고 → 또는. 같은 세기는 왼쪽부터. 오른쪽이 먼저인 것, 그리고와 또는이 섞인 것은 괄호를 남김'],
    [4, '자기 값을 바꾸기', '[i] 를 ((i) + 1) 로 정하기\n[순위] 의 3 번째 항목을 (([순위] 의 3 번째 항목) + 1) 로 바꾸기', '(줄이지 않음)', '(i) += 1\n[순위][3] += 1', "변수 6,168줄 (만큼 더하기 블록도 셈) · 리스트 527줄", "전문 모드만. 전역 변수의 += 는 '만큼 더하기' 블록이므로, 정하기 블록으로 더한 것은 (점수) = (점수) + 1 로 남김. -= *= /= 는 정하기 블록"],
    [5, '조사', '[점수] 을(를) 5 (으)로 정하기', '[점수] 를 5 로 정하기', '(없음)', '모든 줄', '적을 때는 앞말의 받침에 맞는 하나. 읽을 때는 을/를/을(를) 어느 것이든, 띄어쓰기도 어떻게 하든 받음'],
    [6, '숫자·각도·색·글자', '(숫자 10) (각도 90) (색 #ff0000) (글자 10)', '10   90°   #ff0000   "10"', '10   90°   #ff0000   "10"', '모든 줄', '숫자 블록과 글자 블록은 다른 블록이라 10 과 "10" 을 구별. 둥근 괄호는 뺌'],
    [7, '함수 부르기', '나누기 (17) 을 (5) 로', '나누기 17 을 5 로', '나누기_을_로(17, 5)', '모든 함수', "일반: 함수 블록에 적힌 모습 그대로. 변수나 다른 블록과 글이 같으면 함수: \"이름\" 17. 전문: 이름의 글자들을 _ 로 이은 것"],
    [8, '자신의 값', '([자신] 의 [x 좌푯값])', '(줄이지 않음)', 'x', '72번 (7작품)', '전문 모드만. 다른 오브젝트는 [여우].x'],
], mono=(3, 4, 5))
sheet('파일 구조', ['어디', '무엇', '일반 모드', '전문 모드', '설명'], [16, 24, 62, 58, 62], [
    ['첫 줄', '모드', '<!CLTYPE EMCL 1.0>', '<!CLTYPE EMCL 1.0 전문>', '초안의 첫 줄에 모드를 더함'],
    ['전체', '순서', '<EMCL> <head> … </head> <함수 …> … <장면 …> … </EMCL>', '<EMCL> <head> … </head> <func …> … <scene …> … </EMCL>', '초안대로 선언부, 함수, 장면 차례'],
    ['<head>', '작품', '작품 "별 줍기" 속도 60', 'work "별 줍기" speed 60', '새로 더함'],
    ['<head>', '변수', '변수 (점수) = 0\n공유 변수 (최고) = 0\n실시간 변수 (접속자) = 0\n슬라이드 변수 (빠르기) = 5 (0 ~ 10)', 'var (점수) = 0\nshared var (최고) = 0\nrealtime var (접속자) = 0\nslide var (빠르기) = 5 (0 ~ 10)', '화면에 보이면 뒤에 보이기 (x, y) / show (x, y)'],
    ['<head>', '리스트', '리스트 [순위] = ["철수", "영희", 3]\n리스트 [지도] = 파일 "자료/지도.txt"', 'list [순위] = ["철수", "영희", 3]\nlist [지도] = file "자료/지도.txt"', '초안은 선언에서만 (순위) 였음. 블록에서 쓰는 [순위] 로 통일. 긴 리스트는 한 줄에 하나씩 적은 파일'],
    ['<head>', '신호, 테이블', '신호 [게임끝]\n테이블 [학생] = 파일 "자료/학생.csv"', 'signal [게임끝]\ntable [학생] = file "자료/학생.csv"', ''],
    ['함수', '머리', '<함수 "나누기" (값1) "을" (값2) "로">\n</함수>', '<func "나누기" (값1) "을" (값2) "로">\n</func>', '이름과 칸이 놓인 차례 그대로. 판단 칸은 ?(이름). 엔트리는 칸의 이름을 기억하지 않아 .ent 에서 오면 값1, 판단1'],
    ['함수', '지역 변수, 결괏값', '지역 변수 (결과), (횟수) = 3\n결괏값 (결과)', 'local (결과), (횟수) = 3\nreturn (결과)', '= 이 없으면 0. 결괏값은 맨 끝에 한 번'],
    ['장면', '오브젝트, 글상자', '<장면 "장면 1">\n  <오브젝트 "여우"> … </오브젝트>\n  <글상자 "점수판"> … </글상자>\n</장면>', '<scene "장면 1">\n  <object "여우"> … </object>\n  <textbox "점수판"> … </textbox>\n</scene>', '앞에 있는 것이 먼저. 글상자는 새로 더함'],
    ['오브젝트', '모양, 소리', '모양 "걷기1" = "그림/여우.png" 96x48\n소리 "야옹" = "소리/야옹.mp3" 1.3초', 'costume "걷기1" = "그림/여우.png" 96x48\nsound "야옹" = "소리/야옹.mp3" 1.3s', '새로 더함. 크기와 길이를 빼면 파일에서 읽음'],
    ['오브젝트', '처음 모습', '설정 x 10, y -20, 비율 0.5, 숨김\n글 "안녕"', 'set x 10, y -20, scale 0.5, hidden\ntext "안녕"', '새로 더함. 방향, 이동 방향, 모양 [..], 회전 좌우, 글꼴, 글자색, 배경색, 왼쪽 정렬, 여러 줄 …'],
    ['오브젝트', '전용 변수', '전용 변수 (속도) = 5', 'own var (속도) = 5', '이름이 겹치면 지역 → 매개변수 → 전용 → 모든 오브젝트 차례. 가려진 것은 (전역.속도), (여우.속도)'],
    ['블록 묶음', '시작 블록이 없는 것', ':: 떨어진 블록 ::', ':: loose ::', '새로 더함. 실제 작품에 흔함'],
    ['블록 묶음', '메모', '# 바로 아래 블록의 메모\n(블록)   # 그 줄 블록의 메모\n:: 메모 ::', '(같음)   :: memo ::', ':: 메모 :: 는 블록에 붙지 않고 혼자 있는 메모'],
    ['이름', '같은 이름이 둘', '(점수{2})', '(점수{2})', '두 번째부터 번호. 짝이 안 맞는 괄호나 따옴표가 든 이름은 \\ 를 붙임: [뜻 \\( 1]'],
    ['표에 없는 블록', '그대로 적기', '블록 : 타입(값, [선택], -)', 'block : type(값, [선택], -)', "1.0 에서 인공지능·확장·하드웨어 블록은 모두 이 꼴. - 는 빈 칸, [=값] 은 이름을 모르는 값 그대로"],
], mono=(3, 4))
sheet('인공지능·확장', ['분류', '묶음', '엔트리 블록의 글', 'EMCL 1.0 표기 (두 모드 같음, 값 칸은 보기)', '고를 수 있는 것', 'EntryJS 블록 id'], [11, 22, 56, 62, 60, 40], data['rest'], mono=(4, 6), intro='1.0 에서는 글을 따로 정하지 않고 모두 이 꼴로 적습니다. 글이 같은 블록이 많아 지금 줄이면 뜻이 겹칩니다.')

def put(r, text, bold=False, mono=False, value=None, size=10):
    c = guide.cell(r, 1, text); c.font = Font(name='Consolas' if mono else BODY, size=size, bold=bold); c.alignment = Alignment(wrap_text=True, vertical='top')
    if value is not None: v = guide.cell(r, 2, value); v.font = Font(name=BODY, size=10); v.alignment = Alignment(horizontal='left')
guide.column_dimensions['A'].width = 92; guide.column_dimensions['B'].width = 14
n = len(data['basic']); m = len(data['rest'])
lines = [('EMCL 1.0 블록표 (확정안)', True), ("ETUMS 님의 'EMCL 1.0 문법 초안'과 '블록표기 초안'(2027-01-02)을 바탕으로 다시 만든 것입니다.", False), ('', False),
    ('정한 차례', True), ('1.0 은 기본 블록만 확정합니다. 인공지능·확장·하드웨어 블록은 블록 : 타입(값, …) 으로 적어 두고, 글은 1.1 뒤에 정합니다.', False), ('변환기를 먼저 만들어 .ent → EMCL → .ent 가 되는 것만 표에 넣었습니다. 예로 적은 글은 모두 변환기가 적은 것입니다.', False), ('', False)]
r = 1
for t, b in lines: put(r, t, bold=b, size=14 if r == 1 else 10); r += 1
put(r, '들어 있는 블록', bold=True); r += 1
put(r, '확정한 기본 블록 (블록 표기)', value="=COUNTA('블록 표기'!G2:G%d)" % (n + 1)); r += 1
put(r, '초안에서 바뀌거나 덧붙인 것', value="=COUNTIF('블록 표기'!F2:F%d,\"?*\")" % (n + 1)); r += 1
put(r, '그대로 적는 인공지능·확장 블록', value="=COUNTA('인공지능·확장'!F3:F%d)" % (m + 2)); r += 2
put(r, '칸의 모양', bold=True); r += 1
for t in ['(값)  둥근 칸. 숫자 10, 글자 "안녕", 각도 90°, 색 #ff0000 은 괄호 없이 적음', '?(판단)  뾰족한 칸', '[변수] [리스트] [신호] [오브젝트] …  고르는 칸. / 로 나눈 것은 그 가운데 하나', '<이름 …> … </이름>  감싸는 블록', ':: … ::  시작 블록']: put(r, t); r += 1
r += 1
put(r, '시험한 것', bold=True); r += 1
for t in ['블록 357개의 모든 선택지와 빈 칸을 두 모드로 적고 다시 읽음: 3,774번 모두 같음', '작품 105개를 .ent → EMCL → .ent: 두 모드 모두 원본과 같음']: put(r, t); r += 1
for ws in wb: ws.sheet_view.zoomScale = 100
wb.save(sys.argv[2])
