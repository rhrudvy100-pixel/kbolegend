let apiKey=""; let chatHistory=[]; let loadingTimer; 
let pendingInitMsg = null; 
lastUserDisplay = "";
let globalState = {
    msg_history: [], insta_history: [], gallery: [],
    lastTeamInfo: null, lastStats: null, lastPos: '타자',
    actionPoints: 2, condition: 100, 
    assets: { car: null, house: null, cloth: null, adult: null },
    funds: 0, salary: 30000000,
    heroineList: [], deletedHeroines: [],
    injury: { type: null, severity: null, days: 0 },
    isRecallMode: false, isDateMode: false,
    
    dayCount: 0, 
    currentYear: 2026,
    neglectStack: 0,
    financials: { income: 0, expense: 0 },
    ledger: [], 

    isRetired: false,
    playerProfile: { 
        age: 20, height: 0, weight: 0, hand: "", form: "", team: "",
        serviceYears: 0,      
        contract: { type: 'rookie', yearsLeft: 1, amount: 30000000, totalAmount: 0 }
    },
    teamData: { standings: [], roster: [] },
    schedule: { matchups: [], seriesDay: 0 },
    
    postseason: {
        initialized: false, 
        seeds: {},         
        stage: 'NONE',      
        scores: { home: 0, away: 0 }, 
        winner: null        
    }
};
let lastKnownStats = {};
let lastKnownSecret = {};
let currentMode = '';
let currentMsgId = ''; let currentChoices = []; let isMenuMinimized = false;

function formatKoreanMoney(amount) {
    if(!amount) return "0원";
    if(amount >= 100000000) {
        let uk = Math.floor(amount / 100000000);
        let man = Math.floor((amount % 100000000) / 10000);
        return `${uk}억 ${man>0 ? man.toLocaleString()+'만' : ''}원`;
    }
    return (amount/10000).toLocaleString() + '만원';
}

function getFormattedDate(offsetDays) {
    const baseDate = new Date(2026, 0, 1);
    const targetDate = new Date(baseDate);
    targetDate.setDate(baseDate.getDate() + offsetDays);
    
    const y = targetDate.getFullYear();
    const m = targetDate.getMonth() + 1;
    const d = targetDate.getDate();
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayName = days[targetDate.getDay()];
    if(y > globalState.currentYear) {
        globalState.currentYear = y;
        if(d === 1) { globalState.financials = { income: 0, expense: 0 }; globalState.ledger = [];
        }
    }
    return `${y.toString().slice(2)}.${m}.${d}.${dayName}`;
}

function getSeasonInfo(offsetDays = globalState.dayCount) {
    const baseDate = new Date(2026, 0, 1);
    const currentDate = new Date(baseDate);
    currentDate.setDate(baseDate.getDate() + offsetDays);

    const month = currentDate.getMonth() + 1;
    const day = currentDate.getDate();
    const weekDay = currentDate.getDay(); 

    let kboPeriod = '비시즌/개인훈련';
    let isGameDay = false;
    const isMonday = (weekDay === 1);
    // [1] 스프링캠프 및 시범경기
    if (month === 2 || (month === 3 && day <= 9)) { 
        kboPeriod = '스프링 캠프';
        isGameDay = false; 
    }
    else if (month === 3 && day >= 10 && day <= 19) { 
        kboPeriod = '시범 경기';
        isGameDay = true; 
    }
    else if (month === 3 && day >= 20) {
        kboPeriod = '정규 시즌 (개막)';
        isGameDay = !isMonday;
    }
    // [2] 정규 시즌 (4월~9월)
    else if (month >= 4 && month <= 9) {
        if (month === 7 && day >= 14 && day <= 17) {
            kboPeriod = '올스타 브레이크';
            isGameDay = false;
        } else {
            kboPeriod = '정규 시즌';
            isGameDay = !isMonday;
        }
    }
    // [3] 10월: 포스트시즌
    else if (month === 10) { 
        if (day === 1) { kboPeriod = 'PS: 정규시즌 종료/이동일'; isGameDay = false; }
        else if (day >= 2 && day <= 3) { kboPeriod = '와일드카드 결정전 (WC)'; isGameDay = true; }
        else if (day === 4) { kboPeriod = 'PS: 준PO 미디어데이'; isGameDay = false; }
        else if (day >= 5 && day <= 8) { kboPeriod = '준플레이오프 (Semi-PO)'; isGameDay = true; }
        else if (day >= 9 && day <= 12) { kboPeriod = 'PS: 휴식/PO 준비'; isGameDay = false; }
        else if (day >= 13 && day <= 19) { kboPeriod = '플레이오프 (PO)'; isGameDay = true; }
        else if (day === 20) { kboPeriod = 'PS: KS 미디어데이'; isGameDay = false; }
        else if (day >= 21 && day <= 29) { kboPeriod = '한국시리즈 (KS)'; isGameDay = true; }
        else { kboPeriod = '포스트 시즌 종료'; isGameDay = false; }
    }
    // [4] 스토브리그
    else { 
        if (month === 1) kboPeriod = '비시즌: 개인 훈련 (본가 휴식)';
        else kboPeriod = '비시즌 (스토브리그)';
        isGameDay = false; 
    }
    
    let univSchedule = "학기 중 (수업/시험)";
    if ((month === 12 && day >= 21) || month === 1 || month === 2) univSchedule = "❄️ 겨울 방학";
    else if (month >= 6 && day >= 21 && month <= 8) univSchedule = "☀️ 여름 방학";
    return { 
        period: kboPeriod, 
        isGameDay: isGameDay, 
        univ_schedule: univSchedule,
        dateObj: currentDate
    };
}
function getTeamCity(teamName) {
    if(['LG','Doosan','Kiwoom'].includes(teamName)) return '서울';
    if(teamName === 'SSG') return '인천';
    if(teamName === 'KT') return '수원';
    if(teamName === 'Samsung') return '대구';
    if(teamName === 'Lotte') return '부산';
    if(teamName === 'KIA') return '광주';
    if(teamName === 'Hanwha') return '대전';
    if(teamName === 'NC') return '창원';
    return '서울';
}

function getPlayerCurrentLoc() {
    const date = new Date(2026, 0, 1);
    date.setDate(date.getDate() + globalState.dayCount);
    const m = date.getMonth() + 1;

    if (m === 2) return { city: "해외 (스프링캠프)", zone: "Abroad" };
    if (m === 12 || m === 1) {
        if (globalState.assets && globalState.assets.house) {
            const house = globalState.assets.house;
            const loc = house.loc || "서울";
            return { city: `${loc} (${house.name})`, zone: getZone(loc) };
        }
        const hometown = globalState.playerProfile.hometown || "서울"; 
        return { city: `${hometown} (본가)`, zone: getZone(hometown) };
    }

    const teamCity = getTeamCity(globalState.playerProfile.team);
    return { city: `${teamCity} (구단 숙소)`, zone: getPlayerTeamZone() };
}
function isGameDay() { return getSeasonInfo().isGameDay; }

function getTimeFromAP() {
    if(globalState.actionPoints === 2) return "07:00";
    if(globalState.actionPoints === 1) return "13:00";
    return "22:00";
}

function getConditionStatus(val) {
    if(val >= 90) return "[상태: 최상 - 훈련/경기 대성공, 부상 면역]";
    if(val >= 70) return "[상태: 좋음 - 정상 효율]";
    if(val >= 40) return "[상태: 보통 - 효율 80%, 부상 위험 약간]";
    if(val >= 20) return "[상태: 나쁨 - 효율 50%, 부상 위험 높음]";
    return "[상태: 최악 - 훈련 불가, 경기 망함, 부상 위험 극심]";
}

// --- LOCATION & DISTANCE LOGIC ---
function getZone(city) {
    if(!city) return 'Unknown';
    if(['제주'].some(c => city.includes(c))) return 'Jeju';
    if(['해외','미국','일본','유럽','하와이','괌'].some(c => city.includes(c))) return 'Abroad';
    
    if(['서울','인천','수원','성남','고양','용인','부천','안양','남양주','화성'].some(c => city.includes(c))) return 'Sudogwon';
    if(['부산','대구','울산','창원','경산','포항'].some(c => city.includes(c))) return 'Gyeongsang';
    if(['광주','전주','익산','순천'].some(c => city.includes(c))) return 'Jeolla';
    if(['대전','청주','천안','세종'].some(c => city.includes(c))) return 'Chungcheong';
    
    return 'Sudogwon';
}

function getPlayerTeamZone() {
    const team = globalState.playerProfile.team;
    if(['LG','Doosan','Kiwoom','SSG','KT'].includes(team)) return 'Sudogwon';
    if(['Lotte','Samsung','NC'].includes(team)) return 'Gyeongsang';
    if(['KIA'].includes(team)) return 'Jeolla';
    if(['Hanwha'].includes(team)) return 'Chungcheong';
    return 'Sudogwon';
}

function getHeroineCurrentStatus(h) {
    const season = getSeasonInfo(globalState.dayCount);
    const isVacation = season.univ_schedule.includes("방학");
    
    if (isVacation) {
        const seed = h.id.charCodeAt(0) + globalState.dayCount;
        const randomVal = Math.sin(seed) * 10000;
        const isTravel = (randomVal - Math.floor(randomVal)) < 0.1;
        if (isTravel) {
            const destinations = ["제주도 여행", "일본 여행", "유럽 여행", "미국 여행", "부산 여행"];
            const dest = destinations[Math.floor(Math.abs(randomVal * 10)) % destinations.length];
            return { loc: dest, zone: getZone(dest), state: "✈️ 여행 중" };
        }
        return { loc: h.hometown, zone: getZone(h.hometown), state: "🏠 본가(방학)" };
    }
    
    let uniLoc = "서울";
    if(h.job_detail.includes("부산")) uniLoc = "부산";
    else if(h.job_detail.includes("경북") || h.job_detail.includes("대구")) uniLoc = "대구";
    else if(h.job_detail.includes("전남") || h.job_detail.includes("광주")) uniLoc = "광주";
    else if(h.job_detail.includes("충남") || h.job_detail.includes("대전")) uniLoc = "대전";
    else if(h.job_detail.includes("인하")) uniLoc = "인천";
    return { loc: uniLoc, zone: getZone(uniLoc), state: "🏫 학기 중" };
}

// --- LEDGER SYSTEM ---
function addTransaction(type, desc, amount) {
    if(amount <= 0) return;
    const date = getFormattedDate(globalState.dayCount);
    globalState.ledger.push({ date, type, desc, amount });
    
    if(type === 'income') globalState.financials.income += amount;
    else globalState.financials.expense += amount;
    document.getElementById('ui-income').innerText = `+${formatKoreanMoney(globalState.financials.income)}`;
    document.getElementById('ui-expense').innerText = `-${formatKoreanMoney(globalState.financials.expense)}`;
}

function showLedger(type) {
    const modal = document.getElementById('ledger-modal');
    const list = document.getElementById('ledger-list');
    const header = document.getElementById('ledger-header');
    
    modal.style.display = 'flex';
    header.innerText = type === 'income' ? '📈 이번 달 수입 내역' : '📉 이번 달 지출 내역';
    list.innerHTML = "";
    const items = globalState.ledger.filter(l => l.type === type).reverse(); 
    if(items.length === 0) {
        list.innerHTML = "<div style='text-align:center; color:#666; padding:20px;'>내역이 없습니다.</div>";
        return;
    }
    items.forEach(i => {
        const colorClass = type === 'income' ? 'amt-plus' : 'amt-minus';
        const sign = type === 'income' ? '+' : '-';
        list.innerHTML += `
            <div class="ledger-item">
                <div class="ledger-date">${i.date}</div>
                <div class="ledger-desc">${i.desc}</div>
                <div class="ledger-amt ${colorClass}">${sign}${formatKoreanMoney(i.amount)}</div>
            </div>
        `;
    });
}

// --- TITLE SCREEN LOGIC (STEPS) ---
function verifyApiKey() {
    const keyInput = document.getElementById('title-api-key').value.trim();
    if(keyInput.length < 10) { alert("유효한 API Key를 입력하세요."); return; }
    apiKey = keyInput;
    document.getElementById('title-step-1').classList.remove('active');
    document.getElementById('title-step-2').classList.add('active');
}

function checkApiAndAction(mode) {
    if(mode === 'new') {
        document.getElementById('title-screen').style.display = 'none';
        document.getElementById('wizard-overlay').style.display = 'flex';
    } else { openSlotUI('load'); }
}

function nextStep(id) { 
    document.querySelectorAll('.step-screen').forEach(e => e.classList.remove('active'));
    document.getElementById('step-' + id).classList.add('active'); 
}
function changePos() {
    const v=document.getElementById('p-pos').value;
    if(v === '타자') {
        document.getElementById('batter-opts').style.display = 'block';
        document.getElementById('pitcher-opts').style.display = 'none';
    } else {
        document.getElementById('batter-opts').style.display = 'none';
        document.getElementById('pitcher-opts').style.display = 'block';
    }
}

function generateRandomHeroine(initLove, p_hometown, customOpts) {
    const lastNames = ["김","이","박","최","정","강","조","윤","장","임","한","오","서","신","권","황","안","송","전","홍","유","고","문","양","손"];
    const firstNames = ["서연","지우","민지","수진","지은","하은","윤아","예은","지아","서현","소율","다은","유진","수빈","지원","아린","하윤","서아","지안","나은","예지","시은","혜진","가영","민서"];
    const name = lastNames[Math.floor(Math.random()*lastNames.length)] + firstNames[Math.floor(Math.random()*firstNames.length)];
    const majorCities = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "수원", "창원", "고양", "용인", "성남", "부천", "청주", "안산", "전주", "천안", "남양주", "화성", "안양"];
    const universities = ["고려대", "연세대", "성균관대", "한양대", "경성대", "동국대", "인하대", "단국대", "원광대", "동아대", "이화여대", "숙명여대", "중앙대", "경희대", "홍익대"];
    
    const hometown = p_hometown ? p_hometown : majorCities[Math.floor(Math.random() * majorCities.length)];
    
    const personalities = ["청순가련", "활발/비글", "도도/시크", "4차원/엉뚱", "츤데레", "메가데레", "털털/형제", "지적/냉철", "소심/부끄럼", "소악마", "모성애/누나", "욕쟁이", "헌신/천사"];
    const vibes = ["청순/러블리", "섹시/글래머", "스트릿/힙합", "심플/놈코어", "스포티/애슬레저", "편안/홈웨어"];
    
    let personality = personalities[Math.floor(Math.random() * personalities.length)];
    if(customOpts && customOpts.pers && customOpts.pers !== 'Random') personality = customOpts.pers;

    let vibe = vibes[Math.floor(Math.random() * vibes.length)];
    if(customOpts && customOpts.appe && customOpts.appe !== 'Random') vibe = customOpts.appe;

    const hairLen = ["숏컷", "귀밑 3cm 단발", "턱선에 맞춘 칼단발", "목선을 덮는 중단발", "쇄골까지 오는", "어깨선에 닿는", "가슴 윗선까지 오는", "가슴을 덮는", "등 중간까지 오는", "허리까지 내려오는", "엉덩이를 덮는 장발", "비대칭 언밸런스", "층을 많이 낸", "앞머리가 있는(풀뱅)", "여신 앞머리(사이드뱅)가 있는"];
    const hairCol = ["칠흑같은 흑발", "자연 흑발", "블루 블랙", "다크 브라운", "모카 브라운", "초코 브라운", "딥 다크 그레이", "부드러운 갈색", "밀크 브라운", "골드 브라운", "오렌지 브라운", "카키 브라운", "매트 브라운", "애쉬 브라운", "코토리 베이지", "헤이즐넛", "밝은 금발", "백금발(플래티넘)", "애쉬 블론드", "샌드 베이지", "화이트 블론드", "레드 와인", "체리 레드", "로즈 골드", "애쉬 핑크", "베이비 핑크", "라벤더 애쉬", "바이올렛", "딥 보르도", "애쉬 그레이", "애쉬 블루", "미드나잇 블루", "딥 그린", "민트 그레이", "옴브레(그라데이션)", "시크릿 투톤", "발레아쥬", "이어링 염색"];
    const hairSty = ["찰랑거리는 생머리", "볼륨 매직", "슬릭컷", "태슬컷", "굵은 웨이브", "글램펌", "엘리자벳펌", "젤리펌", "히피펌", "물결펌", "S컬펌", "C컬펌", "CS컬펌", "빌드펌", "구름펌", "레이어드컷", "허쉬컷", "히메컷", "울프컷", "샤기컷", "포니테일", "반묶음", "높게 묶은 똥머리", "양갈래(트윈테일)", "로우 번"];
    const hairDesc = `${hairLen[Math.floor(Math.random()*hairLen.length)]} ${hairCol[Math.floor(Math.random()*hairCol.length)]} ${hairSty[Math.floor(Math.random()*hairSty.length)]}`;
    
    const eyes = ["고양이상", "강아지상", "여우상", "토끼상", "사슴상"];
    const faceVibe = ["도도한", "순둥한", "청순한", "섹시한", "지적인", "발랄한"];
    const feature = ["눈물점이 매력적인", "보조개가 예쁜", "입술이 도톰한", "눈웃음이 치명적인", "콧대가 높은"];
    const faceDesc = `${faceVibe[Math.floor(Math.random()*faceVibe.length)]} ${eyes[Math.floor(Math.random()*eyes.length)]}에 ${feature[Math.floor(Math.random()*feature.length)]} 미녀`;

    const bodyTypes = ["슬렌더", "글래머", "육덕", "아담", "모델", "탄탄"];
    let bType = bodyTypes[Math.floor(Math.random() * bodyTypes.length)];
    if(customOpts && customOpts.body && customOpts.body !== 'Random') bType = customOpts.body.split(' ')[0];

    let height, weight, cup, bust, waist, hip, comments = [];
    if(bType === "아담") { 
        height = 150 + Math.floor(Math.random()*8); weight = height - 110 + Math.floor(Math.random()*5);
        cup = ["A", "B", "C"][Math.floor(Math.random()*3)]; comments = ["주머니에 넣고 싶은 요정 체형", "작지만 알찬 비율", "보호본능을 자극하는 아담함", "아담하고 귀여운 체구에 의외의 볼륨감", "안아주고 싶은 작은 체구"];
    } else if(bType === "모델") { 
        height = 168 + Math.floor(Math.random()*8);
        weight = height - 115 + Math.floor(Math.random()*5); cup = ["B", "C", "D"][Math.floor(Math.random()*3)];
        comments = ["시원시원하게 뻗은 팔다리", "청바지 핏이 예술인 기럭지", "9등신에 가까운 비율", "어떤 옷이든 소화하는 마네킹 비율", "걸어다니는 화보 같은 자태"];
    } else if(bType === "글래머") { 
        height = 160 + Math.floor(Math.random()*10);
        weight = height - 105 + Math.floor(Math.random()*5); cup = ["D", "E", "F", "G"][Math.floor(Math.random()*4)];
        comments = ["가느다란 허리에 압도적인 볼륨감", "단추가 버거워 보이는 축복받은 몸매", "숨길 수 없는 S라인", "티셔츠 위로도 적나라하게 드러나는 굴곡", "걸을 때마다 시선을 강탈하는 묵직함"];
    } else if(bType === "육덕") { 
        height = 158 + Math.floor(Math.random()*10);
        weight = height - 100 + Math.floor(Math.random()*8); cup = ["E", "F", "G", "H"][Math.floor(Math.random()*4)];
        comments = ["살집이 있어 더 관능적인 바디", "만지면 녹을 듯 부드러운 살결", "육감적인 매력의 소유자", "말랑하고 풍만한 육덕진 몸매", "안겼을 때 포근함이 남다른 쿠션감"];
    } else if(bType === "탄탄") { 
        height = 162 + Math.floor(Math.random()*10);
        weight = height - 110 + Math.floor(Math.random()*5); cup = ["B", "C", "D"][Math.floor(Math.random()*3)];
        comments = ["운동으로 다져진 11자 복근", "탄력 넘치는 애플힙", "건강미가 흐르는 탄탄한 라인", "스쿼트로 빚어낸 듯한 꿀벅지", "군살 없이 탄탄한 섹시함"];
    } else { 
        bType = "슬렌더";
        height = 158 + Math.floor(Math.random()*10);
        weight = height - 115 + Math.floor(Math.random()*5); cup = ["AA", "A", "B"][Math.floor(Math.random()*3)];
        comments = ["군살 하나 없는 아이돌 몸매", "여리여리해서 지켜주고 싶은 핏", "가녀린 목선과 쇄골", "바람 불면 날아갈 듯한 청순함", "한 줌에 잡힐 듯한 허리"];
    }
    
    let baseBust = (bType==="글래머"||bType==="육덕") ? 90 : 80;
    const cupAdd = {"AA":0, "A":2, "B":5, "C":7, "D":10, "E":13, "F":15, "G":18, "H":20};
    bust = baseBust + cupAdd[cup] + Math.floor(Math.random()*3);
    waist = Math.round((weight * 1.18) + Math.floor(Math.random()*3));
    let underBust = waist + 5 + Math.floor(Math.random() * 5);
    const cupGap = {"AA":7.5, "A":10, "B":12.5, "C":15, "D":17.5, "E":20, "F":22.5, "G":25, "H":27.5};
    bust = Math.round(underBust + cupGap[cup]);
    let hipRatio = 1.3;
    if (bType === "글래머" || bType === "육덕") hipRatio = 1.45;
    else if (bType === "모델") hipRatio = 1.35;
    else if (bType === "아담") hipRatio = 1.28;
    
    hip = Math.round(waist * hipRatio);

    const chosenComment = comments[Math.floor(Math.random()*comments.length)];
    const isLocal = ["서울", "인천", "수원", "성남", "고양", "용인", "부천", "안양", "남양주", "화성"].includes(hometown);
    let jobType = "대학생";
    if(customOpts && customOpts.job) jobType = customOpts.job;

    let jobDetail = "";
    let uni = universities[Math.floor(Math.random() * universities.length)];

    if(jobType === "대학생") {
        jobDetail = `🏫 ${uni} 1학년`;
    } else if (jobType === "직장인") {
        const jobs = ["카페 알바생", "미용사", "회사 경리", "백화점 직원", "간호조무사", "유치원 교사"];
        jobDetail = `💼 ${jobs[Math.floor(Math.random()*jobs.length)]}`;
    } else if (jobType === "연예인지망") {
        jobDetail = "💃 아이돌 연습생 / 모델 지망";
    } else if (jobType === "공시생") {
        jobDetail = "📚 재수생 / 공무원 준비";
    }

    let resInfo = {};
    if (jobType === "대학생" && !isLocal) {
         resInfo = { type: "기숙사", detail: "대학교 기숙사", rule: "통금 24시 (외박불가)" };
    } else if (jobType !== "대학생") {
         resInfo = { type: "자취", detail: "직장 근처 원룸", rule: "자유 (통금 없음)" };
    } else {
         resInfo = { type: "본가 통학", detail: `${hometown} 본가`, rule: "통금 23시" };
    }
    
    const outfit = pickOutfit(vibe, 0, "indoor", "winter");

    return {
        id: "h_" + Math.random().toString(36).substr(2, 9), 
        name: name,
        stage: initLove >= 30 ? "친구" : "아는 사람", 
        hair: hairDesc,
        face: faceDesc,
        personality: personality,
        vibe: vibe,
        age_job: jobType,
        job_detail: jobDetail,
        hometown: hometown,
        residence: resInfo.type,
        residence_detail: resInfo.detail,
        curfew_rule: resInfo.rule,
        age_job_detail: `20세 | ${jobDetail}`,
        body_info: {
            height: height,
            weight: weight,
            bwh: `B${bust}-W${waist}-H${hip}`,
            cup: `${cup}컵`,
            type: bType,
            comment: chosenComment
        },
        clothes: outfit,
        status: "평범한 일상", 
        tags: [personality, vibe],
        likes: "???",
        dislikes: "???",
        love_val: initLove,
        ntr_val: 0, 
        s_val: 0, 
        m_val: 0,
        mind: "얘 진짜 프로 된 거 맞나...",
        secret: "아직 밝혀진 비밀이 없습니다.",
        virginity: "有",
        first_kiss: "{none}"
    };
}

function startGame() {
    const name = document.getElementById('p-name').value || "이름없음";
    let backNumInput = document.getElementById('p-number').value;
    const backNum = backNumInput ? backNumInput : Math.floor(Math.random() * 99) + 1;
    
    const team = document.getElementById('p-team').value;
    const pos = document.getElementById('p-pos').value;
    const difficulty = document.getElementById('diff-game').value;
    const loveDiff = document.getElementById('diff-love').value;
    
    const highschool = document.getElementById('p-highschool').value;
    
    const bodyType = document.getElementById('p-body-type').value;
    let pHeight = 180;
    let pWeight = 80;
    
    if(bodyType === 'Slim') { pHeight = 175; pWeight = 70; }
    else if(bodyType === 'Balance') { pHeight = 181; pWeight = 82; }
    else if(bodyType === 'Muscle') { pHeight = 185; pWeight = 95; }
    else if(bodyType === 'Giant') { pHeight = 192; pWeight = 110; }

    const hasHeroine = document.getElementById('h-exist').value === "있음";
    const h_appe = document.getElementById('h-appe').value;
    const h_pers = document.getElementById('h-pers').value;
    const h_body = document.getElementById('h-body').value;
    const h_job = document.getElementById('h-job').value;

    document.getElementById('wizard-overlay').style.display = 'none';
    document.getElementById('game-app').style.display = 'flex';
    
    let derivedHometown = "서울";
    if(["덕수고","서울고","휘문고","경기고"].includes(highschool)) derivedHometown = "서울";
    else if(["경남고","부산고"].includes(highschool)) derivedHometown = "부산";
    else if(highschool === "광주제일고") derivedHometown = "광주";
    else if(highschool === "북일고") derivedHometown = "천안";
    else if(highschool === "유신고") derivedHometown = "수원"; 
    else if(highschool === "경북고") derivedHometown = "대구";
    else if(highschool === "마산용마고") derivedHometown = "창원";
    else if(highschool === "제주고") derivedHometown = "제주";

    let draftRank = "";
    let signBonus = 0;
    let salary = 30000000;
    let handType = "";
    if (pos === '타자') {
        handType = document.getElementById('p-bat-hand').value;
    } else {
        handType = document.getElementById('p-pit-hand').value;
    }

    let baseStat = 0; 
    let mainStat = 0; 
    let subStat = 0;
    if (difficulty === 'Rookie') {
        draftRank = "1라운드 1순위 (전체 1번)";
        signBonus = 300000000; 
        salary = 30000000;     
        baseStat = 30; mainStat = 40; subStat = 20;
    } else if (difficulty === 'Pro') {
        draftRank = "2라운드 5순위";
        signBonus = 100000000; 
        salary = 30000000;     
        baseStat = 20; mainStat = 35; subStat = 15;
    } else if (difficulty === 'Legend') {
        draftRank = "8라운드 하위 지명";
        signBonus = 30000000;  
        salary = 30000000;     
        baseStat = 10; mainStat = 20; subStat = 10;
    } else { 
        draftRank = "육성선수(신고선수)";
        signBonus = 0;         
        salary = 27000000;
        baseStat = 5; mainStat = 10; subStat = 5;  
    }

    function rnd(val) { return Math.max(0, val + Math.floor(Math.random() * 7) - 3); }
    
    let initStats = {
        "기본체력": rnd(baseStat), "멘탈": rnd(baseStat),
        "스타성": rnd(baseStat), "야구지능": rnd(baseStat),
        "구위_파워": 0, "제구_컨택": 0, "수비": rnd(subStat), "주루": rnd(subStat)
    };
    const batStyle = document.getElementById('p-bat-style').value;
    const pitStyle = document.getElementById('p-pit-style').value;

    if (pos === '타자') {
        if(batStyle === '교타') { initStats['수비'] = rnd(baseStat+10); initStats['주루'] = rnd(baseStat+15); }
        if (batStyle === '거포') {
            initStats['구위_파워'] = rnd(mainStat);
            initStats['제구_컨택'] = rnd(subStat);
        } else if (batStyle === '교타') {
            initStats['구위_파워'] = rnd(subStat);
            initStats['제구_컨택'] = rnd(mainStat);
        } else { 
            let avg = Math.floor((mainStat + subStat) / 2);
            initStats['구위_파워'] = rnd(avg); initStats['제구_컨택'] = rnd(avg);
        }
    } else { 
        initStats['수비'] = rnd(baseStat);
        initStats['주루'] = rnd(baseStat);
        if (pitStyle === '구위') { 
            initStats['구위_파워'] = rnd(mainStat);
            initStats['제구_컨택'] = rnd(subStat);
        } else if (pitStyle === '제구') { 
            initStats['구위_파워'] = rnd(subStat);
            initStats['제구_컨택'] = rnd(mainStat);
        } else { 
            let avg = Math.floor((mainStat + subStat) / 2);
            initStats['구위_파워'] = rnd(avg); initStats['제구_컨택'] = rnd(avg);
        }
    }
            
    let secretStats = {};
    if (loveDiff === 'Pure') {
        secretStats['크기'] = 20; 
        secretStats['지속력'] = 10 + Math.floor(Math.random() * 1);
        secretStats['정액량'] = 4 + Math.floor(Math.random() * 5); 
        secretStats['테크닉'] = 20 + Math.floor(Math.random() * 10);
    } else if (loveDiff === 'Realistic') {
        secretStats['크기'] = 13; 
        secretStats['지속력'] = 5 + Math.floor(Math.random() * 1);
        secretStats['정액량'] = 3 + Math.floor(Math.random() * 5); 
        secretStats['테크닉'] = 10 + Math.floor(Math.random() * 2);
    } else if (loveDiff === 'Danger') {
        secretStats['크기'] = 7; 
        secretStats['지속력'] = 3 + Math.floor(Math.random() * 1);
        secretStats['정액량'] = 2 + Math.floor(Math.random() * 2); 
        secretStats['테크닉'] = 5 + Math.floor(Math.random() * 1);
    } else { 
        secretStats['크기'] = 3; 
        secretStats['지속력'] = 1 + Math.floor(Math.random() * 1);
        secretStats['정액량'] = 1 + Math.floor(Math.random() * 2); 
        secretStats['테크닉'] = 1 + Math.floor(Math.random() * 1);
    }
    
    const secretJsonStr = JSON.stringify(secretStats);
    lastKnownSecret = secretStats; 
    renderGraph(lastKnownSecret, 'ui-secret-graph', true);

    lastKnownStats = initStats; 
    renderGraph(lastKnownStats, 'ui-stats-graph', false);
    renderGraph(lastKnownSecret, 'ui-secret-graph', true);
    let total = 0, cnt = 0;
    for(let k in initStats) { total += initStats[k]; cnt++;
    }
    let calcOvr = Math.floor(total / cnt);
    document.getElementById('ui-ovr').innerText = "OVR " + calcOvr;

    globalState.playerProfile.name = name;
    globalState.playerProfile.team = team;
    globalState.lastPos = pos;
    globalState.funds = signBonus;
    globalState.salary = salary;
    globalState.playerProfile.contract.amount = salary;
    
    document.getElementById('ui-funds').innerText = formatKoreanMoney(signBonus);
    document.getElementById('ui-salary').innerText = formatKoreanMoney(salary);

    globalState.playerProfile.age = 20; 
    globalState.playerProfile.height = pHeight; 
    globalState.playerProfile.weight = pWeight; 
    globalState.playerProfile.hometown = derivedHometown; 
    globalState.playerProfile.hand = handType;
    globalState.playerProfile.number = backNum; 
    document.getElementById('ui-profile-detail').innerText = 
        `No.${backNum} / 20세 / ${pHeight}cm / ${pWeight}kg / ${derivedHometown} / ${handType}`;
    globalState.ledger = [];
    globalState.financials = { income: 0, expense: 0 };
    if (signBonus > 0) { 
        addTransaction('income', '구단 입단 계약금', signBonus);
    }

    let heroineName = "친구";
    let prologueText = "";

    prologueText += `<b>[프롤로그: 프로의 문을 열다]</b>\n\n`;
    prologueText += `<b># 2025년 9월, 웨스틴 조선 서울 그랜드볼룸</b>\n\n`;
    prologueText += `숨 막히는 긴장감, 수백 개의 카메라 플래시가 터지는 소리.\n단상에 오른 <b>${team}</b> 단장이 마이크를 잡았다.\n\n"2026 KBO 신인 드래프트... <b>${team}</b> 지명하겠습니다."\n\n꿀꺽, 침 넘어가는 소리가 들릴 듯한 고요함.\n\n"<b>${draftRank}. ${highschool} ${pos}, ${name}!</b>"\n\n와아아아―!!!\n장내를 뒤흔드는 함성.
    터져 나오는 플래시 세례.\n떨리는 다리를 진정시키며 단상으로 향했다. 유니폼을 받아 드는 순간, 내 인생이 송두리째 바뀌었음을 직감했다.\n\n`;
    prologueText += `<b>[계약 내용 확정]</b>\n* 지명: ${team} ${draftRank}\n* 계약금: <b>${formatKoreanMoney(signBonus)}</b>\n* 연봉: <b>${formatKoreanMoney(salary)}</b>\n\n***\n\n`;
    prologueText += `<b># 행사장 밖, 복도</b>\n\n행사장을 빠져나와 한숨 돌리려는 찰나, 주머니 속 스마트폰이 진동했다.\n`;
    
    if (hasHeroine) {
        let initLove = 50; let initNtr = 0;
        if (loveDiff === 'Pure') { initLove = 50; initNtr = 0; }
        else if (loveDiff === 'Realistic') { initLove = 30; initNtr = 0; }
        else if (loveDiff === 'Danger') { initLove = 10; initNtr = 0; }
        else if (loveDiff === 'NTR_HELL') { initLove = 0; initNtr = 0; }

        const h = generateRandomHeroine(initLove, derivedHometown, { appe: h_appe, pers: h_pers, body: h_body, job: h_job });
        h.rel = "소꿉친구";
        h.ntr_val = initNtr;

        globalState.heroineList = [h];
        heroineName = h.name;

        prologueText += `액정에 뜬 이름은 <b>[ ${h.name} ]</b>.
        나와는 <b>${h.rel}</b> 사이로, 내 인생의 가장 시끄러운 동반자다.\n`;
        prologueText += `그녀는 <b>${h.face}</b>인데다, <b>${h.body_info.comment}</b> 몸매의 소유자다.
        하지만 성격은 외모와 달리 <b>${h.personality}</b> 그 자체인 녀석이다.\n\n`;
        prologueText += `{{f:"야!! 미쳤어 미쳤어! 너 진짜 ${team} 갔어? 와 대박 사건!!!"}}\n\n`;
        prologueText += `{{m:"아, 귀 따가워. 좀 진정해라. 보고 있었냐?"}}\n\n`;
        prologueText += `{{f:"당연하지! 생중계로 봤단 말이야! 야, 계약금 ${formatKoreanMoney(signBonus)}이라며? 와... 내 친구 진짜 성공했네? 이제 나 모른 척하면 죽는다?"}}\n\n`;
        prologueText += `전화기 너머로 방방 뛰고 있을 녀석의 모습이 눈에 선하다.\n`;
        prologueText += `{{m:"세금 떼고 뭐 하고 하면 남는 것도 없다. 아무튼 고맙다."}}\n\n`;
        prologueText += `{{f:"야, ${name}. 진심으로 축하해. 너 어릴 때부터 손바닥 찢어져라 배트 휘두른 거, 내가 제일 잘 알잖아. 가서 다치지 말고, 꼭 주전 먹어야 돼! 알았지?"}}\n\n`;
        prologueText += `{{m:"어. 고맙다. 끊는다."}}\n\n`;
    } else {
        globalState.heroineList = [];
        prologueText += `액정에 뜬 이름: <b>[ 고교 동창 ]</b>\n\n`;
        prologueText += `{{m:"여보세요?"}}\n\n`;
        prologueText += `{{m:"어, 야. 나 지명됐다. 나중에 연락할게."}}\n\n`;
    }

    prologueText += `통화가 끊긴 스마트폰 화면이 검게 변했다.\n이제 그 뜨거운 함성 한가운데 내가 선다.\n\n나는 주먹을 꽉 쥐었다.\n<b>"보여주자. 내가 왜 프로 유니폼을 입었는지."</b>`;
    document.getElementById('ui-name').innerText = name;
    renderHeroineList(globalState.heroineList);
    const currentDate = getFormattedDate(0);
    updateAPDisplay();
    updateInfoBar(`📍 ${derivedHometown} (본가)`, currentDate);

    appendLog("GM", prologueText);

    chatHistory = [];
    let heroineContext = "";
    if (globalState.heroineList.length > 0) {
        const h = globalState.heroineList[0];
        heroineContext = `Existing Heroine ID: "${h.id}", Name: "${h.name}", Body: "${h.body_info.type}", Cup: "${h.body_info.cup}".`;
    }
    let ntrContext = "";
    if (loveDiff === 'Pure') ntrContext = "Love Mode: Pure. NTR 0.";
    else if (loveDiff === 'Realistic') ntrContext = "Love Mode: Realistic.";
    else if (loveDiff === 'Danger') ntrContext = "Love Mode: Danger.";
    else ntrContext = "Love Mode: NTR_HELL.";

    const statsJsonStr = JSON.stringify(initStats);
    let initMsg = `
            [SYSTEM] PROLOGUE FINISHED via Script.
            - **PLAYER PROFILE**: Name="${name}", Team="${team}", Pos="${pos}", Age=20, Height=${pHeight}cm, Weight=${pWeight}kg.
            - **IMPORTANT**: You MUST refer to the User (Player) as "${name}".
            Do NOT invent a new name.
            - Status: Player signed with ${team}. Draft Rank: ${draftRank}.
            - Heroine: ${heroineName} (Childhood Friend from ${derivedHometown}).
            - **MANDATORY**: ${heroineContext} Use ID "${globalState.heroineList[0]?.id}".
            - **CRITICAL RULE**: DO NOT CHANGE Player Stats (Age/Height/Weight/OVR) or Heroine Stats (Cup/Height) in your response JSON. Use the values provided here.
            - **LOCATION RULE**: It is Jan 1st (KBO Non-Activity Period). The player MUST be at his Hometown (Home), doing PERSONAL TRAINING. Team training starts in Feb.
            [REQUEST]
            1. INITIAL STATS: ${statsJsonStr}. OVR ${calcOvr}.
            2. **[IMPORTANT] SECRET STATS**: Set 'my_info.secret_graph' exactly to: ${secretJsonStr}.
            3. **NARRATIVE RULE**: When describing sex, STRICTLY reflect the player's Secret Stats (Size, Stamina, Technique) in the description.
            4. ${ntrContext}
            5. Start from Day 1 Morning.
            `;
    pendingInitMsg = initMsg; 
    initTeamPower();
appendLog("System", "📢 <b>프롤로그 종료.</b><br>하단 메뉴의 [휴식/훈련]을 선택하거나, 직접 행동을 입력하여 <b>첫 하루</b>를 시작하세요.");
}
async function processTurn(msg, retryCount = 0) {
    // 1. [투명 방패 ON] 화면 전체 클릭 차단
    document.getElementById('ui-blocker').style.display = 'block';

    const logContainer = document.getElementById('log-container');
    
    if (retryCount === 0) {
        chatHistory.push({ role: "user", parts: [{ text: msg }] });
        if (chatHistory.length > 30) {
            chatHistory = chatHistory.slice(-30);
        }
    }

    try {
        localStorage.setItem('kbo_autosave', JSON.stringify({ history: chatHistory, global: globalState }));
    } catch (e) { console.warn("Auto-save failed", e); }

    try {
        const url = `https://generativelanguage.googleapis.com/v1beta/${MODEL_NAME}:generateContent?key=${apiKey}`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 150000); // 타임아웃 150초
        
        const resp = await fetch(url, {
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: SYSTEM_PROMPT }] }, ...chatHistory], 
                safetySettings: [
                    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
                ],
                generationConfig: { 
                    response_mime_type: "application/json",
                    temperature: 0.7 
                }
            }),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!resp.ok) throw new Error(`Server Error: ${resp.status}`);

        const data = await resp.json();
        if (!data.candidates || data.candidates.length === 0 || !data.candidates[0].content) {
            if (data.promptFeedback && data.promptFeedback.blockReason) {
                throw new Error("BLOCKED_BY_SAFETY");
            }
            throw new Error("EMPTY_RESPONSE");
        }

        const txt = data.candidates[0].content.parts[0].text;
        try {
            updateGameState(txt);
            
            let cleanJson = txt.replace(/```json/gi, "").replace(/```/g, "").trim();
            const parsed = JSON.parse(cleanJson);
            const minimizedLog = JSON.stringify({ 
                narrative: parsed.narrative,
                choices: parsed.choices
            });
            chatHistory.push({ role: "model", parts: [{ text: minimizedLog }] });

        } catch (jsonErr) {
            if (retryCount < 1) {
                await new Promise(r => setTimeout(r, 1000));
                return processTurn(msg, retryCount + 1);
            }
            throw new Error("JSON_BROKEN");
        }

    } catch (e) {
        if (retryCount === 0) chatHistory.pop();
        let errorMsg = "";
        let userAlert = "";

        if (e.message === "BLOCKED_BY_SAFETY") {
            errorMsg = "🚫 [검열] AI가 답변을 거부했습니다.";
            userAlert = "AI가 답변을 거부했습니다. (수위/안전 정책)";
        } else if (e.name === 'AbortError') {
            errorMsg = "⏳ [시간초과] 응답이 너무 늦습니다.";
            userAlert = "서버 응답 시간이 초과되었습니다.";
        } else if (e.message === "JSON_BROKEN") {
            errorMsg = "⚡ [오류] 데이터 처리 실패.";
            userAlert = "데이터 처리 실패. 다시 시도해주세요.";
        } else {
            errorMsg = `⚠️ [Error] ${e.message}`;
            userAlert = `오류 발생: ${e.message}`;
        }

        appendLog("System", `<span style="color:red; font-weight:bold;">${errorMsg}</span>`);
        alert(userAlert);
    } finally {
        // 2. [투명 방패 OFF] 조작 복구
        document.getElementById('ui-blocker').style.display = 'none';
        document.getElementById('chat-input').focus();
    }
}
function performAction(type) {
    showSubMenu(type);
}

function sleep() {
    if(globalState.actionPoints > 0) {
        if(!confirm("아직 행동력이 남았습니다. 정말 주무시겠습니까?")) return;
    }
    
    globalState.dayCount++;
    globalState.actionPoints = 2; 

    const newSeason = getSeasonInfo(globalState.dayCount);
    const newDateStr = getFormattedDate(globalState.dayCount);
    const nextDay = newSeason.dateObj;
    const year = nextDay.getFullYear();
    const month = nextDay.getMonth() + 1;
    const day = nextDay.getDate();
    let eventTrigger = "";
    let p = globalState.playerProfile;

    if (month === 1 && day === 1) {
        globalState.currentYear = year;
        if (year >= 2027) {
            p.age++;
            eventTrigger = ` [SYSTEM] 🎍 Happy New Year ${year}! Age updated to ${p.age}. Financial Ledger Reset.`;
        } else {
            eventTrigger = ` [SYSTEM] 🎍 Happy New Year ${year}! (Age remains ${p.age}). Financial Ledger Reset.`;
        }
        globalState.financials = { income: 0, expense: 0 }; 
        globalState.ledger = [];
    }

    if (!globalState.isRetired) {
        if (month === 11 && day === 1) {
            if (globalState.injury.days < 100) { 
                p.serviceYears++;
                eventTrigger = ` [SYSTEM] Season End. Service Time +1 (Total: ${p.serviceYears}/8).`;
            }
        }
        else if (month === 11 && day === 20) {
            if (p.serviceYears >= 5 && p.contract.yearsLeft <= 1) {
                if (confirm("🎉 FA(자유계약선수) 자격을 취득했습니다! 선언하시겠습니까?")) {
                    p.contract.type = 'fa_pending';
                    eventTrigger = ` [EVENT: FA_Declaration] Player declared FA! Rival teams will prepare offers.`;
                }
            }
        }
        else if (month === 11 && day === 27) {
            eventTrigger = ` [EVENT: KBO Awards] Golden Glove & MVP Ceremony day.
            Describe the tuxedo look.`;
        }
        else if (month === 12 && day === 1 && p.contract.type === 'fa_pending') {
            eventTrigger = ` [EVENT: FA_Market_Open] FA Negotiation Phase Start.
            Offers incoming.`;
        }
        else if (month === 1 && day === 5) {
            if (p.contract.yearsLeft <= 1 && p.contract.type !== 'fa_pending') {
                eventTrigger = ` [EVENT: Salary_Negotiation] Annual salary negotiation day.`;
            }
        }
        else if (month === 7 && day === 15) {
            eventTrigger = ` [EVENT: All-Star Game] KBO All-Star Festival.`;
        }
    }

    let simResult = "";
    if (newSeason.isGameDay && !globalState.isRetired) {
        simResult = simulateDailyMatches(); 
        renderTeamTab();
    }

    updateInfoBar(document.getElementById('ui-info-bar-text').innerText.split('|')[0].trim(), newDateStr);
    updateAPDisplay();

    let triggerMsg = `[System] Day Start. Date: ${newDateStr}. Season: ${newSeason.period}. Univ: ${newSeason.univ_schedule}.`;
    if (simResult) {
        triggerMsg += `\n[MATCH RESULT]: ${simResult}`;
        if(globalState.postseason && globalState.postseason.stage !== 'NONE') {
             triggerMsg += ` (Postseason Mode)`;
        }
        triggerMsg += `\n[INSTRUCTION]: Describe match results and update 'stats_data'.`;
    } else {
        triggerMsg += `\n[INSTRUCTION]: No game today. Daily life/Training focus.`;
    }
    
    if (eventTrigger) triggerMsg += eventTrigger;
    if(globalState.neglectStack >= 4) {
         triggerMsg += " [Warning] Heroine feels lonely (Neglect Stack 4+).";
        globalState.neglectStack = 0; 
    }

    triggerMsg += " [Guide: Reset AP to 2. Start the morning scene.]";
    sendInput(triggerMsg + " AP_COST:0");
}

function updateAPDisplay() { 
    const ap = globalState.actionPoints;
    document.getElementById('header-ap').innerText = `⚡ 행동력: ${ap}/2`; 
    document.getElementById('header-condition').innerText = `❤️ 컨디션: ${globalState.condition}`;
    if(ap <= 0) {
        document.getElementById('normal-input-group').style.display = 'none';
        document.getElementById('sleep-btn').style.display = 'block';
    } else {
        document.getElementById('normal-input-group').style.display = 'flex';
        document.getElementById('sleep-btn').style.display = 'none';
    }
}
function updateInfoBar(loc, date) { 
    const timeStr = getTimeFromAP();
    const realLoc = getPlayerCurrentLoc().city;
    document.getElementById('ui-info-bar-text').innerText = `📍 ${realLoc} | 📅 ${date} | 🕒 ${timeStr}`;
}

function updateGameState(json) {
    try {
        let cleanJson = json;
        cleanJson = cleanJson.replace(/```json/gi, "").replace(/```/g, "");
        const firstBrace = cleanJson.indexOf('{');
        const lastBrace = cleanJson.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace !== -1) { 
            cleanJson = cleanJson.substring(firstBrace, lastBrace + 1);
        }  else {
            throw new Error("JSON 괄호를 찾을 수 없습니다.");
        }
        cleanJson = cleanJson.replace(/[\u0000-\u0019]+/g, "");

        const d = JSON.parse(cleanJson);
        if (d.mode) {
            if (globalState.isRecallMode && d.mode !== 'recall') {
                globalState.isRecallMode = false;
                const currentDate = getFormattedDate(globalState.dayCount);
                if(d.location) updateInfoBar(`📍 ${d.location}`, currentDate);
            }
            globalState.isRecallMode = (d.mode === 'recall');
            globalState.isDateMode = (d.mode === 'date');
        }

        if(d.narrative) { 
            const logContainer = document.getElementById('log-container');
            logContainer.innerHTML = "";
            if(lastUserDisplay) {
                appendLog("User", lastUserDisplay);
                lastUserDisplay = "";
            }
            // [수정된 부분] 띄어쓰기(\s*)가 있어도 인식하도록 정규식 개선
            let formattedText = d.narrative
                .replace(/\{\{m\s*:\s*(.*?)\}\}/g, '<span style="color:#66b2ff; font-weight:bold;">$1</span>')
                .replace(/\{\{f\s*:\s*(.*?)\}\}/g, '<span style="color:#ff99cc; font-weight:bold;">$1</span>');
            
            appendLog("GM", formattedText); 
        }

        if(d.choices && d.choices.length > 0) {
            currentChoices = d.choices;
            document.getElementById('etc-badge').style.display = 'block';
            document.getElementById('etc-badge').innerText = d.choices.length;
        } else {
            currentChoices = [];
            document.getElementById('etc-badge').style.display = 'none';
        }
        document.getElementById('sub-actions').style.display = 'none';

        if(d.location) updateInfoBar(`📍 ${d.location}`, getFormattedDate(globalState.dayCount));

        if(globalState.isRecallMode) return;
        if(d.injury) {
            if (globalState.injury.type === d.injury.type && globalState.injury.days < d.injury.days) {
            } else {
                globalState.injury = d.injury;
            }
        }

        if(d.my_info) {
            document.getElementById('ui-ovr').innerText = "OVR "+d.my_info.ovr;
            if(d.my_info.raw_funds !== undefined) globalState.funds = d.my_info.raw_funds;
            let salaryDisplay = formatKoreanMoney(globalState.salary);
            document.getElementById('ui-salary').innerText = `${salaryDisplay}`;
            document.getElementById('ui-funds').innerText = formatKoreanMoney(globalState.funds);
            document.getElementById('ui-income').innerText = `+${formatKoreanMoney(globalState.financials.income)}`;
            document.getElementById('ui-expense').innerText = `-${formatKoreanMoney(globalState.financials.expense)}`;
            if(d.my_info.stats_graph) {
                lastKnownStats = { ...lastKnownStats, ...d.my_info.stats_graph };
                updateAPDisplay();
            }
        renderGraph(lastKnownStats, 'ui-stats-graph', false);
        if(d.my_info.secret_graph) {
                lastKnownSecret = { ...lastKnownSecret, ...d.my_info.secret_graph };
                renderGraph(lastKnownSecret, 'ui-secret-graph', true);
        }
        }

        if(d.stats_data) {
            globalState.lastStats = d.stats_data;
            renderStats(d.stats_data.season, 'season', globalState.lastPos);
            renderStats(d.stats_data.career, 'career', globalState.lastPos);
        }
        
        if(d.team_info) { 
            globalState.teamData.standings = d.team_info.full_standings || [];
            globalState.teamData.roster = d.team_info.player_roster || [];
            if(document.getElementById('tab-team').classList.contains('active')) renderTeamTab();
        }
        if(d.heroine_list) {
            let hasChange = false;
            d.heroine_list.forEach(newH => {
                const idx = globalState.heroineList.findIndex(x => x.id === newH.id || x.name === newH.name);
                if (idx > -1) {
                    const oldH = globalState.heroineList[idx];
                    
                    const mergedH = { ...oldH };

                    if (newH.love_val !== undefined) mergedH.love_val = newH.love_val;
                    if (newH.ntr_val !== undefined) mergedH.ntr_val = newH.ntr_val;
                    if (newH.s_val !== undefined) mergedH.s_val = newH.s_val;
                    if (newH.m_val !== undefined) mergedH.m_val = newH.m_val;
                    if (newH.status) mergedH.status = newH.status;
                    if (newH.mind) mergedH.mind = newH.mind;
                    
                    if (newH.clothes) {
                        if (oldH.lastOutfitDay !== globalState.dayCount) {
                            mergedH.clothes = newH.clothes;
                            mergedH.lastOutfitDay = globalState.dayCount; 
                        } else {
                            mergedH.clothes = oldH.clothes;
                        }
                    }

                    if (!oldH.likes || oldH.likes === "???") {
                        if (newH.likes) mergedH.likes = newH.likes;
                    }
                    if (!oldH.dislikes || oldH.dislikes === "???") {
                        if (newH.dislikes) mergedH.dislikes = newH.dislikes;
                    }
                    
                    if (newH.chg_love) mergedH.chg_love = newH.chg_love;
                    if (newH.chg_ntr) mergedH.chg_ntr = newH.chg_ntr;
                    if (newH.chg_s) mergedH.chg_s = newH.chg_s;
                    if (newH.chg_m) mergedH.chg_m = newH.chg_m;

                    if (mergedH.love_val !== oldH.love_val || mergedH.ntr_val !== oldH.ntr_val) hasChange = true;
                    if (JSON.stringify(mergedH.clothes) !== JSON.stringify(oldH.clothes)) { mergedH.clothesChanged = true; hasChange = true; }
                    if (mergedH.mind !== oldH.mind) { mergedH.mindChanged = true; hasChange = true; }
                    if (mergedH.virginity !== oldH.virginity) { mergedH.secretChanged = true; hasChange = true; mergedH.virginity = newH.virginity; }
                    
                    if (hasChange) mergedH.hasChanged = true;
                    globalState.heroineList[idx] = mergedH;
                } else {
                    globalState.heroineList.push(newH);
                }
            });
            renderHeroineList(globalState.heroineList);
            if(hasChange) document.getElementById('tab-btn-heroine').classList.add('tab-noti');
        }
        
        let hasMsg = false, hasInsta = false;
        if(d.new_data) {
            if(d.new_data.messages) {
                d.new_data.messages.forEach(m => {
                    let conv = globalState.msg_history.find(c => c.id === m.id || c.name === m.name);
                    if(!conv) { conv = { id: m.id || m.name, name: m.name, chats: [], hasNew: false }; globalState.msg_history.push(conv); 
                    }
                    conv.chats.push({ sender: m.sender, text: m.text }); 
                    conv.lastUpdated = Date.now();
                    if(m.sender !== 'me') { conv.hasNew = true; hasMsg = true; }
                });
                globalState.msg_history.sort((a,b) => b.lastUpdated - a.lastUpdated);
            }
            if(d.new_data.insta_posts) {
                d.new_data.insta_posts.forEach(p => {
                    let profile = globalState.insta_history.find(u => u.user === p.user);
                    if(!profile) { profile = { user: p.user, posts: [], hasNew: false }; globalState.insta_history.push(profile); }
                    profile.posts.push(p.desc); profile.hasNew = true; hasInsta = true;
                });
            }
            if(d.new_data.gallery_scenes && !globalState.isRecallMode) {
                d.new_data.gallery_scenes.forEach(s => {
                    const exists = globalState.gallery.some(g => g.title === s.title && g.heroine === s.heroine);
                    if(!exists) {
                        s.title = `[${getFormattedDate(globalState.dayCount)}] ${s.title}`;
                        globalState.gallery.push(s);
                    }
                });
            }
        }
        if(hasMsg) document.getElementById('app-msg-icon').classList.add('has-noti');
        if(hasInsta) document.getElementById('app-insta-icon').classList.add('has-noti');
        if(hasMsg || hasInsta) document.getElementById('phone-btn').classList.add('active');
        
        setTimeout(() => {
            const logContainer = document.getElementById('tab-story');
            logContainer.scrollTo({ top: logContainer.scrollHeight, behavior: 'smooth' });
        }, 100);
    } catch(e) { console.error(e); }
}
// STORE LOGIC
function openStore(cat) { document.getElementById('store-modal').style.display='flex'; renderStore(cat); }
function renderStore(cat) {
    const tabs = document.querySelectorAll('.store-tab');
    tabs.forEach(t => {
        t.classList.remove('active');
        if(t.innerText.includes(cat === 'car' ? '차량' : cat === 'house' ? '주거' : cat === 'cloth' ? '의류' : '성인')) {
            t.classList.add('active');
        }
    });

    const list = document.getElementById('store-list-area'); 
    list.innerHTML = "";
    const items = STORE_DATA[cat]; 
    if(!items) return;

    const currentOwned = globalState.assets[cat];
    const isCategoryFull = currentOwned !== null && currentOwned !== undefined;
    items.forEach(i => {
        const isOwned = currentOwned && currentOwned.id === i.id;
        let btnHtml = "";

        if(isOwned) {
            if(currentOwned.mode === 'rent') {
                btnHtml = `<button class="si-btn sell" style="background:#ff3333" onclick="sellItem('${cat}', ${i.id})">해지 (0원)</button>`;
            } else {
                btnHtml = `<button class="si-btn sell" onclick="sellItem('${cat}', ${i.id})">판매 (${formatKoreanMoney(i.sell)})</button>`;
            }
        } else {
            if (isCategoryFull) {
                btnHtml = `<button class="si-btn" style="background:#444; color:#888; cursor:not-allowed; border:1px solid #555;">⛔ 보유 중</button>`;
            } else {
                if(cat === 'house' && i.rent) {
                    btnHtml = `<button class="si-btn rent" onclick="buyItem('${cat}', ${i.id}, 'rent')">월세 (${formatKoreanMoney(i.rent)})</button>`;
                    btnHtml += `<button class="si-btn buy" onclick="buyItem('${cat}', ${i.id}, 'buy')">자가 (${formatKoreanMoney(i.price)})</button>`;
                } else {
                    btnHtml = `<button class="si-btn buy" onclick="buyItem('${cat}', ${i.id}, 'buy')">구매 (${formatKoreanMoney(i.price)})</button>`;
                }
            }
        }

        list.innerHTML += `<div class="store-item"><div><div style="color:white; font-weight:bold;">${i.name}</div><div class="si-info">호감도 +${i.bonus} 효과</div></div><div><div class="si-price">${formatKoreanMoney(i.price)}</div>${btnHtml}</div></div>`;
    });
}

function buyItem(cat, id, mode) {
    const item = STORE_DATA[cat].find(x=>x.id===id);
    if(!item) return;
    const price = mode==='rent' ? item.rent : item.price;
    
    if(globalState.funds < price) { alert("자금이 부족합니다."); return; }
    
    let selectedLoc = "";
    if (cat === 'house') {
        const teamCity = getTeamCity(globalState.playerProfile.team);
        const hometown = globalState.playerProfile.hometown || "서울";
        
        let choice = prompt(`[거주지 선택]\n이 집을 어디에 구하시겠습니까?\n\n1. ${teamCity} (구단 연고지)\n2. 서울 (수도권)\n3. ${hometown} (고향)\n4. 직접 입력`, "1");
        if (choice === null) return;
        
        if (choice === '1') selectedLoc = teamCity;
        else if (choice === '2') selectedLoc = "서울";
        else if (choice === '3') selectedLoc = hometown;
        else if (choice === '4') {
            selectedLoc = prompt("원하시는 도시 이름을 입력해주세요 (예: 부산, 강릉 등)");
            if(!selectedLoc) return;
        } else {
            selectedLoc = teamCity;
        }
    }

    if(globalState.assets[cat]) { 
        if(!confirm(`이미 보유중인 [${globalState.assets[cat].name}]을(를) 처분하고 교체하시겠습니까?`)) return;
        sellItem(cat, globalState.assets[cat].id, true); 
    }
    
    globalState.funds -= price;
    addTransaction('expense', `상점: ${item.name} (${mode==='rent'?'월세':'구매'})`, price);
    
    globalState.assets[cat] = { id: item.id, name: item.name, mode: mode, loc: selectedLoc };
    if(cat==='car') document.getElementById('ui-prop-car').innerText = item.name;
    if(cat==='house') document.getElementById('ui-prop-house').innerText = `${item.name} (${selectedLoc})`;
    if(cat==='cloth') document.getElementById('ui-prop-cloth').innerText = item.name;
    if(cat==='adult') document.getElementById('ui-prop-adult').innerText = item.name;
    let msg = `[시스템] ${item.name}을(를) 구매/계약했습니다. `;
    if(cat === 'house') msg += `위치: ${selectedLoc}. 이제 비시즌에도 이곳에 머뭅니다. `;
    msg += `(호감도 보너스 +${item.bonus} 적용 시작) AP_COST:0`;

    sendInput(msg);
    renderStore(cat);
}

function sellItem(cat, id, silent=false) {
    const current = globalState.assets[cat];
    if(!current || current.id !== id) return;
    const item = STORE_DATA[cat].find(x=>x.id===id);
    
    let refund = (current.mode === 'rent') ? 0 : item.sell;
    globalState.funds += refund; 
    if(refund > 0) addTransaction('income', `상점: ${item.name} 판매`, refund);
    
    globalState.assets[cat] = null;
    if(!silent) {
        if(cat==='car') document.getElementById('ui-prop-car').innerText = "없음";
        if(cat==='house') document.getElementById('ui-prop-house').innerText = "본가";
        if(cat==='cloth') document.getElementById('ui-prop-cloth').innerText = "기본";
        if(cat==='adult') document.getElementById('ui-prop-adult').innerText = "-";
        
        let actionName = (current.mode === 'rent') ? "계약 해지" : "판매";
        sendInput(`[시스템] ${item.name} ${actionName} 완료. AP_COST:0`); 
        renderStore(cat);
    }
}
function escapeJsStr(str) {
    if (!str) return "";
    return str.replace(/'/g, "\\'");
}

function showSubMenu(type, arg=null) {
    const sub = document.getElementById('sub-actions'); 
    sub.innerHTML = '';
    if(sub.style.display === 'flex' && sub.dataset.type === type && type !== 'date_course') { 
        sub.style.display = 'none';
        return; 
    }
    sub.style.display = 'flex'; 
    sub.dataset.type = type;

    const injury = globalState.injury || {};
    const isFull = injury.type && injury.type.includes('Full') && injury.days > 0;
    const p = globalState.playerProfile;
    const isRet = globalState.isRetired;
    let actionHeader = '';

    if(type === 'train') {
        if (isRet) {
            sub.innerHTML = `<div class="sub-act-header">⛳ 은퇴 후 건강 관리 (AP 1 소모)</div>
                <div class="sub-act-btn" onclick="sendInput('활동: 헬스장 가기 (건강)')">💪 헬스장 (체력 유지)</div>
                <div class="sub-act-btn" onclick="sendInput('활동: 골프 라운딩 (사교)')">⛳ 골프 (인맥/여유)</div>
                <div class="sub-act-btn" onclick="sendInput('활동: 등산/산책')">🌲 등산 (힐링)</div>`;
        } else {
            actionHeader = `🏋️‍♂️ 훈련 선택 (AP 1 소모, 컨디션 -15)`;
            sub.innerHTML = `
                <div class="sub-act-header">${actionHeader}</div>
                <div class="sub-act-btn ${isFull?'disabled':''}" onclick="sendInput('훈련: 상체/웨이트')">💪 웨이트 (파워)</div>
                <div class="sub-act-btn ${isFull?'disabled':''}" onclick="sendInput('훈련: 하체/러닝')">🏃 러닝 (체력/주루/멘탈)</div>
                <div class="sub-act-btn ${isFull?'disabled':''}" onclick="sendInput('훈련: 기술/스킬')">⚾ 스킬 (컨택/제구)</div>
                <div class="sub-act-btn ${isFull?'disabled':''}" onclick="sendInput('훈련: 이미지 트레이닝')">🧠 멘탈 (정신력/스타성)</div>
            `;
        }
    } else if(type === 'rest') {
        if(injury.days > 0 && !isRet) {
            actionHeader = `🤕 부상 치료 (AP 1 소모)`;
            sub.innerHTML = `<div class="sub-act-header">${actionHeader}</div>
                <div class="sub-act-btn" style="border-color:#33cc33; color:#33cc33;" onclick="treatInjury('hospital')">🏥 병원 치료 (-500만, -5일)</div>
                <div class="sub-act-btn" style="border-color:#00ffea; color:#00ffea;" onclick="treatInjury('science')">🧬 최첨단 과학치료 (-3천만, 즉시완치)</div>
                <div class="sub-act-btn" onclick="treatInjury('home')">🏠 집에서 요양 (무료, -1일)</div>
            `;
        } else {
            actionHeader = `🛌 휴식 선택 (AP 1 소모)`;
            sub.innerHTML = `
                <div class="sub-act-header">${actionHeader}</div>
                <div class="sub-act-btn" onclick="sendInput('휴식: 집/숙소 요양')">🏠 집/숙소 요양 (+15, 무료)</div>
                <div class="sub-act-btn" onclick="sendInput('휴식: 럭셔리한 목욕탕')">🛌 럭셔리한 목욕탕 (+20, 20만원)</div>
                <div class="sub-act-btn" onclick="sendInput('휴식: 사설 마사지')">💆 사설 마사지 (+30, 50만원)</div>
                <div class="sub-act-btn" onclick="sendInput('휴식: 최첨단 크라이오')">❄️ 크라이오 (+100, 300만원)</div>
            `;
        }
    } else if(type === 'date_target') {
        sub.innerHTML = `<div class="sub-act-header">💞 데이트 대상 선택 (코스 선택 시 AP/비용 소모)</div>`;
        if(globalState.heroineList.length === 0) {
            sub.innerHTML += `<div class="sub-act-btn" onclick="document.getElementById('recruit-modal').style.display='flex'; sub.style.display='none';">+ 새로운 만남 찾기</div>`;
        } else {
            globalState.heroineList.forEach(h => {
                sub.innerHTML += `<div class="sub-act-btn" onclick="showSubMenu('date_course', '${h.id}')">${h.name} (L:${h.love_val}%)</div>`;
            });
            sub.innerHTML += `<div class="sub-act-btn" onclick="document.getElementById('recruit-modal').style.display='flex'; sub.style.display='none';">+ 새로운 만남</div>`;
        }
    } else if(type === 'date_course') {
        const h = globalState.heroineList.find(x => x.id === arg);
        const name = h ? h.name : "Unknown";
        const safeName = escapeJsStr(name);
        
        const pInfo = getPlayerCurrentLoc();
        const hInfo = getHeroineCurrentStatus(h);
        const pZone = pInfo.zone;
        const hZone = hInfo.zone;
        const hasCar = globalState.assets.car !== null;
        
        let isMeetPossible = true;
        let reason = "";

        const isPIsland = (pZone === 'Abroad' || pZone === 'Jeju');
        const isHIsland = (hZone === 'Abroad' || hZone === 'Jeju');
        if (pZone !== hZone) {
            if (isPIsland || isHIsland) {
                isMeetPossible = false;
                reason = isPIsland ? "나의 위치(해외/제주)" : `그녀의 위치(${hInfo.state})`;
            } else if (!hasCar) {
                isMeetPossible = false;
                reason = "장거리 (자차 필요)";
            } else {
                reason = "장거리 운전 🚗";
            }
        }
        
        const lockedClass = isMeetPossible ? "" : "locked";
        const badge = reason ? `<span class='reason-badge'>${reason}</span>` : "";
        sub.innerHTML = `<div class="sub-act-header" style="font-size:0.8rem; color:#aaa;">내 위치: ${pInfo.city} / 그녀: ${hInfo.loc} (${hInfo.state})</div>`;
        sub.innerHTML += `<div class="sub-act-header">💖 [${name}] 데이트 코스</div>`;
        sub.innerHTML += `
            <div class="sub-act-btn" onclick="processDateAction('${safeName}', 'phone', 0, 0, false)">📞 전화 (+1, 무료)</div>
            <div class="sub-act-btn ${lockedClass}" onclick="processDateAction('${safeName}', 'cafe', 30000, 5, false)">☕ 카페/산책 (+2, 3만)${badge}</div>
            <div class="sub-act-btn ${lockedClass}" onclick="processDateAction('${safeName}', 'meal', 200000, 10, false)">🍽️ 식사 (+3, 20만)${badge}</div>
            <div class="sub-act-btn ${lockedClass}" style="border-color:#ff69b4; color:#ff69b4" onclick="processDateAction('${safeName}', 'hotel', 500000, 20, false)">🏨 호텔/숙소 (+5/-5, 50만)${badge}</div>
            <div class="sub-act-btn" style="border-color:red; color:red" onclick="sendInput('데이트 끝내기')">🚪 데이트 종료 (AP 1 소모)</div>
        `;
    } else if(type === 'etc') {
        if(currentChoices && currentChoices.length > 0) {
            currentChoices.forEach(c => {
                const btn = document.createElement('div');
                btn.className = 'sub-act-btn';
                btn.innerText = `👉 ${c}`;
                btn.style.borderColor = 'var(--accent-color)';
                btn.onclick = () => { sendInput(c + " AP_COST:0"); document.getElementById('sub-actions').style.display='none'; }; 
                sub.appendChild(btn);
            });
        } else {
            sub.innerHTML = `<div class="sub-act-header">🎸 기타 활동</div>
                <div class="sub-act-btn" onclick="sendInput('대화: 일상/가벼운 주제 AP_COST:0')">🌤️ 일상 대화</div>
                <div class="sub-act-btn" onclick="sendInput('대화: 칭찬/호감 표현 AP_COST:0')">💖 칭찬하기</div>`;
            if (p.age >= 35 && !isRet) {
                sub.innerHTML += `<div class="sub-act-btn" style="border-color:red; color:red;" onclick="declareRetirement()">🎤 은퇴 선언 (기자회견)</div>`;
            }
            if (isRet) {
                sub.innerHTML += `<div class="sub-act-btn" onclick="sendInput('활동: 방송 출연 (해설/예능)')">📺 방송 활동</div>`;
                sub.innerHTML += `<div class="sub-act-btn" onclick="sendInput('활동: 개인 사업 관리')">💼 사업 관리</div>`;
            }

            const season = getSeasonInfo();
            if (!isRet && (season.period.includes('협상') || season.period.includes('시상식'))) {
                 sub.innerHTML += `<div class="sub-act-header" style="margin-top:10px;">💵 시즌 종료 이벤트</div>
                    <div class="sub-act-btn" style="border-color:#ffd700;" onclick="sendInput('협상: 연봉 협상 시도 AP_COST:0')">💰 연봉 협상</div>
                    <div class="sub-act-btn" style="border-color:#00ffea;" onclick="sendInput('FA: FA 시장 확인 AP_COST:0')">📄 FA 시장</div>
                `;
            }
        }
    }
}

function declareRetirement() {
    if (!confirm("정말 은퇴하시겠습니까?\n더 이상 프로야구 경기에 출전할 수 없으며,\n게임의 장르가 '라이프 시뮬레이션'으로 전환됩니다.")) return;
    globalState.isRetired = true;
    document.getElementById('sub-actions').style.display = 'none';
    sendInput("[EVENT: RETIREMENT_CEREMONY] Player declares retirement. End of baseball career. Start of Second Life. Describe the emotional press conference.");
}

function treatInjury(type) {
    if(globalState.actionPoints <= 0) {
            alert("오늘의 행동력을 모두 소모했습니다. (취침 버튼을 이용하세요)");
        return;
    }

    let msg = '';
    let cost = 0;
    let daysRemoved = 0;

    if(type === 'hospital') {
        cost = 5000000;
        daysRemoved = 5;
        msg = '[부상 치료: 병원] 병원 치료를 받았습니다. (부상기간 -5일)';
    } else if(type === 'science') {
        cost = 30000000;
        daysRemoved = globalState.injury.days;
        msg = '[부상 치료: 과학] 최첨단 과학 치료를 받았습니다. 부상이 완치되었습니다!';
    } else { 
        cost = 0;
        daysRemoved = 1;
        msg = '[부상 치료: 요양] 집에서 휴식을 취했습니다. (부상기간 -1일)';
    }
    
    if(globalState.funds < cost) { alert("치료비가 부족합니다."); return; }

    globalState.funds -= cost;
    if(cost > 0) addTransaction('expense', `부상 치료: ${type}`, cost);
    
    globalState.injury.days -= daysRemoved;
    if(globalState.injury.days < 0) globalState.injury.days = 0;

    document.getElementById('sub-actions').style.display='none';
    sendInput(msg + " AP_COST:1");
}
function processDateAction(targetName, type, cost, condCost, useAP) {
    if(globalState.funds < cost) { alert("자금이 부족합니다."); return; }
    if(globalState.condition < condCost) { alert("컨디션이 너무 낮아 진행할 수 없습니다."); return; }

    globalState.funds -= cost;
    if(cost > 0) addTransaction('expense', `데이트 비용: ${type}`, cost);
    
    globalState.condition -= condCost;
    if(globalState.condition < 0) globalState.condition = 0;
    
    globalState.neglectStack = 0;
    globalState.isDateMode = true; 

    document.getElementById('ui-funds').innerText = formatKoreanMoney(globalState.funds);
    updateAPDisplay();
    document.getElementById('sub-actions').style.display='none';

    const h = globalState.heroineList.find(x => x.name === targetName);
    const love = h ? h.love_val : 0;
    let probInfo = "";
    if(type === 'phone') probInfo = "Love+1. Failure Impossible.";
    else if(type === 'cafe') probInfo = "Love+2. Failure Impossible.";
    else if(type === 'meal') probInfo = "Love+3. Failure Impossible.";
    else if(type === 'hotel') probInfo = "Love+5 or -5. Check Love/Secret Stats for result.";
    sendInput(`Action: Date. Target: [${targetName}]. Type: [${type}]. Cost Paid: ${cost}. Condition Paid: ${condCost}. Info: ${probInfo}. AP_COST:0`);
}

// --- PHONE APP LOGIC ---
function openPhone(){ document.getElementById('phone-modal').style.display='flex'; document.getElementById('phone-btn').classList.remove('active'); goHome(); }
function closePhone(){document.getElementById('phone-modal').style.display='none';}
function goHome(){document.querySelectorAll('.phone-screen').forEach(e=>e.classList.remove('active'));document.getElementById('ph-home').classList.add('active');}
function handleHomeBar(){if(document.getElementById('ph-home').classList.contains('active'))closePhone();else goHome();}
function openApp(app){ 
    document.querySelectorAll('.phone-screen').forEach(e=>e.classList.remove('active'));
    if(app==='msg') { 
        document.getElementById('ph-msg-list-view').classList.add('active'); 
        document.getElementById('app-msg-icon').classList.remove('has-noti');
        renderMsgList(); 
    } else if(app==='insta') { 
        document.getElementById('ph-insta-list-view').classList.add('active');
        document.getElementById('app-insta-icon').classList.remove('has-noti'); 
        renderInstaList(); 
    } else if(app==='gallery') { 
        document.getElementById('ph-gal-view').classList.add('active');
        const tabs = document.querySelectorAll('.gal-tab');
        tabs.forEach(t => t.classList.remove('active'));
        if(tabs[0]) tabs[0].classList.add('active');
        renderGalleryFolders('pure'); 
    } 
}
function renderMsgList(){
    const list=document.getElementById('msg-list');
    list.innerHTML=""; 
    const validChats = globalState.msg_history.filter(c => c.id !== 'me' && c.name !== 'me');
    validChats.forEach(m=>{ 
        const last = m.chats[m.chats.length-1]; 
        const unreadClass = m.hasNew ? 'unread' : '';
        list.innerHTML+=`<div class="msg-list-item ${unreadClass}" onclick="openMsgRoom('${m.id}')"><div class="msg-p-thumb">👤</div><div style="flex:1;"><b>${m.name}</b><br><small style="color:#888">${last?last.text.substring(0,20)+"...":"대화 없음"}</small></div></div>`; 
    });
}
function openMsgRoom(id){ 
    const m = globalState.msg_history.find(c=>c.id===id);
    if(!m) return; 
    m.hasNew = false; renderMsgList(); 
    document.querySelectorAll('.phone-screen').forEach(e=>e.classList.remove('active')); 
    document.getElementById('ph-msg-room-view').classList.add('active'); 
    document.getElementById('msg-room-name').innerText = m.name; 
    const room=document.getElementById('msg-bubbles'); room.innerHTML="";
    m.chats.forEach(c=>{ const side = c.sender === 'me' ? 'msg-right' : 'msg-left'; room.innerHTML+=`<div class="msg-bubble ${side}">${c.text}</div>`; }); 
    setTimeout(()=>{room.scrollTop = room.scrollHeight;}, 50);
    currentMsgId = id; 
}
function sendPhMsg(){ 
    const v=document.getElementById('ph-input').value;
    if(!v) return; 
    const room=document.getElementById('msg-bubbles'); room.innerHTML += `<div class="msg-bubble msg-right">${v}</div>`; room.scrollTop = room.scrollHeight; 
    let conv = globalState.msg_history.find(c => c.id === currentMsgId);
    if(conv) { conv.chats.push({ sender: 'me', text: v }); conv.lastUpdated = Date.now(); globalState.msg_history.sort((a,b) => b.lastUpdated - a.lastUpdated);
    }
    sendInput(`[문자 발송: ${currentMsgId}] ${v}. AP_COST:0`); 
    document.getElementById('ph-input').value="";
}
function renderInstaList(){ const list=document.getElementById('insta-profile-list'); list.innerHTML="";
    globalState.insta_history.forEach(p=>{ const cls = p.hasNew ? 'new-post' : ''; list.innerHTML+=`<div class="insta-profile-item" onclick="openInstaFeed('${p.user}')"><div class="insta-p-thumb ${cls}">📸</div><div><b>${p.user}</b></div></div>`; });
}
function openInstaFeed(user){ const p = globalState.insta_history.find(u=>u.user===user); if(!p) return; p.hasNew = false; document.querySelectorAll('.phone-screen').forEach(e=>e.classList.remove('active'));
    document.getElementById('ph-insta-feed-view').classList.add('active'); document.getElementById('insta-feed-name').innerText = user; const feed=document.getElementById('insta-feed-content'); feed.innerHTML=""; p.posts.slice().reverse().forEach(post=>{ feed.innerHTML+=`<div class="insta-card"><div class="insta-card-header"><div style="width:30px;height:30px;background:#333;border-radius:50%;margin-right:10px;"></div><b>${user}</b></div><div class="insta-card-img">📷</div><div class="insta-card-footer"><b>${user}</b> ${post}<br><small style="color:#666">❤️ 좋아요 412개</small></div></div>`; });
}
function switchGalTab(t){ renderGalleryFolders(t); document.querySelectorAll('.gal-tab').forEach(e=>e.classList.remove('active')); event.target.classList.add('active');
}
function renderGalleryFolders(t){ const g=document.getElementById('gal-folders'); g.innerHTML=""; g.style.display='grid'; document.getElementById('gal-scenes').style.display='none'; if(globalState.gallery){ const scenes=globalState.gallery.filter(s=>s.type===t);
    const names=[...new Set(scenes.map(s=>s.heroine))]; names.forEach(n=>g.innerHTML+=`<div class="folder ${t}" onclick="openFolder('${n}','${t}')"><div class="folder-icon">📁</div><div>${n}</div></div>`); } }
function openFolder(n,t){ document.getElementById('gal-folders').style.display='none';
    const s=document.getElementById('gal-scenes'); s.style.display='block'; s.innerHTML=""; const list=globalState.gallery.filter(x=>x.type===t&&x.heroine===n); list.forEach(i=>s.innerHTML+=`<div style="padding:15px;border-bottom:1px solid #333;cursor:pointer;" onclick="closePhone();sendInput('${i.cmd}')">🎬 ${i.title}</div>`);
}

// SAVE & LOAD
function saveToSlot(slotId) {
    if (!globalState || !globalState.funds) { return alert("게임을 먼저 시작해주세요!");
    }
    const nameEl = document.getElementById('ui-name');
    const dateEl = document.getElementById('ui-info-bar-text');
    const desc = `${nameEl ? nameEl.innerText : 'Unknown'} (${dateEl ? dateEl.innerText : 'NoDate'})`;
    const saveObj = { history: chatHistory, global: globalState, desc: desc };
    localStorage.setItem('kbo_slot_'+slotId, JSON.stringify(saveObj));
    document.getElementById('slot-'+slotId).innerHTML = `Slot ${slotId} <span style="color:#00ffea">${desc}</span>`;
    alert(`✅ [Slot ${slotId}] 저장 완료!`);
}
function openSlotUI(mode) { 
    currentMode = mode;
    document.getElementById('save-modal').style.display='flex'; 
    document.getElementById('slot-header').innerText = mode==='save' ? "GAME SAVE" : "GAME LOAD"; 
    document.getElementById('file-action-btn').innerText = mode==='save' ? "📥 파일로 저장하기 (다운로드)" : "📤 파일 불러오기 (탐색기)"; 
    for(let i=1; i<=3; i++) { 
        const raw = localStorage.getItem('kbo_slot_'+i);
        const data = raw ? JSON.parse(raw) : null; 
        document.getElementById('slot-'+i).innerHTML = `Slot ${i} <span style="color:${data?'#00ffea':'#666'}">${data ? data.desc : 'Empty'}</span>`;
        if(mode === 'load') {
            document.getElementById('slot-'+i).onclick = function() {
                if(!data) return alert("빈 슬롯입니다.");
                loadGameData(data);
                document.getElementById('save-modal').style.display='none';
            };
        } else {
            document.getElementById('slot-'+i).onclick = function() { saveToSlot(i); };
        }
    } 
}
function handleFileAction() { 
    if(currentMode === 'save') { 
        try {
            if (!globalState || !globalState.funds) { return alert("게임을 먼저 시작해주세요!");
            }
            const saveObj = { history: chatHistory, global: globalState, desc: "File Save" };
            const blob = new Blob([JSON.stringify(saveObj)], {type: "application/json"}); 
            const url = URL.createObjectURL(blob); 
            const a = document.createElement('a'); a.href = url;
            a.download = `KBO_Save.json`; 
            document.body.appendChild(a); a.click();
            setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100); 
        } catch(e) { alert("저장 실패: " + e);
        }
    } else { document.getElementById('file-uploader').click();
    } 
}
function loadFileFromFile(input) { const file = input.files[0];
    if(!file) return; const reader = new FileReader(); reader.onload = function(e) { try { const data = JSON.parse(e.target.result); loadGameData(data); document.getElementById('save-modal').style.display='none';
    } catch(err) { alert("잘못된 세이브 파일입니다."); } }; reader.readAsText(file); }

function loadGameData(data) { 
    chatHistory = data.history;
    if(data.global) globalState = data.global; 
    try { 
        const lastModelMsg = chatHistory.slice().reverse().find(m => m.role === 'model');
        if(lastModelMsg) { updateGameState(lastModelMsg.parts[0].text); } 
    } catch(e) { console.error("Refresh failed", e);
    } 
    
    alert("로드 완료!");
    document.getElementById('title-screen').style.display='none'; 
    document.getElementById('game-app').style.display='flex'; 
    
    updateAPDisplay();
    document.getElementById('ui-name').innerText = globalState.playerProfile.name || "Name";
    document.getElementById('ui-salary').innerText = formatKoreanMoney(globalState.salary);
    document.getElementById('ui-funds').innerText = formatKoreanMoney(globalState.funds);
    document.getElementById('ui-income').innerText = `+${formatKoreanMoney(globalState.financials.income)}`;
    document.getElementById('ui-expense').innerText = `-${formatKoreanMoney(globalState.financials.expense)}`;
    updateInfoBar(`📍 ${globalState.heroineList[0]?.hometown || '서울'}`, getFormattedDate(globalState.dayCount));
    if(lastKnownStats) renderGraph(lastKnownStats, 'ui-stats-graph', false);
    
    const activeTab = document.querySelector('.nav-tab.active');
    if(activeTab) activeTab.click();
}

function startLoading(){document.getElementById('loading-popup').style.display='flex'; let w=0;
    loadingTimer=setInterval(()=>{if(w<90)document.getElementById('load-bar').style.width=(w+=Math.random()*10)+'%';},200);}
function stopLoading(){ if(typeof loadingTimer !== 'undefined') clearInterval(loadingTimer); document.getElementById('load-bar').style.width='100%'; setTimeout(()=>document.getElementById('loading-popup').style.display='none',300);
}
function goTab(id){
    startLoading();
    setTimeout(() => {
        document.querySelectorAll('.tab-pane').forEach(e=>e.classList.remove('active'));
        document.getElementById('tab-'+id).classList.add('active'); 
        document.querySelectorAll('.nav-tab').forEach(e=>e.classList.remove('active')); 
        document.getElementById('tab-btn-'+id).classList.add('active');
        if(id === 'team') renderTeamTab();
        if(id === 'heroine') {
            document.getElementById('tab-btn-heroine').classList.remove('tab-noti');
            document.getElementById('heroine-list-view').style.display = 'block';
            document.getElementById('heroine-detail-view').style.display = 'none';
            if(globalState.heroineList) renderHeroineList(globalState.heroineList);
        }
        if(id === 'stats' && globalState.lastStats) { renderStats(globalState.lastStats.season, 'season', globalState.lastPos); renderStats(globalState.lastStats.career, 'career', globalState.lastPos);
        }
        if(id === 'myinfo' && lastKnownStats) renderGraph(lastKnownStats, 'ui-stats-graph', false);
        stopLoading();
    }, 400);
}
function goSubInfo(id){ document.querySelector('#tab-myinfo .sub-view.active').classList.remove('active'); document.getElementById('sub-info-'+id).classList.add('active'); document.querySelectorAll('#tab-myinfo .sub-pill').forEach(e=>e.classList.remove('active'));
    event.target.classList.add('active');if (id === 'secret' && lastKnownSecret) { renderGraph(lastKnownSecret, 'ui-secret-graph', true);
}}
function goSubTeam(id){ document.querySelector('#tab-team .sub-view.active').classList.remove('active'); document.getElementById(`sub-team-${id}`).classList.add('active'); document.querySelectorAll('#tab-team .sub-pill').forEach(e=>e.classList.remove('active')); event.target.classList.add('active'); renderTeamTab();
}

function appendLog(s, t) {
    const container = document.getElementById('log-container');
    const d = document.createElement('div');
    d.className = s === "GM" ? "gm-msg" : "user-msg";
    d.innerHTML = t;    
    container.appendChild(d);
    container.scrollTop = container.scrollHeight;
}
function typewriterLog(text) {
    const container = document.getElementById('log-container');
    const d = document.createElement('div');
    d.className = "gm-msg";
    container.appendChild(d);
    let i = 0;
    let isTag = false;
    function type() {
        if (i < text.length) {
            let char = text.charAt(i);
            if (char === '<') isTag = true;
            d.innerHTML += char;
            i++;
            if (char === '>') isTag = false;
            if (isTag) type();
            else setTimeout(type, 15);
            container.scrollTop = container.scrollHeight;
        }
    }
    type();
}
function sendInput(txt){
    const i=document.getElementById('chat-input'); const v=txt||i.value; if(!v.trim())return;
    lastUserDisplay = v.replace(/AP_COST:\d+/g, "").trim();
    let condChange = 0;
    let apCost = 0;
    let isAPConsumingAction = false;
    let gameDay = isGameDay();
    if (globalState.isRetired) gameDay = false;
    if(v.includes('훈련:')) { condChange = -15; apCost = 1; isAPConsumingAction = true;
    }
    else if(v.includes('휴식: 집/숙소 요양')) { condChange = +15; apCost = 1; isAPConsumingAction = true;
    }
    else if(v.includes('휴식: 럭셔리한 목욕탕')) { condChange = +20; apCost = 1; isAPConsumingAction = true;
    }
    else if(v.includes('휴식: 사설 마사지')) { condChange = +30; apCost = 1; isAPConsumingAction = true;
    }
    else if(v.includes('휴식: 최첨단 크라이오')) { condChange = +100; apCost = 1; isAPConsumingAction = true;
    }
    else if(v.includes('부상 치료:')) { apCost = 1; isAPConsumingAction = true;
    }
    else if(v.includes('데이트 끝내기')) { globalState.isDateMode = false; apCost = 1; isAPConsumingAction = true;
    }
    else if(v.includes('Action: Recruit Heroine')) { apCost = 1; isAPConsumingAction = true;
    }
    else if(v.includes('Action: Date')) { apCost = 0;
    }
    else if(v.includes('[SYSTEM] Skip 30 Days')) { apCost = 0;
    }
    else if(v.includes('회상 종료')) { apCost = 0; }
    else { apCost = 0;
    }
    if(globalState.actionPoints < apCost) {
        alert("오늘의 행동력을 모두 소모했습니다. 행동을 완료하려면 취침하세요.");
        return;
    }
    globalState.actionPoints -= apCost;
    if(isAPConsumingAction) globalState.neglectStack++;
    const condStatus = getConditionStatus(globalState.condition);
    globalState.condition += condChange;
    if(globalState.condition > 100) globalState.condition = 100;
    if(globalState.condition < 0) globalState.condition = 0;
    if(globalState.actionPoints < 0) globalState.actionPoints = 0;
    updateAPDisplay();
    let systemSuffix = "";
    systemSuffix += ` [CURRENT_STATE: Date=${getFormattedDate(globalState.dayCount)}, AP=${globalState.actionPoints}/2, Funds=${globalState.funds}]`;
    if (globalState.heroineList && globalState.heroineList.length > 0) {
        const hSummary = globalState.heroineList.map(h => 
            `{ID:"${h.id}", Name:"${h.name}", Love:${h.love_val}, NTR:${h.ntr_val}, Status:"${h.status}"}`
        ).join(", ");
        systemSuffix += ` [HEROINES_DATA: ${hSummary}]`;
    }
    const seasonInfo = getSeasonInfo();
    const myTeamName = globalState.playerProfile.team;
    let myTeamStatStr = "";
    if (globalState.teamData.standings) {
        const tData = globalState.teamData.standings.find(t => t.team_name.includes(myTeamName));
        if(tData) myTeamStatStr = `(Rank:${tData.rank})`;
    }
    systemSuffix += ` [SEASON: ${seasonInfo.period}, ${seasonInfo.univ_schedule}] [TEAM: ${myTeamName}${myTeamStatStr}]`;
    if (gameDay && apCost === 1) {
        systemSuffix += globalState.actionPoints === 1 ? ` [Game_Day_Action:1/2]` : ` [Game_Day_Action:2/2]`;
    }
    if(globalState.actionPoints <= 0) systemSuffix += " [AP_EXHAUSTED]";
    let displayMsg = v;
    if (pendingInitMsg) {
        displayMsg = pendingInitMsg + "\n\n[USER START]: " + v;
        pendingInitMsg = null;
    }
    i.value = "";
    processTurn(displayMsg + " " + condStatus + systemSuffix + ` AP_COST:${apCost}`);
}
window.onload = function() {
    changePos();
};
function renderHeroineList(list) {
    const container = document.getElementById('heroine-list-container');
    container.innerHTML = "";
    if(!list || list.length === 0) {
        container.innerHTML = "<div style='text-align:center; padding:20px; color:#666;'>인연이 없습니다.</div>";
        return;
    }
    list.forEach(h => {
        let lovePer = h.love_val; 
        let ntrPer = h.ntr_val;
        let currentStage = h.stage || "아는 사람";
        
        container.innerHTML += `
        <div class="heroine-card ${h.hasChanged ? 'card-glow' : ''}" onclick="openHeroineDetail('${h.id}')">
            <div class="h-thumb">${h.face.includes('단발') ? '👩' : '🧝‍♀️'}</div>
            <div class="h-info">
                <div class="h-row" style="justify-content:space-between;">
                    <span style="font-weight:bold; font-size:1rem; color:white;">${h.name} <span style="font-size:0.8rem; color:#888;">(${h.rel} / ${currentStage})</span></span>
                    <span style="font-size:0.8rem; color:#aaa;">${h.status.split('(')[0]}</span>
                </div>
                <div class="h-row">
                    <span style="color:#ff69b4; font-size:0.75rem; width:40px;">Love</span>
                    <div class="h-bar-bg"><div class="hd-bar-fill love" style="width:${lovePer}%"></div></div>
                </div>
                <div class="h-row">
                    <span style="color:#a020f0; font-size:0.75rem; width:40px;">NTR</span>
                    <div class="h-bar-bg"><div class="hd-bar-fill ntr" style="width:${ntrPer}%"></div></div>
                </div>
            </div>
        </div>`;
    });
}
function openHeroineDetail(id) {
    const h = globalState.heroineList.find(x => x.id === id);
    if(!h) return;
    
    if(h.hasChanged) {
        h.hasChanged = false;
    }

    document.getElementById('heroine-list-view').style.display = 'none';
    document.getElementById('heroine-detail-view').style.display = 'block';
    const currentStage = h.stage || "아는 사람";
    const isLover = ['연인', '동거', '부부'].includes(currentStage);

    document.getElementById('hd-header-area').innerHTML = `
        <div style="display:flex; gap:15px; align-items:center; margin-bottom:15px; border-bottom:1px solid #333; padding-bottom:15px; position:relative;">
            <div style="width:70px; height:70px; background:#252525; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:2.5rem; border:2px solid var(--accent-color);">
                ${h.face.includes('단발') ? '👩' : '🧝‍♀️'}
            </div>
            <div style="flex:1;">
                <div style="display:flex; align-items:center; gap:10px;">
                    <div style="font-size:1.4rem; font-weight:bold; color:white;">${h.name} <span style="font-size:0.9rem; color:#888; font-weight:normal;">(${h.rel})</span></div>
                    <div onclick="toggleRelationMenu()" style="background:#ff69b4; width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; font-size:1.2rem; box-shadow:0 0 10px rgba(255,105,180,0.5);">💖</div>
                </div>
                <div style="font-size:0.85rem; color:#ccc; margin-top:3px;">${h.age_job_detail}</div>
                <div class="hd-status-bar" style="margin-top:5px; font-size:0.8rem;">
                    <div class="hd-status-dot"></div>${h.status} (${currentStage})
                </div>
            </div>
            
            <div id="hd-relation-menu" style="display:none; position:absolute; top:50px; right:10px; background:#222; border:1px solid #444; border-radius:10px; padding:10px; z-index:100; flex-direction:column; gap:8px; width:200px; box-shadow:0 5px 15px rgba(0,0,0,0.8);">
                <div style="color:#aaa; font-size:0.8rem; text-align:center; margin-bottom:5px; border-bottom:1px solid #333; padding-bottom:5px;">관계 진전 액션</div>
                <button onclick="tryRelationAction('confess', '${h.id}')" style="padding:10px; background:#ff69b4; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:bold; ${isLover?'opacity:0.5; pointer-events:none;':''}">💌 고백 (Love 60↑)</button>
                <button onclick="tryRelationAction('cohabit', '${h.id}')" style="padding:10px; background:#0088ff; color:white; border:none; border-radius:6px; cursor:pointer; font-weight:bold; ${!isLover?'opacity:0.5; pointer-events:none;':''}">🏠 동거 (Love 75↑)</button>
                <button onclick="tryRelationAction('propose', '${h.id}')" style="padding:10px; background:#ffd700; color:black; border:none; border-radius:6px; cursor:pointer; font-weight:bold; ${!isLover?'opacity:0.5; pointer-events:none;':''}">💍 청혼 (Love 85↑)</button>
            </div>
        </div>
    `;

    document.getElementById('bar-love').style.width = h.love_val + '%';
    document.getElementById('txt-love').innerText = h.love_val + '%';
    document.getElementById('bar-ntr').style.width = h.ntr_val + '%';
    document.getElementById('txt-ntr').innerText = h.ntr_val + '%';

    const lChg = h.chg_love;
    document.getElementById('hd-change-reason-love').innerText = lChg ? `(${lChg.v > 0 ? '+'+lChg.v : lChg.v} ${lChg.r})` : "";

    const nChg = h.chg_ntr;
    document.getElementById('hd-change-reason-ntr').innerText = nChg ? `(${nChg.v > 0 ? '+'+nChg.v : nChg.v} ${nChg.r})` : "";

    const renderSection = (id, label, content, flagKey) => {
        const el = document.getElementById(id);
        const isChanged = flagKey ? h[flagKey] === true : false;

        el.innerHTML = `<div style="color:#888; font-size:0.8rem; font-weight:bold; margin-bottom:8px; border-left:3px solid var(--accent-color); padding-left:8px;">${label}</div>${content}`;
        
        el.className = isChanged ? 'hd-section section-changed' : 'hd-section';

        if (isChanged) {
            el.onclick = function() {
                this.classList.remove('section-changed'); 
                h[flagKey] = false;           
                this.onclick = null;                      
            };
        } else {
            el.onclick = null;
        }
    };

    let infoHtml = `
        <div style="background:#222; border-radius:8px; padding:10px; font-size:0.9rem; display:grid; grid-template-columns:1fr; gap:8px;">
            <div style="border-bottom:1px solid #333; padding-bottom:5px;">🏠 <b>거주지:</b> ${h.residence} <span style="font-size:0.8rem; color:#888;">(${h.residence_detail})</span></div>
            <div>🗺️ <b>고향:</b> ${h.hometown}</div>
        </div>
    `;
    renderSection('hd-tags-c', 'BASIC INFO', infoHtml, null);

    let bodyHtml = `
        <div style="font-size:0.9rem; margin-bottom:5px;">${h.hair} / ${h.face}</div>
        <div style="background:#1a1a1a; border:1px solid #333; border-radius:8px; padding:10px;">
            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #333; padding-bottom:5px; margin-bottom:5px;">
                <span>📏 키: <b>${h.body_info.height}cm</b></span>
                <span>⚖️ 체중: <b>${h.body_info.weight}kg</b></span>
            </div>
            <div style="display:flex; justify-content:space-between;">
                <span>👙 BWH: <b>${h.body_info.bwh}</b></span>
                <span style="color:#ff69b4;">🍒 컵: <b>${h.body_info.cup}</b></span>
            </div>
            <div style="margin-top:8px; font-size:0.8rem; color:#aaa; font-style:italic;">"${h.body_info.comment}"</div>
        </div>
    `;
    renderSection('hd-body-c', 'APPEARANCE & BODY', bodyHtml, null);

    let mindHtml = `<div style="margin-bottom:8px;">`;
    h.tags.forEach(t => { mindHtml += `<span class="hd-tag" style="margin-right:4px;">#${t}</span>`; });
    mindHtml += `</div>
        <div class="hd-likes-area">
            <div class="hd-like-box good">❤️ Like: ${h.likes || '???'}</div>
            <div class="hd-like-box">💔 Dislike: ${h.dislikes || '???'}</div>
        </div>`;
    renderSection('hd-likes-c', 'PERSONALITY & TRAITS', mindHtml, 'likesChanged');

    let clothHtml = `
        <div class="hd-clothes-grid">
            <div class="hd-clothes-item"><span class="hd-clothes-icon">👕</span>${h.clothes.top}</div>
            <div class="hd-clothes-item"><span class="hd-clothes-icon">👖</span>${h.clothes.bottom}</div>
            <div class="hd-clothes-item"><span class="hd-clothes-icon">👟</span>${h.clothes.shoes}</div>
            <div class="hd-clothes-item"><span class="hd-clothes-icon">👜</span>${h.clothes.misc}</div>
        </div>`;
    renderSection('hd-clothes-c', 'OUTFIT (Today)', clothHtml, 'clothesChanged');

    renderSection('hd-mind-c', 'INNER MIND (속마음)', `<div class="hd-bubble">💭 "${h.mind}"</div>`, 'mindChanged');
    
    const sVal = h.s_val || 0;
    const mVal = h.m_val || 0;
    const sChg = h.chg_s;
    const sReason = sChg ? `<span style="color:#ffff00; font-weight:normal; font-size:0.7rem; margin-left:5px;">(${sChg.v > 0 ? '+'+sChg.v : sChg.v} ${sChg.r})</span>` : "";

    const mChg = h.chg_m;
    const mReason = mChg ? `<span style="color:#ffff00; font-weight:normal; font-size:0.7rem; margin-left:5px;">(${mChg.v > 0 ? '+'+mChg.v : mChg.v} ${mChg.r})</span>` : "";
    let secretHtml = `
        <div class="hd-secret-grid" style="grid-template-columns: 1fr;">
            <div style="border-bottom:1px solid #440000; padding-bottom:5px; margin-bottom:5px;">
                💋 첫키스: <span style="color:#ffaaaa; font-weight:bold;">${h.first_kiss}</span>
            </div>
            <div>
                🌸 처녀: <span style="color:#ffaaaa; font-weight:bold;">${h.virginity}</span>
            </div>
        </div>              
        </div>

        <div style="background:#111; border:1px solid #333; border-radius:8px; padding:10px;">
            <div style="font-size:0.8rem; color:#888; margin-bottom:10px; text-align:center;">🔞 성적 성향 (SEX ONLY)</div>
            
            <div style="margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:3px;">
                    <span style="color:#ff3333; font-weight:bold;">S (Dominance)${sReason}</span>
                    <span style="color:#ccc;">${sVal}</span>
                </div>
                <div style="width:100%; height:8px; background:#333; border-radius:4px; overflow:hidden;">
                    <div style="width:${sVal}%; height:100%; background:linear-gradient(90deg, #ff3333, #ff6666);"></div>
                </div>
            </div>

            <div>
                <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:3px;">
                    <span style="color:#3333ff; font-weight:bold;">M (Submission)${mReason}</span>
                    <span style="color:#ccc;">${mVal}</span>
                </div>
                <div style="width:100%; height:8px; background:#333; border-radius:4px; overflow:hidden;">
                    <div style="width:${mVal}%; height:100%; background:linear-gradient(90deg, #3333ff, #6666ff);"></div>
                </div>
            </div>
        </div>
    `;
    renderSection('hd-secret-c', 'SECRET (PANDORA)', secretHtml, 'secretChanged');
    
    document.getElementById('hd-appearance-c').style.display = 'none';
}
function toggleRelationMenu() {
    const menu = document.getElementById('hd-relation-menu');
    menu.style.display = (menu.style.display === 'none' || menu.style.display === '') ? 'flex' : 'none';
}

function tryRelationAction(mode, id) {
    const h = globalState.heroineList.find(x => x.id === id);
    if (!h) return;
    
    document.getElementById('hd-relation-menu').style.display = 'none';

    if (mode === 'confess') {
        if (h.love_val < 60) { alert("호감도가 부족합니다 (60 필요)."); return; }
        if (!confirm(`${h.name}에게 고백하시겠습니까?`)) return;
        sendInput(`Action: Confess. Target: ${h.name}. (Check Love >= 60). AP_COST:0`);
    } 
    else if (mode === 'cohabit') {
        if (!globalState.assets.house) { alert("동거를 하려면 집(House)이 필요합니다."); return; }
        if (h.love_val < 75) { alert("호감도가 부족합니다 (75 필요)."); return;
        }
        if (!confirm(`${h.name}에게 동거를 제안하시겠습니까?`)) return;
        sendInput(`Action: Propose Cohabitation. Target: ${h.name}. House: Available. (Check Love >= 75). AP_COST:0`);
    } 
    else if (mode === 'propose') {
        if (!globalState.assets.house) { alert("결혼을 하려면 집(House)이 필요합니다."); return; }
        if (h.love_val < 85) { alert("호감도가 부족합니다 (85 필요)."); return;
        }
        if (!confirm(`${h.name}에게 청혼하시겠습니까?`)) return;
        sendInput(`Action: Propose Marriage. Target: ${h.name}. House: Available. (Check Love >= 85). AP_COST:0`);
    }
} 
function closeHeroineDetail() {
    document.getElementById('heroine-detail-view').style.display = 'none';
    document.getElementById('heroine-list-view').style.display = 'block';
}

function renderStats(dataObj, type, pos) {
    const el = document.getElementById(`stats-grid-${type}`);
    if(!dataObj) { el.innerHTML = "데이터 없음"; return;
    }
    
    el.innerHTML = "";
    const batterOrder = ['G', 'PA', 'AVG', 'OBP', 'SLG', 'H', 'HR', 'R', 'RBI', 'SB', 'OPS', 'wRC+', 'WAR'];
    const pitcherOrder = ['G', 'W', 'L', 'HLD', 'SV', 'K', 'ERA', 'WHIP', 'FIP', 'WAR'];
    const targetKeys = pos === '투수' ? pitcherOrder : batterOrder;
    for (const key of targetKeys) {
        let value = dataObj[key];
        if (value === undefined || value === null) value = dataObj[key.toLowerCase()] || '-';
        const kUp = key.toUpperCase();
        
        let valStyle = "color:#eee;";
        let boxClass = "stat-box";
        if (['WAR', 'OPS', 'WRC+', 'FIP', 'WHIP'].includes(kUp)) {
            valStyle = "color:#00ffea; text-shadow:0 0 5px rgba(0, 255, 234, 0.3);";
            boxClass += " highlight";
        }

        if (kUp === 'WAR' && parseFloat(value) >= 5.0) {
            valStyle = "color:#ffd700; text-shadow:0 0 10px #ffd700;";
        }

        el.innerHTML += `
            <div class="${boxClass}">
                <span class="sb-label">${kUp}</span>
                <div class="sb-val" style="${valStyle}">${value}</div>
            </div>`;
    }
}

function goSubStats(type) {
    document.querySelectorAll('#tab-stats .sub-view').forEach(e => e.classList.remove('active'));
    document.getElementById('sub-stats-' + type).classList.add('active');
    document.querySelectorAll('#tab-stats .sub-pill').forEach(e => e.classList.remove('active'));
    event.target.classList.add('active');
}

function renderTeamTab() {
    const tbody = document.getElementById('team-stats-tbody');
    tbody.innerHTML = "";
    if(globalState.teamData.standings.length > 0) {
        globalState.teamData.standings.forEach(t => {
            let rowColor = t.team_name === globalState.playerProfile.team ? "style='background:#2a2a2a; font-weight:bold; color:var(--accent-color);'" : "";
            tbody.innerHTML += `<tr ${rowColor}><td>${t.rank}</td><td>${t.team_name}</td><td>${t.w}</td><td>${t.l}</td><td>${t.d}</td><td>${t.win_rate}</td><td>${t.gb}</td></tr>`;
        });
    } else {
        tbody.innerHTML = "<tr><td colspan='7'>시즌 데이터 없음</td></tr>";
    }

    const rDiv = document.getElementById('roster-list-container');
    rDiv.innerHTML = "";
    const roster = globalState.teamData.roster;

    if (roster && (roster.pitchers || roster.batters)) {
        if(roster.pitchers) {
            rDiv.innerHTML += `<div style="grid-column:1/-1; color:#00ffea; border-bottom:1px solid #333; margin:10px 0 5px 0; font-weight:bold;">🔥 투수조 (Pitchers)</div>`;
            roster.pitchers.forEach(p => rDiv.innerHTML += `<div class="player-card"><b>[${p.pos}]</b> ${p.name} <span style="color:#666">#${p.number}</span></div>`);
        }
        if(roster.batters) {
            rDiv.innerHTML += `<div style="grid-column:1/-1; color:#ff69b4; border-bottom:1px solid #333; margin:15px 0 5px 0; font-weight:bold;">⚾ 야수조 (Batters)</div>`;
            roster.batters.forEach(p => rDiv.innerHTML += `<div class="player-card"><b>[${p.pos}]</b> ${p.name} <span style="color:#666">#${p.number}</span></div>`);
        }
    } 
    else if(Array.isArray(roster) && roster.length > 0) {
        roster.forEach(p => {
            rDiv.innerHTML += `<div class="player-card"><b>[${p.pos}]</b> ${p.name} <span style="color:#666">#${p.number}</span></div>`;
        });
    } else {
        rDiv.innerHTML = "로스터 정보 없음";
    }
}
function renderGraph(stats, elemId, isSecret) {
    const container = document.getElementById(elemId);
    container.innerHTML = "";
    if(!stats) { container.innerHTML = "데이터 없음"; return; }
    
    for (const [key, val] of Object.entries(stats)) {
        let barClass = isSecret ? (key === '성욕' ? 'stat-fill pink' : 'stat-fill purple') : 'stat-fill';
        let displayVal = val; 
        let widthPer = val;
        let displayKey = key; 

        if (isSecret) {
            if (key.includes('크기')) {
                displayKey = "성기 크기(발기 시)";
                displayVal += "cm";
                widthPer = (val / 25) * 100;
            } else if (key.includes('지속력')) {
                displayVal += "분";
                widthPer = (val / 60) * 100; 
            } else if (key.includes('정액량')) {
                displayVal += "ml";
                widthPer = (val / 20) * 100; 
            }
             else if (key.includes('테크닉')) {
                displayVal += "점";
                widthPer = (val / 100) * 100; 
            }
        }
        
        container.innerHTML += `
            <div class="stat-row">
                <div class="stat-label" style="width:90px;">${displayKey}</div>
                <div class="stat-track">
                    <div class="${barClass}" style="width: ${Math.min(widthPer, 100)}%;"></div>
                </div>
                <div style="font-size:0.8rem; font-weight:bold; width:40px; text-align:right;">${displayVal}</div>
            </div>
        `;
    }
}
function recruitHeroine(place) {
    document.getElementById('recruit-modal').style.display = 'none';
    if(globalState.funds < 100000) { alert("자금이 부족합니다. (최소 10만원 필요)"); return;
    }
    const rule = "Start Stats Rule: love_val=0~10, ntr_val=0. [IMPORTANT]: s_val and m_val must be RANDOM (0~100) based on her personality.";
    sendInput(`[SYSTEM] Action: Recruit Heroine. Location: ${place}. ${rule} Generate a NEW heroine encounter event. Deduct 100,000 KRW internally if successful. AP_COST:1`);
}

function openDeleteModal(mode) {
    document.getElementById('delete-modal').style.display = 'flex';
    const list = document.getElementById('dm-list');
    const header = document.getElementById('dm-header');
    list.innerHTML = "";
    if(mode === 'delete') {
        header.innerText = "🚫 관계 정리 (삭제/차단)";
        globalState.heroineList.forEach(h => {
            list.innerHTML += `<div class="recruit-btn" style="border-color:red; color:red;" onclick="processHeroineManage('delete', '${h.id}')">💔 ${h.name} (차단)</div>`;
        });
    } else {
        header.innerText = "📂 지난 인연 복구";
        if(globalState.deletedHeroines && globalState.deletedHeroines.length > 0) {
            globalState.deletedHeroines.forEach(h => {
                list.innerHTML += `<div class="recruit-btn" style="border-color:cyan; color:cyan;" onclick="processHeroineManage('restore', '${h.id}')">💞 ${h.name} (복구)</div>`;
            });
        } else {
            list.innerHTML = "<div style='text-align:center; color:#666;'>복구할 인연이 없습니다.</div>";
        }
    }
}

function processHeroineManage(mode, id) {
    if(mode === 'delete') {
        if(!confirm("정말 관계를 정리하시겠습니까? (복구 탭에서 되살릴 수 있습니다)")) return;
        const idx = globalState.heroineList.findIndex(h => h.id === id);
        if(idx > -1) {
            const h = globalState.heroineList.splice(idx, 1)[0];
            if(!globalState.deletedHeroines) globalState.deletedHeroines = [];
            globalState.deletedHeroines.push(h);
            renderHeroineList(globalState.heroineList);
            sendInput(`[SYSTEM] User removed heroine [${h.name}] from list. Blocked.`);
        }
    } else {
        const idx = globalState.deletedHeroines.findIndex(h => h.id === id);
        if(idx > -1) {
            const h = globalState.deletedHeroines.splice(idx, 1)[0];
            globalState.heroineList.push(h);
            renderHeroineList(globalState.heroineList);
            sendInput(`[SYSTEM] User restored heroine [${h.name}].`);
        }
    }
    document.getElementById('delete-modal').style.display = 'none';
}
function toggleActionMenu() {
    const panel = document.getElementById('action-panel');
    const btn = document.querySelector('.act-toggle-bar');
    
    if(isMenuMinimized) {
        panel.classList.remove('minimized');
        btn.innerText = "▼ 메뉴 접기";
        isMenuMinimized = false;
    } else {
        panel.classList.add('minimized');
        btn.innerText = "▲ 메뉴 펼치기";
        isMenuMinimized = true;
    }
}

    function openSkipModal() { document.getElementById('skip-modal').style.display = 'flex'; }

    function processSkipWeek(mode) {
    document.getElementById('skip-modal').style.display = 'none';
    
    let summary = `[SYSTEM] ⏩ 7 Days SKIP Executed. Mode: ${mode}.\n`;
    let totalStats = { "체력":0, "파워":0, "컨택":0, "수비":0 };
    let totalLove = 0;
    let ntrEvents = 0;
    let matchResults = [];
    
    const loveDiff = document.getElementById('diff-love').value;
    let ntrProb = 0;
    // 난이도별 확률 조정
    if(loveDiff === 'Realistic') ntrProb = 0.05;
    else if(loveDiff === 'Danger') ntrProb = 0.15;
    else if(loveDiff === 'NTR_HELL') ntrProb = 0.40;

    const targetHeroine = globalState.heroineList.length > 0 
        ? globalState.heroineList.reduce((prev, current) => (prev.love_val > current.love_val) ? prev : current)
        : null;

    for(let i=0; i<7; i++) {
        globalState.dayCount++;
        const seasonInfo = getSeasonInfo(globalState.dayCount);
        if(seasonInfo.isGameDay) matchResults.push(simulateDailyMatches());

        // NTR 이벤트 발생 체크
        if(targetHeroine && Math.random() < ntrProb) {
            ntrEvents++;
            // 개연성: NTR 수치가 낮으면 조금만 오르고, 이미 높으면 확 오름
            let increase = targetHeroine.ntr_val < 30 ? 1 : (targetHeroine.ntr_val < 60 ? 3 : 5);
            if(loveDiff === 'NTR_HELL') increase += 3;
            targetHeroine.ntr_val += increase;
        }

        let dailyAP = 2;
        while(dailyAP > 0) {
            dailyAP--; 
            
            if (mode === 'rest') {
                globalState.condition += 15;
            }
            else if (mode === 'train') {
                if (globalState.condition <= 70) {
                    globalState.condition += 15;
                } else {
                    globalState.condition -= 15;
                    const keys = ["기본체력", "구위_파워", "제구_컨택", "수비"];
                    const pick = keys[Math.floor(Math.random() * keys.length)];
                    if (lastKnownStats[pick] < 100) {
                        lastKnownStats[pick] += 1;
                        totalStats[pick.includes("체력")?"체력":pick.includes("파워")?"파워":pick.includes("컨택")?"컨택":"수비"]++;
                    }
                }
            }
            else if (mode === 'love') {
                if (!targetHeroine || globalState.funds < 30000) {
                    globalState.condition += 15; 
                } else if (globalState.condition <= 60) { 
                    globalState.condition += 15;
                } else {
                    globalState.funds -= 30000;
                    globalState.condition -= 10;
                    targetHeroine.love_val += 1; 
                    totalLove += 1;
                }
            }
        }
        if(globalState.condition > 100) globalState.condition = 100;
    }
    
    updateAPDisplay();
    renderGraph(lastKnownStats, 'ui-stats-graph', false);
    
    summary += `\n[WEEKLY REPORT]\n`;
    if(mode === 'train') summary += `- Training Result (approx): Power+${totalStats["파워"]}, Contact+${totalStats["컨택"]}, Def+${totalStats["수비"]}, Stamina+${totalStats["체력"]}\n`;
    if(mode === 'love' && targetHeroine) {
        summary += `- Date Result: ${targetHeroine.name} Love +${totalLove} (Funds used for dates)\n`;
        summary += `[INSTRUCTION]: If Love is sufficient (Kiss >30, Sex >70) and physical escalation occurs, MUST update 'heroine_list.first_kiss' or 'virginity'.\n`;
        summary += `**IMPORTANT FORMAT**: Set value to "Player (YYYY.MM.DD)". Pick a specific date within this skipped week.\n`;
    }
    
    if(mode === 'rest') summary += `- Rest Result: Recovered Condition.\n`;
    
    if(ntrEvents > 0 && targetHeroine) {
        let currentNTR = targetHeroine.ntr_val;
        let intensity = "Flirting/Contact";
        if(currentNTR > 30) intensity = "Deep Kiss/Touching";
        if(currentNTR > 60) intensity = "Sex/Hotel";
        if(loveDiff === 'NTR_HELL') intensity = "Hardcore Sex";

        summary += `\n[WARNING: RIVAL DETECTED]\n`;
        summary += `- Rival Approach Count: ${ntrEvents} times.\n`;
        summary += `- Current NTR Value: ${currentNTR} (Intensity Level: ${intensity}).\n`;
        summary += `[MANDATORY INSTRUCTION 1]: You MUST generate a 'new_data.gallery_scenes' item (Type: 'ntr') depicting this event. **CONTEXT RULE:** Do NOT jump to sex immediately unless Intensity is 'Sex/Hotel'. Describe the buildup.\n`;
        summary += `[MANDATORY INSTRUCTION 2]: Since NTR event occurred, IF intensity allows, update 'heroine_list.first_kiss' or 'virginity'.\n`;
        summary += `**IMPORTANT FORMAT**: Set value to "RivalName (YYYY.MM.DD)". Pick a specific date within this skipped week.\n`;
    }

    if(matchResults.length > 0) {
        summary += `- Match Results (7 days): ${matchResults.filter(x=>x.includes(globalState.playerProfile.team)).length} games played.\n`;
    }
    
    // [핵심 수정] AI가 데이터를 누락하지 못하게 강제하는 명령 추가
    summary += `\n[SYSTEM REQUEST]:\n`;
    summary += `1. Current Date is now ${getFormattedDate(globalState.dayCount)}. Summarize the week.\n`;
    summary += `2. **MESSAGES/POSTS:** Generate realistic 'new_data.messages' and 'new_data.insta_posts'.\n`;
    summary += `3. **GALLERY (CRITICAL):** If an NTR event occurred (count > 0), you **MUST** generate a 'new_data.gallery_scenes' item. Do not ignore this.\n`;
    summary += `4. **MY INFO (CRITICAL):** Do NOT omit 'my_info.height', 'my_info.weight', 'my_info.age'. **Return the current values: ${globalState.playerProfile.height}cm, ${globalState.playerProfile.weight}kg.** If you omit them, they disappear from the UI.\n`;
    
    if(ntrEvents > 0) summary += `5. **SUSPICION:** Since Rival approached, the heroine's messages might be short, suspicious, or lying.\n`;
    
    sendInput(summary + " AP_COST:0");
}

let teamPowers = {};
function simulateDailyMatches() {
    const date = new Date(2025, 11, 1);
    date.setDate(date.getDate() + globalState.dayCount);
    if (date.getMonth() + 1 === 10) {
        return simulatePostseason(date.getDate());
    }

    const teams = ['KT', 'Samsung', 'Hanwha', 'SSG', 'Kiwoom', 'NC', 'LG', 'Lotte', 'Doosan', 'KIA'];
    if (!globalState.teamData.standings || globalState.teamData.standings.length === 0) {
        globalState.teamData.standings = teams.map(t => ({ 
            rank: 1, team_name: t, w: 0, l: 0, d: 0, win_rate: 0.000, gb: 0 
        }));
    }

    if (!globalState.schedule.matchups || globalState.schedule.matchups.length === 0 || globalState.schedule.seriesDay >= 3) {
        
        let shuffled = teams.slice().sort(() => Math.random() - 0.5);
        globalState.schedule.matchups = []; 
        globalState.schedule.seriesDay = 0; 

        for (let i = 0; i < 10; i += 2) {
            globalState.schedule.matchups.push({
                home: shuffled[i],
                away: shuffled[i+1]
            });
        }
    }

    globalState.schedule.seriesDay++;
    const currentDay = globalState.schedule.seriesDay; 
    const matchList = globalState.schedule.matchups;
    let resultsText = `[3연전 중 ${currentDay}차전] `;

    matchList.forEach(match => {
        let home = match.home;
        let away = match.away;
        
        let powerH = (teamPowers[home] || 70) + 3; 
        let powerA = (teamPowers[away] || 70);
        
        let rotationVar = (Math.random() * 10) - 5; 
        
        powerH += rotationVar;

        let totalPower = powerH + powerA;
        let winProbH = powerH / totalPower;
        
        let result = Math.random(); 
        
        if (result > 0.98) {
            updateRecord(home, 'd'); updateRecord(away, 'd');
            resultsText += `[${home} vs ${away}: 무승부] `;
        } else if (result < winProbH) {
            updateRecord(home, 'w'); updateRecord(away, 'l');
            resultsText += `[${home} 승] `;
        } else {
            updateRecord(home, 'l'); updateRecord(away, 'w');
            resultsText += `[${away} 승] `;
        }
    });
    sortStandings();
    return resultsText;
}

function simulatePostseason(day) {
    const ps = globalState.postseason;
    if (day === 2 && !ps.initialized) {
        let sorted = [...globalState.teamData.standings].sort((a,b) => {
            if(b.win_rate !== a.win_rate) return b.win_rate - a.win_rate;
            return b.w - a.w; 
        });
        ps.seeds = {
            rank1: sorted[0].team_name,
            rank2: sorted[1].team_name,
            rank3: sorted[2].team_name,
            rank4: sorted[3].team_name,
            rank5: sorted[4].team_name
        };
        ps.initialized = true;
        ps.winner = {}; 
    }

    let stageName = "";
    let homeTeam = "";
    let awayTeam = "";
    let winCondition = 0;
    
    if (day >= 2 && day <= 3) {
        stageName = "와일드카드(WC)";
        homeTeam = ps.seeds.rank4; 
        awayTeam = ps.seeds.rank5;
        winCondition = 2; 
        if(day === 2 && ps.scores.home === 0 && ps.scores.away === 0) {
            ps.scores.home = 1;
        }
    } 
    else if (day >= 5 && day <= 8) {
        stageName = "준플레이오프(Semi-PO)";
        homeTeam = ps.seeds.rank3;
        awayTeam = ps.winner.wc || "TBD";
        winCondition = 2; 
        if(day === 5) { ps.scores = {home:0, away:0};
        } 
    }
    else if (day >= 13 && day <= 19) {
        stageName = "플레이오프(PO)";
        homeTeam = ps.seeds.rank2;
        awayTeam = ps.winner.semi || "TBD";
        winCondition = 3;
        if(day === 13) { ps.scores = {home:0, away:0};
        }
    }
    else if (day >= 21 && day <= 29) {
        stageName = "한국시리즈(KS)";
        homeTeam = ps.seeds.rank1;
        awayTeam = ps.winner.po || "TBD";
        winCondition = 4;
        if(day === 21) { ps.scores = {home:0, away:0};
        }
    } else {
        return "오늘은 경기가 없습니다 (이동일/휴식일).";
    }

    if (ps.scores.home >= winCondition || ps.scores.away >= winCondition) {
        return `[${stageName}] 시리즈가 이미 종료되었습니다.
        (${ps.scores.home > ps.scores.away ? homeTeam : awayTeam} 진출)`;
    }

    let powerH = (teamPowers[homeTeam] || 70) + 5;
    let powerA = (teamPowers[awayTeam] || 70);
    
    let dailyVar = (Math.random() * 20) - 10;
    let totalPower = (powerH + dailyVar) + powerA;
    let winProbH = (powerH + dailyVar) / totalPower;
    let resultVal = Math.random();
    let resultStr = "";
    
    if (resultVal > 0.99) {
        resultStr = "무승부 (12회 연장 접전)";
    } else if (resultVal < winProbH) {
        ps.scores.home++;
        resultStr = `${homeTeam} 승리!`;
    } else {
        ps.scores.away++;
        resultStr = `${awayTeam} 승리!`;
    }

    let seriesStatus = `[현재 스코어] ${homeTeam} ${ps.scores.home} : ${ps.scores.away} ${awayTeam}`;
    if (ps.scores.home >= winCondition) {
        seriesStatus += `\n🎉 ${homeTeam} 시리즈 승리!
        다음 라운드 진출!`;
        if(stageName.includes("WC")) ps.winner.wc = homeTeam;
        if(stageName.includes("Semi")) ps.winner.semi = homeTeam;
        if(stageName.includes("PO")) ps.winner.po = homeTeam;
        if(stageName.includes("KS")) ps.winner.champion = homeTeam;
    } else if (ps.scores.away >= winCondition) {
        seriesStatus += `\n🎉 ${awayTeam} 시리즈 승리!
        (업셋)`;
        if(stageName.includes("WC")) ps.winner.wc = awayTeam;
        if(stageName.includes("Semi")) ps.winner.semi = awayTeam;
        if(stageName.includes("PO")) ps.winner.po = awayTeam;
        if(stageName.includes("KS")) ps.winner.champion = awayTeam;
    }

    return `[${stageName}] ${resultStr}\n${seriesStatus}`;
}

function updateRecord(name, type) {
    let t = globalState.teamData.standings.find(x => x.team_name === name);
    if (t) {
        if(type === 'w') t.w++;
        else if(type === 'l') t.l++;
        else t.d++;
        
        let total = t.w + t.l;
        t.win_rate = total > 0 ? (t.w / total).toFixed(3) : 0.000;
    }
}

function sortStandings() {
    globalState.teamData.standings.sort((a, b) => {
        if (b.win_rate !== a.win_rate) return b.win_rate - a.win_rate;
        return b.w - a.w;
    });
    let first = globalState.teamData.standings[0];
    globalState.teamData.standings.forEach((t, idx) => {
        t.rank = idx + 1;
        if (idx === 0) t.gb = 0;
        else {
            t.gb = ((first.w - t.w) + (t.l - first.l)) / 2;
        }
    });
}
function initTeamPower() {
    teamPowers = {};
    
    if (typeof ROSTER_COMPRESSED === 'undefined' || !ROSTER_COMPRESSED) {
        console.warn("로스터 데이터가 없어 기본 전력으로 초기화합니다.");
        teamPowers = { 'KIA': 80, 'Samsung': 78, 'LG': 78, 'Doosan': 75, 'KT': 75, 'SSG': 72, 'NC': 70, 'Hanwha': 76, 'Lotte': 72, 'Kiwoom': 65 };
        return;
    }

    const teamBlocks = ROSTER_COMPRESSED.split('[');

    teamBlocks.forEach(block => {
        if (!block.trim()) return;

        const splitIdx = block.indexOf(']');
        if (splitIdx === -1) return;

        const teamName = block.substring(0, splitIdx).trim(); 
        const rosterData = block.substring(splitIdx + 1); 

        const ovrMatches = rosterData.match(/\/(\d+)/g);

        if (ovrMatches && ovrMatches.length > 0) {
    
            let totalOvr = 0;
            let count = 0;

            ovrMatches.forEach(match => {
                const val = parseInt(match.replace('/', ''));
                totalOvr += val;
                count++;
      
            });

            const avgOvr = Math.round(totalOvr / count);
            
            teamPowers[teamName] = avgOvr;
            console.log(`📊 [${teamName}] 전력 산출 완료: 평균 OVR ${avgOvr} (선수 ${count}명)`);
        }
    });
    console.log("🔥 전체 구단 전력 초기화 완료:", teamPowers);
}
function loadAutoSave() {
    const raw = localStorage.getItem('kbo_autosave');
    if (!raw) {
        alert("자동 저장된 데이터가 없습니다.");
        return;
    }
    const data = JSON.parse(raw);
    loadGameData(data);
}
function pickOutfit(vibe, intimacy, place, season) {
    if (typeof WARDROBE_DB === 'undefined') return { top: "티셔츠", bottom: "반바지", shoes: "슬리퍼", misc: "없음" };
    
    const getRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
    
    let top = getRandom(WARDROBE_DB.tops);
    let bot = getRandom(WARDROBE_DB.bottoms);
    
    if (Math.random() < 0.5 && vibe) {
        const vTops = WARDROBE_DB.tops.filter(t => t.t.some(tag => vibe.includes(tag)));
        if (vTops.length > 0) top = getRandom(vTops);
        
        const vBots = WARDROBE_DB.bottoms.filter(b => b.t.some(tag => vibe.includes(tag)));
        if (vBots.length > 0) bot = getRandom(vBots);
    }

    return {
        top: top.n,
        bottom: bot.n,
        shoes: getRandom(WARDROBE_DB.shoes),
        misc: getRandom(WARDROBE_DB.acc)
    };
}