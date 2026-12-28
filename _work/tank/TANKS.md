# 전차마다: 출처, 어림한 값, 남은 흠

치수를 어디서 얻었는지는 `bake/<이름>.mjs`의 머리말에도 있다. 3D 모델이나 도면을 옮겨 담지 않았고, 사진(위키미디어 공용)은 재 보기만 했다. 전술 번호는 모두 지어냈다.

**모든 전차에 걸친 어림값**: 차체가 도는 빠르기, 들판에서의 빠르기, 포를 고쳐 겨누는 빠르기, 고폭탄의 관통력(판에 대고 터질 때), 승무원·탄약 상자가 놓인 정확한 자리. 1980년대 전차의 복합 장갑은 두께가 공개되지 않아 알려진 추정치 가운데에서 골랐고, 날개안정철갑탄에 대한 값과 성형 작약탄에 대한 값을 따로 둔다(아래에서 “철갑/성형”). 관통력은 따로 적지 않으면 0도에서 *Bird & Livingston*의 계산값(240 BHN 판, 절반이 뚫는 두께)이고 위키백과의 포 문서에서 옮겼다.

**포탑이 돌 때**(`tools/check/sweep.mjs`): 주물 포탑의 밑면이 차체의 부품에 묻히는 것이 남아 있다: 센추리온 168 mm, 티거 90, AMX-13 70, 판터 44, M26 31, B1 21, M4A1 20, M4A3 6, T-34-85 5, 르클레르 80(관측창과 뚜껑), 레오파르트 1A1 68, 챌린저 1 62, 치프틴 58, AMX-30B 54, M60A1 29, M1A1 18, 레오파르트 2A4 7. 겉에서는 틈으로만 보인다. 뒤로 돌린 포신은 갑판에 닿기 전에 멈춘다(`bake/stop.mjs`).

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

## 1960~75

### 레오파르트 1A1 (`leopard1`, 174)
- 치수: 포 축 높이 1880 mm(사진), 높이 2631(자료 2613~2620), 차체 7090 × 3390(자료 3370), 포까지 9613(자료 9543).
- 장갑: 차체 앞 70 mm(60도), 그 아래 50, 옆 35·25, 뒤 25, 포탑 앞 52, 포방패와 포탑 옆·뒤 60.
- 출처: de.wikipedia.org·en.wikipedia.org/wiki/Leopard_1, en.wikipedia.org/wiki/105×617mmR, inetres.com(Leopard 1), army-guide.com(prodID=152), tankarchives.com/2017/05/leopard-tracks.html, man.fas.org(leopard1), historyofwar.org/articles/weapons_leopard1.html(탄약: 차체 42, 포탑 18. 여기서는 47과 13으로 놓았다), 칠은 miniatures.de의 RAL 표, forum.warthunder.com의 글. 사진은 위키미디어 공용, net-maquettes.com, weaponsparade.com.
- 자료마다 다른 값: 포 안정기·옆 치마·포신 덮개가 A1부터인지 A2부터인지, 앞판의 기울기 60도(사진에서는 55~58도), 폭 3370/3410, DM13이 L28A1을 그대로 만든 것인지.
- 어림: 기관실 덮개의 두께, 안쪽 배치, 포탑 24도/초, 장전 7초와 준비탄 열세 발 뒤의 10초. DM13·DM12·DM502의 관통력은 War Thunder의 값.
- 흠: 탐조등과 번호판이 없다.

### T-62 (`t62`, 347)
- 치수: 포 축 높이 1758 mm, 포탑 지붕 2248, 전차장 큐폴라 2400, 차체 6208, 포까지 9335, 폭 3300.
- 장갑: 차체 앞 100 mm(60도), 옆 80, 뒤 45, 포탑 앞 214~242(둥글어서 자리마다 다르다).
- 출처: thesovietarmourblog.blogspot.com(2015/12/t-62.html), ru.wikipedia.org·en.wikipedia.org/wiki/T-62, steelbeasts.com/sbwiki(T-62: 처음 몇 발 뒤로 느려진다). 사진은 위키미디어 공용.
- 자료마다 다른 값: 흙받기의 높이, 포탑 뒤의 두께, 큐폴라 높이 2187~2270.
- 어림: 들판 속도, 차체가 도는 빠르기, 준비탄 스물두 발(뒤 선반 스물과 포탑 둘) 뒤의 12초.

### 치프틴 Mk 5 (`chieftain`, 17)
- 치수: 포 축 높이 1938 mm(사진), 큐폴라 2832, 맨 위 전등 2969(자료 2895), 차체 7525(자료 7518), 포까지 10,825(자료 10,795), 폭 3505(치마), 탐조등까지 3657.
- 장갑: 앞판 120 mm(72도), 코 85, 포탑 앞은 주물 195 mm 안팎이고 게임의 셈으로는 자리마다 344~480(자료는 195 / 240~280 / War Thunder 280), 포 둘레 211~250, 차체 옆 38, 뒤 25.
- 출처: inetres.com(Chieftain), man.fas.org(chieftain), en.wikipedia.org/wiki/Chieftain_(tank)와 Stillbrew_armour, tank-afv.com(chieftain), wiki.warthunder.com(uk_chieftain_mk_5), arrse.co.uk의 L11 글(L15의 관통력), forum.warthunder.com(레이저 거리계의 시기), 칠은 forums.kitmaker.net. 사진은 위키미디어 공용.
- 자료마다 다른 값: 속도 43/48 km/h(48), 최저 지상고 508/560 mm(508), 레이저 거리계 1970년 / 1975년쯤 / 1970년대 말(여기서는 거리 재는 기관총의 시기로 보고 눈으로 맞추는 거리계).
- 어림: 엔진 덮개의 배치(위에서 찍은 사진이 없다), L15A5의 관통력 곡선(1 km에서 355 mm), HESH의 작약, 바닥 장갑, 준비탄 아홉 발 뒤의 10초.
- 흠: 포탑의 좌우가 실제로는 다른데 뒤쪽 폭을 가운데로 맞추었다(±75 mm). 오른쪽 볼에 각진 면이 보인다. 포를 끝까지 내리면 앞쪽 부품에 36 mm까지 겹친다.

### AMX-30B (`amx30`, 7171717)
- 치수: 포 축 높이 1814 mm(사진 열네 장), 지붕 2290, 큐폴라 2560, 탐조등까지 3090, 차체 6580, 포까지 9460, 폭 3150. 포탑 고리의 자리는 5~10 cm까지 틀릴 수 있다.
- 장갑(강철): 차체 앞 79 mm(68도), 코 옆 57, 옆 35~30, 뒤 30, 지붕과 바닥 15, 포탑 80.8 / 41.5 / 50, 포탑 지붕 20.
- 출처: en.wikipedia.org·fr.wikipedia.org/wiki/AMX-30, inetres.com(AMX-30), man.fas.org(amx-30), army-guide.com(product146), wiki.warthunder.com(fr_amx_30_1972). 사진은 위키미디어 공용, net-maquettes.com.
- 자료마다 다른 값: 탄약 47/50발(47), 바닥 15/30 mm, 지붕 20/30 mm, 1972년 이전의 동축 무기(12.7 mm).
- 어림: 포탑 24도/초, 장전 7초와 준비탄 열아홉 발 뒤의 10초, 고폭탄의 관통력.
- 흠: 코의 꺾인 선, 포 뿌리의 천이 실물보다 밝다, 부품 사이의 틈이 13 mm까지.

### M60A1 (`m60a1`, 24)
- 치수: 포 축 높이 2090 mm, 높이 3240(자료 3256), 길이 6970 / 포까지 9437(자료 6947 / 9436), 폭 3644(자료 3632), 포탑 고리 2159.
- 장갑(공개된 값): 앞판 109 mm(65도), 앞 아래 123쯤(52도), 옆 74에서 뒤로 36, 포방패 127(60도), 포탑 앞은 254에 해당, 포탑 옆 140.
- 출처: afvdatabase.com/usa/m60.html(허니컷과 교범을 옮긴 것), man.fas.org(m60), en.wikipedia.org/wiki/105×617mm, armyrecognition.com(M60A3의 탄약 자리). 사진은 위키미디어 공용(대부분 M60A3).
- 자료마다 다른 값: 바닥 높이 389/463 mm, M392A2의 관통력 1 km에서 250~260 / 317(쓴 값은 500 m에서 310).
- 어림: 차체가 도는 빠르기 24도/초, 배의 둥근 곡선, 준비탄 서른일곱 발(포탑 안) 뒤의 10초.
- 흠: 바구니 그물의 마름모가 길다, 왼쪽 뒤 공구함이 좌우 같다, 뒤에 견인 고리가 없다. 1972년의 차라 연막탄 발사기가 없다.

## 1980~95

### 레오파르트 2A4 (`leopard2`, 417)
- 치수: 포 축 높이 1960 mm, 높이 2790, 차체 7640 × 3702, 포까지 9670.
- 장갑(모두 어림, 철갑/성형): 포탑 앞 590/850, 코 600/850, 그 아래 띠 400/575, 포방패 290/480, 조준경 뒤 210/330, 포탑 옆 앞쪽 220/420과 뒤쪽 90/160, 앞쪽 두꺼운 치마 40/260, 나머지 치마 5. 알려진 추정치는 350~700 / 700~1000.
- 출처: de.wikipedia.org·en.wikipedia.org/wiki/Leopard_2, en.wikipedia.org/wiki/120×570mm_NATO, inetres.com(Leopard 2), man.fas.org(leopard2), forum.warthunder.com의 글. 사진은 위키미디어 공용, net-maquettes.com.
- 자료마다 다른 값: 길이 9670/9970, 높이 2790/3030, DM33은 1987년의 포탄(전차는 1986년).
- 어림: 장전 6초와 준비탄 열다섯 발 뒤의 14초, DM33의 관통력(2 km에서 480 mm를 바탕으로), 갈색과 검정의 무늬(사진).
- 흠: 얼룩무늬가 실물보다 잘다. 흙받기의 “60”은 다리 등급 표지다.

### T-72B (`t72b`, 417)
- 치수: 포 축 높이 1651 mm, 지붕 2226, 차체 6670, 포까지 9531, 폭 3590(반응 장갑까지 3780).
- 장갑(철갑/성형): 앞판 206/216을 68도로 눕혀 550쯤, 포탑 볼 390/460, 반응 장갑 벽돌이 한 번씩 더 막아 볼에서는 925/985쯤, 포 바로 옆은 400~440, 앞 아래 158, 옆 83~88.
- 출처: thesovietarmourblog.blogspot.com(2015/05/t-72-soviet-progeny.html, 2017/12/t-72-part-2-protection-good-indicator-of.html, p/kontakt-1.html), ru.wikipedia.org/wiki/Т-72, cyclowiki.org/wiki/Т-72. 사진은 위키미디어 공용.
- 자료마다 다른 값: 지붕 높이 2190은 T-72와 A형의 것, 3BM42의 관통력 2 km·60도에서 210/230 mm(230).
- 어림: 들판 속도, 차체가 도는 빠르기, 고폭탄, 자동 장전기의 스물두 발을 다 쓴 뒤의 28초(손으로).
- 흠: 운전수 뚜껑이 실물보다 얇다(23 mm, 실제 60쯤). 기관실 옆판 80 mm(자료 70). 벽돌 227개 가운데 200개.

### 챌린저 1 Mk 3 (`challenger1`, 27)
- 치수: 포 축 높이 1936 mm(사진 1929~1938), 지붕 조준경 2905, 맨 위 전등 2949(자료 2950), 차체 8326(포 받침까지, 자료 8327), 포까지 11,552(자료 11,560), 폭 3514(자료 3510~3518).
- 장갑(모두 어림, 철갑/성형): 포탑 앞 500/800(알려진 추정치 470/600에서 620/1000), 앞판 300/650(220~550 / 580~800), 포탑 옆 140/300과 110/240, 포 둘레 225, 코는 강철 75 mm로 약하게 두었다. 500/800과 620/1000은 원문이 아니라 게시판의 인용에서 보았다.
- 출처: forum.warthunder.com(Challenger 1 technical data; built for combat, not competitions), en.wikipedia.org/wiki/Challenger_1, tank-afv.com(Challenger-I), armyrecognition.com(Challenger 1), man.fas.org(challenger1), wiki.warthunder.com(uk_challenger_mk_3), fenixinsight.com(L23A1의 무게와 속도). 사진은 위키미디어 공용.
- 자료마다 다른 값: 탄약 44/52/64발(52), 발사 속도 분당 10발(최고)과 6발(전투)이라 장전 7.5초, 1991년의 가장 먼 명중 4,700/5,100 m.
- 어림: 뒤판의 아래쪽, 장약 통의 자리, HESH의 작약, 바닥 장갑, 준비탄 열여섯 발 뒤의 10초. 셋째 포탄으로 L15A5를 넣었다.
- 흠: 포를 9도 넘게 내리고 27도쯤 돌리면 전조등 틀에 64 mm까지, 6도 넘게 내리면 조종수 잠망경 덮개에 52 mm까지 겹친다.

### 르클레르 (`leclerc`, 7171717)
- 치수: 포 축 높이 2071 mm(사진 아홉 장), 지붕 2540, 전차장 조준경 2990, 풍향계 3240, 차체 6900, 포까지 9880, 폭 3710. 포탑 고리의 자리는 5~10 cm까지 틀릴 수 있다.
- 장갑(모두 어림, 철갑/성형): 포탑 앞 590/1060, 코 600/1060, 포방패 400/650, 앞 아래 300/450, 운전수 앞 100/180, 포탑 옆 180/400과 90/250, 두꺼운 치마 60/300. 알려진 추정치는 포탑 400~700 이상 / 1400~1750, 차체 600/1060. 포수 조준경 상자, 포방패 옆 틈, 운전수 앞판, 앞 아래는 일부러 약하게 두었다.
- 출처: fr.wikipedia.org/wiki/Char_Leclerc, en.wikipedia.org/wiki/Leclerc_tank, en.wikipedia.org/wiki/120×570mm_NATO, archives.defense.gouv.fr의 LECLERC.pdf, theworldwars.net(protect.htm), forum.warthunder.com. 사진은 위키미디어 공용.
- 자료마다 다른 값: 포탑 40도/초 / 한 바퀴 12초, OCC 1050/1080 m/s, OFL 120 F1의 관통력 2 km에서 560/537 mm.
- 어림: 장전 6초(“8초에 한 발”), 자동 장전기의 스물두 발 뒤의 14초, OCC의 작약.
- 흠: 얼룩무늬의 자리가 실물과 다르다, 깜박이등이 갈색이다, 지붕의 기관총이 상자 모양이다. 번호판의 삼색기에 파랑이 없다.

### M1A1 에이브럼스 (`m1a1`, 17)
- 치수: 포 축 높이 1892 mm, 높이 2885(풍향계 3020), 포까지 9797(자료 9827), 폭 3658(핀까지 3686), 포탑 고리 2159.
- 장갑(모두 어림, 철갑/성형): 포탑 볼 500/840, 포방패 450/950, 코 450/720, 앞판은 강철 50 mm를 81.4도로 눕힌 것, 포탑 옆 160/380, 앞쪽 치마 55/230. 열화우라늄 장갑(1988년 10월) 이전의 차로, 알려진 추정치는 450~500 / 790~990과 350~490 / 510~800.
- 출처: afvdatabase.com/usa/m1abrams.html, man.fas.org(m1), globalsecurity.org(m1-specs), en.wikipedia.org/wiki/120×570mm_NATO, archives.armywarcollege.edu(탄약), theworldwars.net(protect.htm). 사진은 위키미디어 공용.
- 자료마다 다른 값: M829A1의 관통력 2 km에서 610~720 mm(650), M830의 관통력 480/600 이상(480), 지붕 높이 2438/2400쯤.
- 어림: 후진 40 km/h, 차체가 도는 빠르기 36도/초, 장전 6초(육군 기준은 7초)와 준비탄 열일곱 발 뒤의 10초, 지붕과 뒤의 두께.
- 흠: 바퀴의 좌우 어긋남을 가운데로 맞추었다, 뒤 흙받기가 단순하다.
