# 전차마다: 출처, 어림한 값, 남은 흠

치수를 어디서 얻었는지는 `bake/<이름>.mjs`의 머리말에도 있다. 3D 모델이나 도면을 옮겨 담지 않았고, 사진(위키미디어 공용)은 재 보기만 했다. 전술 번호는 모두 지어냈다.

**모든 전차에 걸친 어림값**: 차체가 도는 빠르기, 들판에서의 빠르기, 포를 고쳐 겨누는 빠르기, 고폭탄의 관통력(판에 대고 터질 때), 승무원·탄약 상자가 놓인 정확한 자리. 관통력은 따로 적지 않으면 0도에서 *Bird & Livingston*의 계산값(240 BHN 판, 절반이 뚫는 두께)이고 위키백과의 포 문서에서 옮겼다.

**포탑이 돌 때**(`tools/check/sweep.mjs`): 주물 포탑의 밑면이 차체의 부품에 묻히는 것이 남아 있다: 센추리온 168 mm, 티거 90, AMX-13 70, 판터 44, M26 31, B1 21, M4A1 20, M4A3 6, T-34-85 5. 겉에서는 틈으로만 보인다. 뒤로 돌린 포신은 갑판에 닿기 전에 멈춘다(`bake/stop.mjs`).

**오목한 판**(`tools/check/star.mjs`): 게임은 판의 앞면을 가운데에서 부채꼴로 채우고, 그렇게 안 되는 오목한 윤곽만 귀퉁이를 하나씩 잘라 채운다(`src/ears.js`, v0.2).

## 1940~42

### 3호 전차 J형 (`pz3j`, 긴 5 cm 포, 417)
- 치수: 포 축 높이 1872 mm(사진), 높이 2472(손잡이까지 2511), 차체 길이 5531, 폭 2978(흙받기 끝), 포까지 6206.
- 출처: panzerworld.com/pz-kpfw-iii, en.wikipedia.org/wiki/Panzer_III, oocities.org/pentagon/2833/heer/tank/pziii/pziiidata.html, forum.finescale.com/t/dak-panzers-smoke-cannisters/172059, 관통력 en.wikipedia.org/wiki/5_cm_KwK_39. 사진은 쿠빙카·애버딘·문스터·보빙턴의 차.
- 덧장갑은 달지 않았다. 본보기로 삼은 쿠빙카의 긴 포 J형에 없다(자료는 "J와 L", "L부터"로 엇갈린다).
- 찾지 못해 흔히 알려진 값을 쓴 것: 궤도 간격 2510, 마디 93 × 120, 바퀴 520 × 95, 50 mm보다 얇은 판, 포 각도 −10~+20도, 조준경, 작약 29 g·170 g, 탄약 84발(L형은 85발, M형은 92발).
- 어림: 후진 8 km/h, 포탑 9도/초, 장전 4.5초, 뒤판 기울기 20도(다른 자료는 9~17도).
- 흠: 차체 옆 관측창이 좌우 같은 자리(실물은 다르다). 흙받기의 마름모 무늬가 없다. 오른쪽 바퀴가 왼쪽보다 100 mm쯤 앞선 것이 없다. 포탑 153도·포신 −8도 아래에서 포신이 예비 바퀴에 40 mm까지, 198도·−10도에서 갑판 덮개에 10 mm 들어간다.

### T-34 1942년식 (`t3476`, 124)
- 치수: 포 축 높이 2105 mm(사진), 포탑 지붕 2360, 차체 5964 × 3000(만든 것은 흙받기까지 6076 × 2980), 포까지 6620(만든 것 6572), 유동륜 축 2037 앞·기동륜 축 3183 뒤. 두 짝짜리 뚜껑이 있는 육각 포탑. 굴림대는 T-34-85와 함께 쓴다(`bake/t34.mjs`).
- 출처: 183공장 앨범 1940(archive.org/details/34_20210428), ru.wikipedia.org(Т-34, Ф-34), en.wikipedia.org/wiki/76_mm_tank_gun_M1940_F-34, battlefield.ru 보관본(archive.org/details/battlefield.ru-english-archive-soviet-tanks), 위키미디어 공용 사진(쿠빙카, 바르샤바).
- 자료마다 다른 값(쓴 것은 괄호): 무게 30.9 / 28.5 t(28.5), 발사 속도 분당 2~4 / 5~10발, 올림각 25도 / 26도 48분(26).
- 어림: 앞쪽 둥근 보의 두께 75 mm, 장전 9초(포탑에 둘뿐이라 전차장이 겨눈다), 포탑과 기관실 덮개의 모양은 사진에서 쟀다. 관통력은 *Bird & Livingston*의 값을 옮긴 게시판 글에서(원문은 못 봤다). BR-354P는 1943년 4월 채택이라 뺐다.
- 흠: 3~8 mm 뜬 작은 부품이 몇 개 있다. 포를 5도까지 내리고 뒤로 돌리면 포 상자 밑이 덮개에 14 mm 들어간다.

### 마틸다 II (`matilda2`, T17171)
- 치수: 포 축 높이 1774 mm(사진), 높이 2508, 차체 길이 5622, 폭 2590, 포탑 고리 1372(54인치).
- 출처: en.wikipedia.org/wiki/Matilda_II, historyofwar.org/articles/weapons_matilda_mk_II.html, onwar.com/wwii/tanks/uk/uk021matilda3.html, ru.wikipedia.org(Матильда II), tankmuseum.org/tank-nuts/tank-collection/matilda-ii, 포탄은 en.wikipedia.org/wiki/Ordnance_QF_2-pounder와 tankarchives.com/2017/12/lady-with-thick-skin.html(철갑탄만 받았다: 고폭탄이 없다), 칠은 archive.armorama.com/forums/280756·200172.
- 자료마다 다른 값(영어 자료 / 러시아 위키, 앞의 것을 썼다): 길이 5613/5715, 폭 2590/2515, 높이 2515/2565.
- 어림: 포탑 25도/초, 포 위아래 18도/초, 장전 3.4초. 2파운더의 관통력은 위키의 30도 표(미확인 표시)와 War Thunder의 0도 값 사이로 잡았고 고속탄은 1/5을 더했다.
- 흠: 포탑 주물을 좌우 같게 만들었다. 무늬의 경계가 실물처럼 곧지 않다. 앞판 위의 견인 밧줄이 없다. 포탑을 뒤로 돌리고 포를 11도 넘게 내리면 포신이 갑판에 30 mm까지 들어간다.

### B1 bis (`b1bis`, 27)
- 치수: 포 축 높이 2166 mm(사진), 높이 2790, 길이 6400쯤, 폭 2480.
- 출처: en.wikipedia.org/wiki/Char_B1, tanks-encyclopedia.com(char_b1_bis), wiki.warthunder.com(fr_b1_bis), quartermastersection.com, wwiitanks.co.uk, 칠은 littlewars.se/french1940/vehiclecamo.html.
- 자료마다 다른 값(앞의 것을 썼다): 31.5(28, 32) t, 28(25) km/h, 옆 55(60) mm, 포탑 56(60) mm, 내림각 −15(−18)도, 탄약 72(50, 62)발.
- 어림: 앞 아랫부분과 포 둘레 40 mm, 바닥 20 mm, 장전 5.2초(War Thunder).
- 흠: 포탑 주물을 좌우 같게 만들었다. 포탑 165도·포신 −7도 아래에서 포신이 왼쪽 흙받기의 고리에 38 mm 닿는다. 차체의 75 mm 포는 모양만 있다(쏘지 않는다).

### M4A1 셔먼 (`m4a1`)
- 치수: 포 축 높이 2235 mm, 높이 2718~2743, 길이 5847, 폭 2616.
- 출처: afvdatabase.com/usa/m4sherman.html, historyofwar.org(M4A1), en.wikipedia.org/wiki/75_mm_gun_M2–M6, the.shadock.free.fr/sherman_minutia(리마 공장).
- 어림: 장전 시간. M61의 작약 65 g(실제로는 작약 없이 보내진 것이 많다). 뒤 갑판은 교범을 따랐다(사진과 75~130 mm 다르다).
- 흠: 주물 지붕을 45 mm로 셈한다(실제 19).

## 1942~45

### 티거 I (`tiger1`)
- 출처: tiger1.info(독일 도면에서 옮긴 판·축·탄약·연료의 자리), en.wikipedia.org/wiki/Tiger_I(포방패 두께: R. Livingston이 전한 도면), en.wikipedia.org/wiki/8.8_cm_KwK_36.
- 어림: 장전 시간, 시야각, 작약의 TNT 환산.
- 흠: 포를 끝까지 내리고 뒤 모서리로 돌리면 포신이 흙받기에 28 mm 겹친다.

### T-34-85 (`t3485`)
- 출처: T-34-85 교범(1948, archive.org/details/nikita_201905), en.wikipedia.org/wiki/85_mm_air_defense_gun_M1939_(52-K), 같은 포의 러시아어판.
- 어림: 장전 시간, 시야각, 작약의 TNT 환산.

### 셔먼 파이어플라이 (`firefly`)
- 출처: afvdatabase.com/usa/m4sherman.html, en.wikipedia.org/wiki/Sherman_Firefly, the.shadock.free.fr/sherman_minutia, tankarchives.com/2023/02/modernization-in-british-style.html(탄약의 자리), en.wikipedia.org/wiki/Ordnance_QF_17-pounder.
- 어림: 포 각도 −5/+20도, 포방패 두께의 나눔, 시야각, 장전 7.5초(시험에서는 발마다 5.5초, 좁은 포탑을 생각했다), 옆 덧장갑 25 mm. 17파운더 고폭탄의 작약은 자료마다 480~900 g(580 g을 썼다).

### ARL-44 (`arl44`)
- 출처: chars-francais.net, fr.wikipedia.org/wiki/ARL_44, en.wikipedia.org/wiki/ARL_44, War Thunder의 옛 위키. 모양은 소뮈르와 무르믈롱의 차 사진에서.
- 자료마다 다른 값: 포까지 길이(10.2~10.6 m), 뒤판 35/50 mm, 포탑 옆 30/40 mm.
- 어림: 고폭탄의 무게와 작약, 시야각, 탄약의 자리, 지붕과 바닥 20 mm.
- 흠: 바퀴가 한쪽에 19개인데 도는 것은 16개다(엔진의 한계).

### M4A3(76)W 셔먼 (`m4a3`)
- 출처: afvdatabase.com/usa/m4sherman.html, TM 9-759, the.shadock.free.fr/sherman_minutia/manufacturer/m4a376w/m4a3_76w.html, en.wikipedia.org/wiki/76_mm_gun_M1.
- 자료마다 다른 값: 길이와 폭(TM 9-759와 AFV Database).
- 어림: 장전 시간, HVAP의 무게, 코 주물 두께의 나눔, 손 가까이 있는 여섯 발을 다 쓴 뒤의 7.5초.
- 흠: 제퇴기는 1944년 말의 것이라 노르망디에는 아직 없었다.

## 1944~52

### 판터 G형 (`pantherg`, 141)
- 치수: 포 축 높이 2300 mm(사진마다 2262~2350), 높이 2992, 차체 길이 6855(배기 덮개까지 6897), 폭 3274(치마판까지 3426), 포까지 8899.
- 보빙턴의 차처럼 둥근 포방패에 1944년 가을의 배기 덮개와 난방 통, 치메리트 없음.
- 출처: en.wikipedia.org/wiki/Panther_tank, panther1944.de, lonesentry.com/manuals/tme30/ch7sec6sub4.html, lonesentry.com/articles/ttt/panther-panzer-v.html, en.wikipedia.org/wiki/7.5_cm_KwK_42. 사진은 보빙턴·애버딘·우팔리즈의 차.
- 자료마다 다른 값: 높이 2.85~2.99 m, 포탑 앞 100/110 mm(100), 앞 아래판 50/60 mm(50), 최고 속도 46/56 km/h, 들판 28 km/h(미군 교범은 24).
- 찾지 못해 흔히 알려진 값을 쓴 것: 궤도 간격 2610, 폭 660, 마디 150, 바퀴 860 × 100, 구동륜 이 17개, 조준경, 앞 지붕 40 mm, 바닥 25 mm, 포를 올리는 각도 18도.
- 어림: 후진 4 km/h, 장전 7.5초(분당 6~7발이라는 자료가 있고 티거와 같게 두었다), 포탑 앞판의 구멍(좌우 560, 높이 2030~2530 mm: 정면에서 그 안은 117~125 mm, 옆은 215~233 mm).
- 흠: 엔진 갑판 뒤쪽이 보빙턴의 사진보다 2~4 cm 높다(애버딘의 사진과는 맞는다). 궤도 마디 88개(실물은 86). 바퀴마다 위장 무늬가 같다. 포신 −8도에서 난방 통과 배기 덮개에 11~14 mm 들어간다.

### IS-2 1944년식 (`is2`, 147)
- 치수: 포 축 높이 1940 mm, 높이 2735(큐폴라 2738), 폭 3070(연료통까지 3211), 차체 6770(만든 것은 고리 사이 6690), 포까지 9830(만든 것은 뒤 고리와 밧줄까지 10,138; 방향이 다른 사진 세 장을 따랐다), 앞뒤 축 사이 5705.
- 출처: 1944년 교범(archive.org/details/pyroclastes1066_gmail_1944), ru.wikipedia.org(ИС-2, Д-25Т), en.wikipedia.org/wiki/D-25T, battlefield.ru 보관본, 위키미디어 공용 사진.
- 자료마다 다른 값: 바닥 높이 465 / 420 / 사진 385~405(410), 발사 속도 분당 1.5~2 / 2~3발. 궤도 안쪽 돌기는 교범에 86마디 가운데 43개, 사진에는 모든 마디에 있어 사진을 따랐다.
- 어림: 장전 24초, 포탑과 차체 상자의 곡면(사진, 오차 10~25 mm). BR-471B의 관통력은 게시판 글의 요약에서 읽었고 달리 확인하지 못했다. BR-471은 거기에 소련 표의 비율을 곱했고, 1500 m와 2000 m는 계산값이다. BR-471B는 1945년 초에 나왔다.
- 흠: 조종수 잠망경 덮개가 사진보다 12 mm 낮다(포탑 밑을 지나야 해서). 포탑 뒤 기관총은 모양만 있다. 탄약 상자에 포탄과 장약을 따로 적어 그 합이 56이다(실제 28발).

### 센추리온 Mk 3 (`centurion3`, T171717)
- 치수: 포 축 높이 2050 mm(사진), 높이 2940(안테나 빼고), 차체 길이 7670(흙받기와 뒤 고리까지), 폭 3380, 포까지 9672(자료 9830), 포탑 고리 1880(74인치). 포신은 배기 장치가 없는 A형(B형은 1953년부터).
- 출처: en.wikipedia.org/wiki/Centurion_(tank), man.fas.org/dod-101/sys/land/row/centurion.htm, quartermastersection.com/british/afvs/299/CenturionMkIII, ru.wikipedia.org(Центурион), tanks-encyclopedia.com/coldwar/UK/FV-4200_Centurion, 승무원 자리와 두 축 안정기는 worldoftanks.com의 Chieftain's Hatch, 포탄은 en.wikipedia.org/wiki/Ordnance_QF_20-pounder와 wiki.warthunder.com(관통력을 여기에 맞췄다).
- 자료마다 다른 값: 차체 길이 7.20/7.55/7.82 m, 포탑 옆 89/112 mm(112), 포방패 152/200 mm(152), 64/65발(65), APDS 285/384 mm(285), 궤도 마디 109(자료)/103(사진에서 센 것을 썼다).
- 어림: 포탑 15도/초, 포 위아래 5도/초, 장전 7초, 고폭탄 7.9 kg과 작약 900 g, 조준경의 자리와 시야각. 축척의 바탕인 땅에 닿는 궤도 15피트는 출처를 찾지 못했다(포 구경이 83.8 대신 86.9 mm로 재인다).
- 흠: 포탑 주물이 좌우 같다(오른쪽 앞 어깨가 실물보다 15 cm 좁다). 포방패 천의 잔주름이 적다. 포탑을 뒤(138~204도)로 돌리고 포를 3도 넘게 내리면 포신이 엔진 덮개와 받침을 지나간다.

### AMX-13 (`amx13`, 43)
- 치수: 포 축 높이 1784 mm(사진), 높이 2350, 포까지 6360, 폭 2516.
- 출처: fr.wikipedia.org·en.wikipedia.org/wiki/AMX-13, en.wikipedia.org/wiki/SA_50, weaponsystems.net(1200-AMX-13/75), inetres.com(AMX-13), wiki.warthunder.com(fr_amx_13_75: 관통력도 여기 것).
- 자료마다 다른 값: 250(270)마력, 37(36)발, 14.8(14.5) t, 앞 장갑(15/25 또는 War Thunder의 40).
- 어림: 조준경 시야 9도. 탄창 둘을 다 쓴 뒤 한 발에 16초(밖에서 채워야 했다).
- 흠: 포탑을 뒤로 돌리고 포를 7도 위로 올리면 포탑 뒤가 앞 덮개에 묻힌다.

### M26 퍼싱 (`m26`, 31)
- 치수: 포 축 높이 1981 mm, 높이 2778, 길이 6327(포까지 8649), 폭 3514.
- 출처: afvdatabase.com(m26pershing), en.wikipedia.org/wiki/90_mm_gun_M1/M2/M3, lonesentry.com(90 mm 탄약 교범), en.wikipedia.org/wiki/M26_Pershing.
- 어림: M82의 작약 140 g, M71의 작약 925 g, HVAP M304 7.6 kg, 장전 시간, 손 가까이 있는 열 발을 다 쓴 뒤의 10초, 포구의 자리(사진 3690~4110 mm 가운데 3852).
- 흠: 운전수 위 지붕을 102 mm로 셈한다(실제 22). 좌우 같게 만들었다. 긴 안테나가 없다.
