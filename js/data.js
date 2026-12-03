/* 전기 2048 – 내용과 설정
 * 게임에 나오는 글과 숫자는 모두 이 파일에 있습니다.
 * 설명을 고치거나 난이도를 바꾸려면 여기만 수정하면 됩니다.
 */
(function () {
  'use strict';

  /* ───────── 게임 설정 ───────── */
  window.CONFIG = {
    /* 'exhibit' : 전시용. 큰 블록을 만들수록 새로 나오는 블록도 커져서 5분 안팎에 끝까지 갈 수 있음
       'classic' : 원작 2048 규칙 (2와 4만 나옴, 매우 어려움) */
    mode: 'exhibit',
    goal: 2048,

    /* exhibit 모드 세부 설정 */
    floorDiv: 16,        // 새 블록의 기본 숫자 = 가장 큰 블록 ÷ 16 (32로 바꾸면 더 길고 어려워짐)
    doubleChance: 0.25,  // 기본 숫자의 2배 블록이 나올 확률
    helpChance: 0.6,     // 외톨이 작은 블록의 짝이 나올 확률
    cleanup: true,       // 새 에너지를 발견하면 짝을 만날 수 없는 작은 블록을 정리

    /* 오염 블록 규칙. false 로 바꾸면 오염 블록과 탄소 게이지가 사라짐 */
    pollution: true,
    fossil: [4, 8, 16],    // 합칠 때 탄소가 쌓이는 블록 (석탄, 석유, 천연가스)
    carbonMax: 4,          // 탄소 게이지 칸 수
    pollutionFrom: 32,     // 이 블록(수력)을 만든 뒤부터 탄소 게이지가 작동
    cleanFrom: 32,         // 이 블록 이상을 합치면 오염 블록 하나를 치움
    pollutionCap: 1,       // 판 위에 동시에 있을 수 있는 오염 블록 수
    pollutionMinEmpty: 3,  // 빈칸이 이보다 적으면 오염 블록이 생기지 않음

    /* 2인 대결 규칙. 합친 결과가 클수록 상대의 탄소 게이지가 많이 찹니다.
       크기는 그 순간 내 최고 블록과 비교합니다 (새 블록은 내 최고 블록에 맞춰 커지기 때문) */
    versus: {
      minResult: 32,   // 이 숫자(수력) 이상을 만든 합체부터 상대에게 탄소가 감. 낮추면 초반부터 거칠어짐
      dmgTop: 4,       // 내 최고 블록과 같거나 더 큰 블록을 만들면 게이지 +4 (오염 블록 1개)
      dmgHalf: 2,      // 최고 블록의 절반 크기를 만들면 +2
      dmgQuarter: 1,   // 최고 블록의 4분의 1 크기를 만들면 +1
      gaugeMax: 4,     // 게이지 칸 수. 다 차면 오염 블록 1개가 예고됨
      delayMoves: 2,   // 예고를 받은 사람이 이만큼 움직이면 오염 블록이 떨어짐
      cooldownMs: 250  // 사람이 한 번 움직인 뒤 다음 이동까지 최소 간격(ms). 마구 누르기만 해서 이기는 것을 막음
    },

    /* AI 상대 (사람 대 AI). 단계 이름은 전력의 단위에서 따왔습니다. 한 단계마다 1,000배입니다.
       interval : 한 번 움직이는 데 걸리는 시간(ms). 작을수록 빠르고, 대결은 속도가 가장 큰 차이를 만듦
       noise    : 아무 방향이나 누르는 비율 (실수)
       depth    : 몇 수 앞까지 내다보는지
       samples  : 새 블록이 나올 자리를 몇 가지로 가정해 보는지
       aware    : 오염 블록을 일부러 치우려는 정도
       hidden   : true 인 단계는 목록에 없고, 맨 오른쪽 단계를 네 번 누르면 나타남 */
    ai: [
      { id: 'w', unit: 'W', name: '와트', rank: '초보', hint: '꼬마전구 하나를 켜는 힘', color: '#B4F05A',
        interval: 1300, noise: 0.5, depth: 1, samples: 1, aware: 0 },
      { id: 'kw', unit: 'kW', name: '킬로와트', rank: '중수', hint: '전자레인지 한 대를 돌리는 힘', color: '#FFD23F',
        interval: 820, noise: 0.25, depth: 1, samples: 1, aware: 4 },
      { id: 'mw', unit: 'MW', name: '메가와트', rank: '고수', hint: '풍력발전기 한 기가 내는 힘', color: '#FF9A4D',
        interval: 560, noise: 0.1, depth: 1, samples: 2, aware: 10 },
      { id: 'gw', unit: 'GW', name: '기가와트', rank: '초고수', hint: '원자력발전소 한 기가 내는 힘', color: '#FF7BAA',
        interval: 360, noise: 0.02, depth: 2, samples: 2, aware: 12 },
      { id: 'tw', unit: 'TW', name: '테라와트', rank: '신', hint: '인류 전체가 쓰는 전기만큼', color: '#FFD23F', hidden: true,
        interval: 250, noise: 0, depth: 3, samples: 2, aware: 14 }
    ],

    /* 전시용 자동 초기화: 이 시간(초) 동안 아무 입력이 없으면 도감과 점수를 지우고 시작 화면으로.
       0 이면 끔. 박물관 키오스크에서는 90 정도를 권장 */
    idleResetSec: 0,

    /* 소리 (js/sound.js). 화면 왼쪽 아래 버튼이나 M 키로 켜고 끌 수 있고, 한 번 바꾸면 그 선택이 기억됨.
       bgm, sfx : 처음 켰을 때 배경 음악과 효과음을 켜 둘지
       volume   : 전체 크기 (0 ~ 1)
       bgmVolume, sfxVolume : 음악과 효과음 각각의 크기 (0 ~ 1) */
    sound: { bgm: true, sfx: true, volume: 0.8, bgmVolume: 0.6, sfxVolume: 1 },

    storageKey: 'electric2048.v1'
  };

  /* ───────── 아이콘 ───────── */
  var K = '#0B1020';
  var st = 'stroke="' + K + '" stroke-width="3" stroke-linejoin="round"';
  function I(inner) {
    return '<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + inner + '</svg>';
  }
  var ICON = {
    wood: I('<path d="M24 5 C29 12 35 17 35 25 A11 11 0 0 1 13 25 C13 20 16 17 18 12 C20 15 21 16 22 17 C22 12 23 9 24 5 Z" fill="#FF8A3D" ' + st + '/><path d="M24 19 C27 23 29 25 29 28 A5 5 0 0 1 19 28 C19 25 22 23 24 19 Z" fill="#FFD23F"/><path d="M8 43 L40 36 M8 36 L40 43" stroke="' + K + '" stroke-width="8" stroke-linecap="round"/><path d="M8 43 L40 36 M8 36 L40 43" stroke="#E0A86C" stroke-width="3.5" stroke-linecap="round"/>'),
    coal: I('<path d="M9 31 L15 15 L29 10 L40 20 L39 35 L23 41 Z" fill="#1E2029" ' + st + '/><path d="M15 15 L24 24 L40 20 M24 24 L23 41" stroke="' + K + '" stroke-width="2.5" stroke-linejoin="round"/><path d="M19 17 L27 14 M30 31 L35 29" stroke="#AEB3C7" stroke-width="3" stroke-linecap="round"/>'),
    oil: I('<path d="M24 5 C30 15 37 22 37 30 A13 13 0 0 1 11 30 C11 22 18 15 24 5 Z" fill="#1E2029" ' + st + '/><path d="M17 30 A7 7 0 0 0 23 37" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>'),
    gas: I('<path d="M24 4 C29 11 34 16 34 24 A10 10 0 0 1 14 24 C14 16 19 11 24 4 Z" fill="#8FE3FF" ' + st + '/><path d="M24 17 C26 21 28 23 28 26 A4 4 0 0 1 20 26 C20 23 22 21 24 17 Z" fill="#FFFFFF"/><rect x="10" y="37" width="28" height="7" rx="3.5" fill="#FFFFFF" stroke="' + K + '" stroke-width="3"/>'),
    hydro: I('<path d="M6 19 Q12 11 18 19 T30 19 T42 19" stroke="' + K + '" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 19 Q12 11 18 19 T30 19 T42 19" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 34 Q12 26 18 34 T30 34 T42 34" stroke="' + K + '" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 34 Q12 26 18 34 T30 34 T42 34" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'),
    nuclear: I('<ellipse cx="24" cy="24" rx="20" ry="8" stroke="' + K + '" stroke-width="3"/><ellipse cx="24" cy="24" rx="20" ry="8" stroke="' + K + '" stroke-width="3" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="20" ry="8" stroke="' + K + '" stroke-width="3" transform="rotate(120 24 24)"/><circle cx="24" cy="24" r="5.5" fill="#FFFFFF" stroke="' + K + '" stroke-width="3"/>'),
    wind: I('<path d="M24 22 L24 44" stroke="' + K + '" stroke-width="4" stroke-linecap="round"/><path d="M24 22 L24 4 M24 22 L8.4 31 M24 22 L39.6 31" stroke="' + K + '" stroke-width="9" stroke-linecap="round"/><path d="M24 22 L24 4 M24 22 L8.4 31 M24 22 L39.6 31" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/><circle cx="24" cy="22" r="4" fill="#FFD23F" stroke="' + K + '" stroke-width="2.5"/>'),
    solar: I('<circle cx="24" cy="11" r="6" fill="#FF8A3D" stroke="' + K + '" stroke-width="3"/><path d="M12 11 H9 M39 11 H36 M14.5 3.5 L16.5 5.5 M33.5 3.5 L31.5 5.5" stroke="' + K + '" stroke-width="2.5" stroke-linecap="round"/><path d="M11 24 H37 L44 43 H4 Z" fill="#2F6BEB" ' + st + '/><path d="M24 24 V43 M7.5 33.5 H40.5" stroke="' + K + '" stroke-width="2.5"/>'),
    hydrogen: I('<path d="M16 28 L35 18" stroke="' + K + '" stroke-width="5" stroke-linecap="round"/><circle cx="15" cy="29" r="10.5" fill="#FFFFFF" stroke="' + K + '" stroke-width="3"/><circle cx="36" cy="17" r="8" fill="#FFFFFF" stroke="' + K + '" stroke-width="3"/><path d="M11.5 25 V33 M11.5 29 H18.5 M18.5 25 V33" stroke="' + K + '" stroke-width="2.5" stroke-linecap="round"/><path d="M33.5 14 V20 M33.5 17 H38.5 M38.5 14 V20" stroke="' + K + '" stroke-width="2.2" stroke-linecap="round"/>'),
    ess: I('<rect x="5" y="13" width="34" height="22" rx="5" fill="#FFFFFF" stroke="' + K + '" stroke-width="3"/><rect x="39" y="19" width="5" height="10" rx="2" fill="' + K + '"/><rect x="10" y="18" width="6" height="12" rx="1.5" fill="#1FA34A"/><rect x="19" y="18" width="6" height="12" rx="1.5" fill="#1FA34A"/><rect x="28" y="18" width="6" height="12" rx="1.5" fill="#1FA34A"/>'),
    fusion: I('<path d="M24 2 L29 19 L46 24 L29 29 L24 46 L19 29 L2 24 L19 19 Z" fill="#FF4D8D" ' + st + '/><circle cx="24" cy="24" r="9" fill="#FFD23F" stroke="' + K + '" stroke-width="3"/>'),
    cloud: I('<path d="M14 37 A8.5 8.5 0 0 1 12 20.5 A11 11 0 0 1 33 17 A11 11 0 0 1 36 37 Z" fill="#D1D5DB" ' + st + '/>')
  };

  /* 분류 태그 색 */
  window.KIND_COLOR = {
    '전통 연료': '#F3C892',
    '화석연료': '#D5D8E2',
    '재생에너지': '#8FE9C0',
    '저탄소 전기': '#B4F05A',
    '저장·운반': '#FFC2DA',
    '미래 에너지': '#FFE27A'
  };

  /* ───────── 에너지 11종 ─────────
   * v      : 블록 숫자
   * sub    : 이름 옆에 작게 붙는 풀이 (없어도 됨)
   * short  : 처음 발견했을 때 알림창에 나오는 두 문장
   * what   : 도감 "어떤 에너지일까?"
   * good   : 도감 "좋은 점"
   * think  : 도감 "생각할 점"
   * local  : 도감 "우리 주변에서는?"
   * source : 화면에 작게 표시되는 출처. 비어 있으면 표시하지 않음 (README의 확인 목록 참고)
   */
  window.ENERGY = [
    {
      v: 2, name: '장작', kind: '전통 연료', era: '수십만 년 전부터',
      bg: '#9A6233', fg: '#FFFFFF', icon: ICON.wood,
      short: '인류가 처음 다룬 에너지, 불이에요. 나무를 태워 음식을 익히고 추위와 어둠을 이겨 냈어요.',
      what: '나무 같은 식물을 태워서 열과 빛을 얻어요. 불을 다루게 된 인류는 음식을 익혀 먹고, 추운 곳에서도 살 수 있게 됐어요.',
      good: '주변에서 구하기 쉽고, 특별한 기계 없이도 쓸 수 있어요.',
      think: '연기가 건강에 해롭고, 나무를 너무 많이 베면 숲이 사라져요.',
      local: '옛집의 아궁이와 온돌은 장작의 열을 오래 쓰는 지혜였어요.',
      source: []
    },
    {
      v: 4, name: '석탄', kind: '화석연료', era: '18세기 산업혁명부터',
      bg: '#4A4E5E', fg: '#FFFFFF', icon: ICON.coal,
      short: '아주 오래전 식물이 땅속에서 변한 검은 돌이에요. 증기기관을 돌려 산업혁명을 일으켰어요.',
      what: '수억 년 전 식물이 땅속에 묻혀 열과 압력을 받아 만들어졌어요. 태우면 큰 열이 나와 증기기관과 발전소를 돌려요.',
      good: '많은 에너지를 싸게, 꾸준히 얻을 수 있어요.',
      think: '화석연료 가운데 이산화탄소와 미세먼지가 가장 많이 나와요.',
      local: '전남 화순에는 118년 동안 석탄을 캔 화순탄광이 있었고, 2023년에 문을 닫았어요.',
      source: [{ label: '뉴시스 2023.6.30', url: 'https://www.newsis.com/view/NISX20230630_0002359085' }]
    },
    {
      v: 8, name: '석유', kind: '화석연료', era: '19세기 후반부터',
      bg: '#6D3FC4', fg: '#FFFFFF', icon: ICON.oil,
      short: '땅속에서 뽑아 올린 액체 연료예요. 자동차와 비행기를 움직이고 플라스틱의 원료가 돼요.',
      what: '아주 오래전 바다 생물이 땅속에서 변한 액체예요. 정제하면 휘발유, 경유, 항공유가 되고 플라스틱과 옷감의 원료도 돼요.',
      good: '작은 부피에 많은 에너지가 담겨 있고, 액체라서 옮기기 쉬워요.',
      think: '태우면 이산화탄소가 나오고, 묻힌 양에 한계가 있어요.',
      local: '전남 여수에는 석유로 연료와 플라스틱 원료를 만드는 큰 산업단지가 있어요.',
      source: []
    },
    {
      v: 16, name: '천연가스', kind: '화석연료', era: '20세기부터',
      bg: '#2F6BEB', fg: '#FFFFFF', icon: ICON.gas,
      short: '땅속에서 나오는 기체 연료예요. 가스레인지와 보일러, 발전소에서 써요.',
      what: '주성분은 메탄이에요. 영하 162도로 차갑게 해서 액체(LNG)로 만들면 부피가 600분의 1로 줄어 배로 실어 올 수 있어요.',
      good: '석탄보다 이산화탄소와 미세먼지가 적게 나오고, 발전소를 빨리 켜고 끌 수 있어요.',
      think: '그래도 화석연료라 이산화탄소가 나오고, 새어 나간 메탄은 강한 온실가스예요.',
      local: '집에서 쓰는 도시가스가 바로 천연가스예요. 우리나라는 거의 모두 수입해요.',
      source: []
    },
    {
      v: 32, name: '수력', kind: '재생에너지', era: '1880년대부터',
      bg: '#0E8FA8', fg: '#FFFFFF', icon: ICON.hydro,
      short: '높은 곳의 물이 떨어지는 힘으로 발전기를 돌려요. 가장 오래된 재생에너지 발전이에요.',
      what: '댐에 가둔 물을 아래로 떨어뜨려 수차(터빈)를 돌리고, 그 힘으로 전기를 만들어요.',
      good: '연료가 필요 없고, 필요할 때 빠르게 전기를 만들 수 있어요.',
      think: '댐을 지으면 마을과 숲이 물에 잠기고, 강의 생태계가 바뀌어요.',
      local: '전남 보성에는 1937년에 지어진 보성강 수력발전소가 있어요.',
      source: [{ label: '한국민족문화대백과사전 「보성강댐」', url: 'https://encykorea.aks.ac.kr/Article/E0023401' }]
    },
    {
      v: 64, name: '원자력', kind: '저탄소 전기', era: '1950년대부터',
      bg: '#FF8A5B', fg: '#0B1020', icon: ICON.nuclear,
      short: '우라늄 원자핵이 쪼개질 때 나오는 열로 전기를 만들어요. 전기를 만드는 동안 이산화탄소가 거의 나오지 않아요.',
      what: '우라늄 원자핵이 둘로 쪼개질 때(핵분열) 나오는 열로 물을 끓이고, 그 증기로 터빈을 돌려 전기를 만들어요.',
      good: '전기를 만드는 동안 이산화탄소가 거의 안 나오고, 날씨와 상관없이 꾸준히 발전해요.',
      think: '사용후핵연료를 아주 오랫동안 안전하게 보관해야 하고, 사고가 없도록 철저히 관리해야 해요.',
      local: '전남 영광에는 한빛 원자력발전소가 있어요.',
      source: []
    },
    {
      v: 128, name: '풍력', kind: '재생에너지', era: '1980년대부터',
      bg: '#9BE7F5', fg: '#0B1020', icon: ICON.wind,
      short: '바람이 커다란 날개를 돌려 전기를 만들어요. 바람이 센 바다 위에도 세워요.',
      what: '바람이 날개(블레이드)를 돌리면 그 회전으로 발전기가 전기를 만들어요. 바람이 세고 고른 바다 위에 세우기도 해요.',
      good: '연료가 필요 없고, 전기를 만들 때 이산화탄소가 나오지 않아요.',
      think: '바람이 약하면 전기가 줄어요. 소음, 경관, 어업에 주는 영향을 주민과 함께 살펴야 해요.',
      local: '전남 신안 자은도 앞바다에서는 2025년부터 해상풍력 단지가 전기를 만들고 있어요.',
      source: [{ label: '한국경제 2025.5.21', url: 'https://www.hankyung.com/article/202505216930h' }]
    },
    {
      v: 256, name: '태양광', kind: '재생에너지', era: '2000년대부터',
      bg: '#FFD23F', fg: '#0B1020', icon: ICON.solar,
      short: '햇빛을 받으면 전기가 흐르는 태양전지로 발전해요. 지붕 위에도 설치할 수 있어요.',
      what: '태양전지는 빛을 받으면 전기가 흐르는 반도체로 만들어요. 움직이는 부품 없이 햇빛을 곧바로 전기로 바꿔요.',
      good: '연료가 필요 없고, 지붕이나 주차장처럼 가까운 곳에서 전기를 만들 수 있어요.',
      think: '밤과 흐린 날에는 전기가 줄어요. 넓은 땅이 필요해서 농지나 숲과 어떻게 나눌지 함께 정해야 해요.',
      local: '햇빛이 좋은 전남에는 태양광 발전소가 많이 모여 있어요.',
      source: []
    },
    {
      v: 512, name: '수소', kind: '저장·운반', era: '지금 커 가는 중',
      bg: '#FF9EC4', fg: '#0B1020', icon: ICON.hydrogen,
      short: '에너지를 담아 옮기는 운반 수단이에요. 쓸 때는 물만 나와요.',
      what: '수소는 에너지원이 아니라, 다른 에너지로 만들어서 담아 두는 그릇이에요. 연료전지에 넣으면 산소와 만나 전기와 물이 돼요.',
      good: '쓸 때 이산화탄소가 나오지 않고, 에너지를 오래 저장하거나 멀리 옮길 수 있어요.',
      think: '지금은 대부분 천연가스로 만들어서 이산화탄소가 나와요. 재생에너지로 만든 그린수소가 늘어야 해요.',
      local: '나주의 한국에너지공대(KENTECH)에서도 수소 에너지를 연구해요.',
      source: []
    },
    {
      v: 1024, name: 'ESS', sub: '에너지 저장 장치', kind: '저장·운반', era: '지금 커 가는 중',
      bg: '#B4F05A', fg: '#0B1020', icon: ICON.ess,
      short: '남는 전기를 커다란 배터리에 담아 두었다가 필요할 때 꺼내 써요. 태양광과 풍력의 단짝이에요.',
      what: 'ESS는 에너지 저장 장치예요. 전기가 남을 때 배터리에 채워 두고, 모자랄 때 내보내요.',
      good: '들쭉날쭉한 태양광과 풍력의 전기를 고르게 만들어 주고, 정전을 막는 데 도움이 돼요.',
      think: '배터리에 들어가는 광물을 캐는 문제와 다 쓴 배터리를 재활용하는 문제가 있고, 화재 안전도 중요해요.',
      local: '낮에 남는 전기를 담아 저녁에 쓰는 ESS는 태양광이 많은 전남에 특히 필요해요.',
      source: []
    },
    {
      v: 2048, name: '핵융합', kind: '미래 에너지', era: '아직 연구 중',
      bg: '#FFFFFF', fg: '#0B1020', icon: ICON.fusion,
      short: '태양이 빛나는 원리예요. 가벼운 원자핵이 합쳐질 때 큰 에너지가 나와요. 아직 연구 중인 미래 에너지예요.',
      what: '수소 같은 가벼운 원자핵을 1억 도가 넘는 온도에서 합치면 큰 에너지가 나와요. 그래서 인공태양이라고 불러요.',
      good: '연료를 바닷물에서 얻을 수 있고, 발전할 때 이산화탄소가 나오지 않아요.',
      think: '1억 도의 플라스마를 오래 가두는 기술이 아직 완성되지 않았어요. 우리나라 KSTAR는 2024년에 48초를 기록했어요.',
      local: '나주는 2025년, 인공태양 연구시설이 들어설 곳으로 정해졌어요.',
      source: [
        { label: '전자신문 2025.12.11', url: 'https://www.etnews.com/20251211000036' },
        { label: 'Space.com 2024 (KSTAR)', url: 'https://www.space.com/nuclear-fusion-reactor-south-korea-runs-48-seconds' }
      ]
    }
  ];

  /* ───────── 오염 블록 ───────── */
  window.POLLUTION = {
    name: '오염', bg: '#5B6170', fg: '#FFFFFF', icon: ICON.cloud,
    title: '오염 블록',
    body: '석탄, 석유, 천연가스 블록을 합칠 때마다 탄소 게이지가 차요. 게이지가 가득 차면 오염 블록이 생겨요. 오염 블록은 합쳐지지 않고 자리만 차지해요.',
    tip: '수력부터 그 뒤의 블록을 합치면 오염 블록이 하나 사라져요.',
    real: '한번 나온 이산화탄소는 공기 중에 아주 오래 남아요. 그래서 처음부터 덜 내보내는 것이 중요해요.'
  };

  /* ───────── 그 밖의 글 ───────── */
  window.TEXT = {
    tips: {
      start: '같은 숫자끼리 합치면 새 에너지 발견!',
      firstMerge: '좋아! 계속 합쳐서 더 큰 에너지를 만들어 봐',
      cleaned: '발견 보너스! 작은 블록을 정리했어',
      carbonOn: '이제부터 화석연료를 합치면 탄소가 쌓여',
      carbonHigh: '탄소 게이지가 거의 찼어. 조심!',
      polluted: '수력 이상을 합치면 오염이 사라져',
      cleared: '오염 블록 하나 정리 완료!',
      near: '핵융합까지 얼마 안 남았어!',
      stuck: '그쪽으로는 움직일 수 없어'
    },
    win: {
      ribbon: '핵융합 성공!',
      title: '인공태양이 켜졌어요',
      body: '장작에서 핵융합까지, 열한 가지 에너지를 모두 지나왔어요.',
      realTitle: '실제로는?',
      real: '게임에서는 옛 에너지가 판에서 사라지지만 실제로는 그렇지 않아요. 2025년 세계 석탄 사용량은 역사상 가장 많았어요. 새 에너지는 옛 에너지를 밀어내기보다 그 위에 더해져 왔어요. 그래서 무엇을 줄이고 무엇을 늘릴지 함께 정하는 일이 중요해요.',
      source: [{ label: '국제에너지기구(IEA) Coal 2025', url: 'https://www.iea.org/reports/coal-2025/executive-summary' }]
    },
    versus: {
      rules: [
        '수력(32)부터, 내가 블록을 합치면 상대의 탄소 게이지가 차요. 큰 블록일수록 많이 차요.',
        '게이지 네 칸이 차면 오염 블록이 예고돼요. 예고를 받은 사람이 두 번 움직이면 떨어져요.',
        '오염 블록 바로 옆에서 블록을 합치면 그 오염이 사라져요.',
        '핵융합을 먼저 만들거나, 상대가 더 움직일 수 없으면 승리!'
      ],
      endFusion: '핵융합을 먼저 완성했어요',
      endStuck: '{loser}의 판이 꽉 막혔어요',
      endGod: '{name}를 꺾었어요! 진짜 에너지의 신',
      realTitle: '실제로는?',
      real: '게임에서는 내가 내보낸 오염이 상대에게만 가요. 하지만 실제 온실가스는 지구 전체의 공기에 섞여서, 누가 내보냈든 모두에게 영향을 줘요. 그래서 기후 문제는 여러 나라가 함께 풀어야 해요.'
    },
    over: {
      ribbon: '게임 끝!',
      title: '더 움직일 수 없어요',
      body: '이번에는 {name}까지 만들었어요. 다시 도전해서 핵융합까지 가 봐요!',
      realTitle: '도움말',
      real: '큰 블록을 한쪽 구석에 모아 두면 합치기 쉬워요. 판이 가득 차기 전에 작은 블록부터 합쳐 보세요.'
    }
  };
})();
