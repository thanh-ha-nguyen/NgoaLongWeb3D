import type { Language, CutsceneMode } from './settings.ts'
import type { DamageChannel } from './types.ts'
import type { CharacterAnimationClip } from '../scene/characterModels.ts'

export const SUPPORTED_LANGUAGES: ReadonlyArray<{
  id: Language
  nativeLabel: string
}> = [
  { id: 'vi', nativeLabel: 'Tiếng Việt' },
  { id: 'en', nativeLabel: 'English' },
]

export function pickLocalized<T>(language: Language, vi: T, en: T): T {
  return language === 'en' ? en : vi
}

export function formatLevel(language: Language, level: number): string {
  return language === 'en' ? `Lv.${level}` : `Cấp ${level}`
}

export interface UiCopy {
  documentTitle: string
  common: {
    close: string
    closeDialogAria: string
    bossTag: string
  }
  toastsAria: string
  scene: {
    loadingSceneLabel: string
    loadingBattleLabel: string
    loadingShowcaseLabel: string
  }
  topBar: {
    navAria: string
    resourcesAria: string
    actionsAria: string
    brandTitle: string
    yearLabel: (year: number) => string
    seasonTooltip: string
    seasonAdvanceBtn: string
    keepLabel: string
    keepTip: string
    silverLabel: string
    silverTip: string
    grainLabel: string
    grainTip: (maxGrain: string) => string
    reservesLabel: string
    reservesTip: (maxReserve: string) => string
    meritLabel: string
    meritTip: string
    ordersLabel: string
    ordersTip: string
    powerLabel: string
    powerTip: string
    campaignBtn: string
    formationBtn: string
    generalsBtn: string
    armoryBtn: string
    muteTip: string
    unmuteTip: string
    settingsBtn: string
    settingsTip: string
    resetBtn: string
    resetTip: string
  }
  citadel: {
    bottomAria: string
    dockLabel: string
    activityTitle: string
    activityWelcome: string
    upgradeAvailableTag: string
    autoRotateOn: string
    autoRotateOff: string
    resetCameraBtn: string
    resetCameraTip: string
    characterShowcaseBtn: string
    characterShowcaseTip: string
  }
  settings: {
    kicker: string
    title: string
    subtitle: string
    languageSectionTitle: string
    languageSectionBadge: string
    languageGroupAria: string
    languageHint: string
    graphicsSectionTitle: string
    graphicsGroupAria: string
    shadowBadge: (px: number) => string
    particlesBadge: (count: number) => string
    texturesBadge: (enabled: boolean) => string
    citadelLifeBadge: (full: boolean) => string
    lodBadge: (textureSize: 0 | 128 | 256, maxFlankerSoldiers: number) => string
    cutsceneSectionTitle: string
    cutsceneSectionBadge: string
    cutsceneGroupAria: string
    cutsceneSkipHint: string
    cutsceneOptions: Record<CutsceneMode, { label: string; description: string }>
    audioSectionTitle: string
    audioSectionBadge: string
    audioMutedBadge: string
    masterVolumeLabel: string
    sfxLabel: string
    ambienceLabel: string
    muteLabel: string
    resetDefaultsBtn: string
    closeBtn: string
  }
  resetDialog: {
    kicker: string
    title: string
    subtitle: string
    cancelBtn: string
    confirmBtn: string
  }
  buildingModal: {
    upgradeHeader: string
    mainHallCapHint: (capStr: string) => string
    subCapHint: (capStr: string) => string
    capReachedBtn: (capStr: string) => string
    upgradeToBtn: (nextLvStr: string, costFormatted: string) => string
    mainHall: {
      taxTitle: string
      taxDesc: string
      collectTaxBtn: (taxFormatted: string) => string
      overviewTitle: string
      bossUnlocksTitle: string
      bossCleared: string
      bossUnlockCap: (capStr: string) => string
      bossPrefix: string
    }
    trainingGround: {
      tabGenerals: string
      tabFormation: string
      tabRecruit: (pending: number) => string
      tabMatrix: string
      ownedListTitle: string
      powerShort: string
      officerMeta: (
        lv: number,
        cap: number,
        exp: number,
        nextExp: number,
        troops: number,
        maxTroops: number,
      ) => string
      trainMeritBtn: string
      trainSilverBtn: string
      statLabels: {
        physicalAtk: string
        physicalDef: string
        tacticAtk: string
        tacticDef: string
        strategyAtk: string
        strategyDef: string
      }
      skillHeader: (name: string) => string
      equippedTitle: string
      emptySlot: string
      unequipBtn: string
      traitLine: (troopName: string, lead: number, might: number, intel: number) => string
      recruitedBadge: string
      recruitCostBtn: (costFormatted: string) => string
      unlockStageBadge: (stageName: string) => string
      tavernSourceBadge: string
      matrixTitle: string
      matrixDesc: string
      matrixCorner: string
    }
    barracks: {
      reserveTitle: string
      reserveDescPrefix: string
      reserveDescSuffix: string
      replenishAllBtn: string
      militiaBtn: string
      recruitReserveBtn: (amt: number, grainUsed: number) => string
      troopStatusTitle: string
    }
    armory: {
      tabGear: (count: number) => string
      tabShop: string
      quickEquipHint: (capStr: string) => string
      equippedByBadge: (owner: string) => string
      atCapBtn: (capStr: string) => string
      enhanceBtn: (costFormatted: string) => string
      alreadyEquippedBtn: string
      equipForBtn: (name: string) => string
      sellBtn: string
      shopStatLine: (
        slotName: string,
        baseStat: number,
        statLabel: string,
        perLevel: number,
      ) => string
      buyBtn: (costFormatted: string) => string
    }
    strategyHall: {
      tabTech: string
      tabFormations: string
      techProgress: (lv: number, cap: number, bonus: number) => string
      atCapShort: string
      upgradeMeritBtn: (costFormatted: string) => string
      formationProgress: (
        lv: number,
        cap: number,
        slots: number,
        bonus: number,
        statLabel: string,
      ) => string
      formationUnlockHint: string
    }
    market: {
      grainPriceTitle: (seasonName: string) => string
      grainPriceUnit: (price: number) => string
      grainStorageSummary: (cur: string, max: string) => string
      advanceSeasonBtn: string
      buyTitle: string
      buyDesc: string
      buyBtn: (actual: number, costFormatted: string) => string
      sellTitle: string
      sellDesc: string
      sellBtn: (actual: number, gainFormatted: string) => string
    }
    tavern: {
      parleyTitle: string
      parleyDesc: (silverFormatted: string, talkCount: number) => string
      parleyHint: (level: number) => string
      talkBtn: (costFormatted: string) => string
      rosterTitle: string
      statsLine: (troopName: string, lead: number, might: number, intel: number) => string
      skillPrefix: string
      soulsLabel: (have: number, required: number) => string
      exchangeBtn: (required: number) => string
      recruitedBadge: string
      progressAria: (heroName: string, have: number, required: number) => string
    }
  }
  formation: {
    colLabels: [string, string, string]
    selectTitle: string
    selectSubtitle: string
    totalPowerLabel: string
    slotsShort: (count: number) => string
    boardTitle: (formationName: string) => string
    slotCoord: (slotNum: number) => string
    lockedSlot: string
    emptySlot: string
    removeFromSlotBtn: (slotNum: number) => string
    assignToSlotTitle: (slotNum: number) => string
    officerSummary: (lvStr: string, power: number, skillName: string) => string
    assignedHereBtn: string
    swapSlotBtn: (slotNum: number) => string
    deployHereBtn: string
  }
  campaign: {
    kicker: string
    title: string
    subtitle: string
    needPrevMap: (prevMapName: string) => string
    needMainHall: (lvStr: string) => string
    deployedHeader: (formationName: string, count: number) => string
    totalPowerLabel: string
    battleCostLabel: string
    battleCostFree: string
    battleCostOrders: (cost: number) => string
    replenishBtn: string
    editFormationBtn: string
    stageTitle: (order: number, name: string) => string
    clearedBadge: string
    enemiesHeader: (count: number) => string
    recPowerLabel: string
    rewardPrefix: string
    rewardSilverText: (silver: number) => string
    firstClearText: (bonus: number) => string
    rewardMeritText: (merit: number) => string
    dropText: (itemName: string) => string
    unlockText: (generalName: string) => string
    lockedBtn: string
    noOfficersBtn: string
    replayBtn: string
    attackBtn: string
  }
  battle: {
    bannerAria: string
    reportAria: string
    controlsAria: string
    alliesLabel: string
    enemyFallbackLabel: string
    finishedLabel: string
    startLabel: string
    roundLabel: (round: number) => string
    reportKicker: string
    victoryHeading: string
    defeatHeading: string
    stageRoundsSummary: (stageName: string, rounds: number) => string
    rewardsTitle: string
    rewardSilver: (amount: string) => string
    rewardMerit: (amount: string) => string
    rewardExp: (exp: number) => string
    droppedItem: (name: string) => string
    unlockedGeneral: (name: string) => string
    unlockedCap: (capStr: string) => string
    returnCitadelBtn: string
    nextCampaignBtn: string
    waitingLog: string
    cutsceneBtn: (modeLabel: string) => string
    speedBtn: (speed: number) => string
    skipBtn: string
    moraleShort: string
    stunPopup: string
    critPrefix: string
    stunnedTag: string
    defDownTag: string
    atkUpTag: string
    muteBtn: string
    muteTip: string
    unmuteTip: string
    detailedLogTitle: string
    showLogBtn: (count: number) => string
    hideLogBtn: (count: number) => string
    emptyLogText: string
    eventSkillTag: string
    eventCritTag: string
    eventStunTag: string
    eventRoundLabel: (round: number) => string
  }
  cutscene: {
    channelLabels: Record<DamageChannel, string>
    sideAlly: string
    sideEnemy: string
    sealMorale100: string
    skillAria: (skillName: string) => string
    skipHintShort: string
    skipHintFull: string
  }
  showcase: {
    headerAria: string
    modelSelectAria: string
    modelSelectLabel: string
    noModelsAvailable: string
    controlsAria: string
    clipsAria: string
    variantAria: string
    playbackAria: string
    frameAria: string
    lodAria: string
    cameraAria: string
    kicker: string
    meshStats: (visible: number, total: number, clips: number, visibleTriangles?: number) => string
    clipsLabel: string
    clipRandom: string
    clipRandomTip: string
    variantLabel: string
    variantRandom: string
    clipLabels: Record<CharacterAnimationClip, string>
    playbackLabel: string
    playBtn: string
    pauseBtn: string
    loopOn: string
    loopOff: string
    speedLabel: (speed: number) => string
    frameLabel: string
    prevFrameBtn: string
    nextFrameBtn: string
    frameScrubAria: string
    frameStatus: (clipName: string, frame: number, totalFrames: number) => string
    lodLabel: string
    cameraLabel: string
    autoRotateOn: string
    autoRotateOff: string
    resetCameraBtn: string
    hideHudBtn: string
    showHudBtn: string
    toggleHudAria: string
    battleDemoBtn: string
    backToCitadelBtn: string
  }
  toasts: {
    upgradeSuccess: (buildingName: string, nextLvStr: string) => string
    collectTaxSuccess: string
    collectTaxNoOrders: string
    seasonAdvanced: (seasonName: string) => string
    enhanceSuccess: string
    tradeSuccess: string
    militaryUpdated: string
    tavernTalkSuccess: string
    tavernTalkNotEnoughSilver: string
    tavernRecruitSuccess: (heroName: string) => string
    languageSwitched: string
    saveReset: string
  }
}

export const UI_COPY: Record<Language, UiCopy> = {
  vi: {
    documentTitle: 'Ngọa Long Web 3D — Tam Quốc Chiến Thuật',
    common: {
      close: 'Đóng',
      closeDialogAria: 'Đóng cửa sổ',
      bossTag: 'Thủ Lĩnh',
    },
    toastsAria: 'Thông báo nhanh',
    scene: {
      loadingSceneLabel: 'Đang dựng Thành Chính 3D…',
      loadingBattleLabel: 'Đang khai mở Chiến Trường 3D…',
      loadingShowcaseLabel: 'Đang nạp Mô Hình Nhân Vật 3D…',
    },
    topBar: {
      navAria: 'Thanh tài nguyên và điều hướng chính',
      resourcesAria: 'Tài nguyên',
      actionsAria: 'Lối tắt chiến thuật',
      brandTitle: 'Ngọa Long 3D',
      yearLabel: (year) => `Năm ${year}`,
      seasonTooltip: 'Mùa hiện tại ảnh hưởng cảnh quan 3D và giá Lúa',
      seasonAdvanceBtn: 'Sang Mùa',
      keepLabel: 'Thành',
      keepTip: 'Cấp Thành Chính',
      silverLabel: 'Bạc',
      silverTip: 'Bạc: nâng cấp kiến trúc & cường hóa trang bị',
      grainLabel: 'Lúa',
      grainTip: (maxGrain) => `Lúa (Tối đa ${maxGrain})`,
      reservesLabel: 'Binh',
      reservesTip: (maxReserve) => `Binh lực dự bị (Tối đa ${maxReserve})`,
      meritLabel: 'Chiến Công',
      meritTip: 'Chiến Công: nghiên cứu khoa kỹ & trận pháp',
      ordersLabel: 'Quân Lệnh',
      ordersTip: 'Quân Lệnh dùng khi xuất chiến chinh phạt',
      powerLabel: 'Lực Chiến',
      powerTip: 'Tổng lực chiến đội hình xuất trận',
      campaignBtn: '⚔ Phó Bản',
      formationBtn: 'Trận Pháp',
      generalsBtn: 'Võ Tướng',
      armoryBtn: 'Cửa Hiệu',
      muteTip: 'Tắt âm thanh',
      unmuteTip: 'Bật âm thanh',
      settingsBtn: '⚙ Cài Đặt',
      settingsTip: 'Cài đặt ngôn ngữ, đồ họa, cắt cảnh & âm thanh',
      resetBtn: 'Chơi Lại',
      resetTip: 'Chơi lại từ đầu',
    },
    citadel: {
      bottomAria: 'Công trình và nhật ký thành trì',
      dockLabel: 'Lối tắt công trình trong thành',
      activityTitle: 'Chiến Báo & Nội Chính',
      activityWelcome: 'Chào mừng Chúa Công đến với Thành Chính 3D!',
      upgradeAvailableTag: 'Có thể nâng cấp',
      autoRotateOn: 'Xoay: Bật',
      autoRotateOff: 'Xoay: Tắt',
      resetCameraBtn: 'Góc Gốc',
      resetCameraTip: 'Đưa góc nhìn về toàn cảnh Thành Trì',
      characterShowcaseBtn: 'Mô Hình 3D',
      characterShowcaseTip: 'Xem mô hình 3D và hoạt ảnh nhân vật',
    },
    settings: {
      kicker: 'HỆ THỐNG & TRẢI NGHIỆM',
      title: 'Cài Đặt Hệ Thống',
      subtitle: 'Điều chỉnh ngôn ngữ, đồ họa 3D, hiệu ứng cắt cảnh tuyệt kỹ và âm thanh.',
      languageSectionTitle: 'Ngôn Ngữ Giao Diện',
      languageSectionBadge: 'Đơn ngữ',
      languageGroupAria: 'Chọn ngôn ngữ hiển thị',
      languageHint:
        'Hiển thị toàn bộ giao diện, nhãn công trình 3D và chiến báo theo một ngôn ngữ duy nhất.',
      graphicsSectionTitle: 'Chất Lượng Đồ Họa 3D',
      graphicsGroupAria: 'Chọn chất lượng đồ họa',
      shadowBadge: (px) => `Bóng: ${px}px`,
      particlesBadge: (count) => `Hạt thời tiết: ${count}`,
      texturesBadge: (enabled) => `Chất liệu 3D: ${enabled ? 'Bật' : 'Đơn sắc'}`,
      citadelLifeBadge: (full) => `Sinh hoạt thành: ${full ? 'Đầy đủ' : 'Nhẹ'}`,
      lodBadge: (textureSize, maxFlankerSoldiers) =>
        textureSize > 0
          ? `Chi tiết 3D: ${textureSize}px, 1+${maxFlankerSoldiers} quân/ô`
          : `Chi tiết 3D: Tối giản, 1+${maxFlankerSoldiers} quân/ô`,
      cutsceneSectionTitle: 'Cắt Cảnh Tuyệt Kỹ',
      cutsceneSectionBadge: '3 Phong Cách Xoay Vòng',
      cutsceneGroupAria: 'Chế độ cắt cảnh tuyệt kỹ',
      cutsceneSkipHint: 'Nhấn chuột hoặc Space để bỏ qua tức thì',
      cutsceneOptions: {
        all: {
          label: 'Tất cả',
          description: 'Phát cắt cảnh mỗi khi bất kỳ võ tướng nào đủ 100 Sĩ Khí tung tuyệt kỹ.',
        },
        'allies-boss': {
          label: 'Phe ta & Thủ lĩnh',
          description: 'Chỉ phát cắt cảnh cho tướng phe ta và Thủ Lĩnh để trận đấu gọn hơn.',
        },
        off: {
          label: 'Tắt',
          description: 'Bỏ qua cắt cảnh, giữ nguyên góc nhìn toàn trận 3D.',
        },
      },
      audioSectionTitle: 'Âm Thanh Tổng Hợp',
      audioSectionBadge: 'Web Audio',
      audioMutedBadge: 'Đang tắt tiếng',
      masterVolumeLabel: 'Âm lượng tổng',
      sfxLabel: 'Hiệu ứng chiến đấu & nâng cấp',
      ambienceLabel: 'Nhạc nền cổ phong & tiếng suối / trống trận',
      muteLabel: 'Tạm tắt toàn bộ âm thanh',
      resetDefaultsBtn: 'Khôi Phục Mặc Định',
      closeBtn: 'Xong',
    },
    resetDialog: {
      kicker: 'Xác Nhận',
      title: 'Chơi Lại Từ Đầu?',
      subtitle:
        'Tiến trình thành trì và phó bản đã lưu trên trình duyệt sẽ được đặt lại về Năm 184 Xuân.',
      cancelBtn: 'Hủy',
      confirmBtn: 'Đặt Lại',
    },
    buildingModal: {
      upgradeHeader: 'Nâng Cấp Kiến Trúc',
      mainHallCapHint: (capStr) =>
        `Giới hạn hiện tại: ${capStr} (đánh thắng Thủ Lĩnh Phó Bản để mở thêm)`,
      subCapHint: (capStr) => `Giới hạn theo Thành Chính hiện tại: ${capStr}`,
      capReachedBtn: (capStr) => `Đạt trần ${capStr}`,
      upgradeToBtn: (nextLvStr, costFormatted) => `Nâng lên ${nextLvStr} (-${costFormatted} Bạc)`,
      mainHall: {
        taxTitle: 'Trưng Thu Bạc',
        taxDesc: 'Thu ngân lượng từ Thành Chính & Chợ để nâng cấp kiến trúc và cường hóa trang bị.',
        collectTaxBtn: (taxFormatted) => `Trưng Thu (+${taxFormatted} Bạc)`,
        overviewTitle: 'Tổng Quan Kiến Trúc',
        bossUnlocksTitle: 'Mốc Mở Giới Hạn Thành Chính',
        bossCleared: '✓ Đã thông',
        bossUnlockCap: (capStr) => `Mở ${capStr}`,
        bossPrefix: 'Thủ lĩnh:',
      },
      trainingGround: {
        tabGenerals: 'Võ Tướng & Huấn Luyện',
        tabFormation: 'Trận Pháp 3×3',
        tabRecruit: (pending) => `Chiêu Mộ Tướng (${pending} chờ)`,
        tabMatrix: 'Khắc Chế Binh Chủng',
        ownedListTitle: 'Danh Sách Võ Tướng Sở Hữu',
        powerShort: 'LC',
        officerMeta: (lv, cap, exp, nextExp, troops, maxTroops) =>
          `Cấp ${lv}/${cap} · Kinh nghiệm ${exp}/${nextExp} · Binh lực ${troops}/${maxTroops}`,
        trainMeritBtn: 'Huấn Luyện (-60 Chiến Công)',
        trainSilverBtn: 'Huấn Luyện (-120 Bạc)',
        statLabels: {
          physicalAtk: 'Vật Công',
          physicalDef: 'Vật Phòng',
          tacticAtk: 'Chiến Công',
          tacticDef: 'Chiến Phòng',
          strategyAtk: 'Mưu Công',
          strategyDef: 'Mưu Phòng',
        },
        skillHeader: (name) => `Kỹ Năng Sĩ Khí 100: ${name}`,
        equippedTitle: 'Trang Bị Đang Đeo (6 ô)',
        emptySlot: 'Trống',
        unequipBtn: 'Tháo',
        traitLine: (troopName, lead, might, intel) =>
          `${troopName} · Thống ${lead} / Võ ${might} / Trí ${intel}`,
        recruitedBadge: '✓ Đã chiêu mộ',
        recruitCostBtn: (costFormatted) => `Chiêu Mộ (${costFormatted} Bạc)`,
        unlockStageBadge: (stageName) => `Thắng ải: ${stageName}`,
        tavernSourceBadge: 'Quán Rượu (Hồn Tướng)',
        matrixTitle: 'Bảng Khắc Chế Binh Chủng',
        matrixDesc:
          'Bộ Binh khắc Thương Binh (125%) · Thương Binh khắc Kỵ Binh (125%) & Cung Binh (150%) · Kỵ Binh khắc Bộ Binh (125%).',
        matrixCorner: 'Công \\ Thủ',
      },
      barracks: {
        reserveTitle: 'Binh Lực Dự Bị',
        reserveDescPrefix: 'Hiện có',
        reserveDescSuffix: 'binh sĩ (1 Lúa = 1 Lính).',
        replenishAllBtn: 'Bổ Sung Đầy Tướng',
        militiaBtn: 'Nghĩa Binh (+Miễn Phí)',
        recruitReserveBtn: (amt, grainUsed) => `Chiêu +${amt} Lính (-${grainUsed} Lúa)`,
        troopStatusTitle: 'Quân Số Các Tướng',
      },
      armory: {
        tabGear: (count) => `Kho Trang Bị & Cường Hóa (${count})`,
        tabShop: 'Mua Trang Bị Cơ Bản',
        quickEquipHint: (capStr) =>
          `Trang bị nhanh cho tướng (giới hạn cường hóa tối đa bằng cấp Cửa Hiệu ${capStr}):`,
        equippedByBadge: (owner) => `Đang đeo: ${owner}`,
        atCapBtn: (capStr) => `Đạt trần ${capStr}`,
        enhanceBtn: (costFormatted) => `Cường Hóa (${costFormatted} Bạc)`,
        alreadyEquippedBtn: 'Đã trang bị',
        equipForBtn: (name) => `Đeo cho ${name}`,
        sellBtn: 'Bán',
        shopStatLine: (slotName, baseStat, statLabel, perLevel) =>
          `${slotName} · +${baseStat} ${statLabel} (+${perLevel}/cấp)`,
        buyBtn: (costFormatted) => `Mua (${costFormatted} Bạc)`,
      },
      strategyHall: {
        tabTech: 'Khoa Kỹ Toàn Quân (6 nhánh)',
        tabFormations: 'Thăng Cấp Trận Pháp',
        techProgress: (lv, cap, bonus) => `Cấp ${lv}/${cap} · +${bonus} chỉ số`,
        atCapShort: 'Đạt trần',
        upgradeMeritBtn: (costFormatted) => `Nâng (${costFormatted} C.Công)`,
        formationProgress: (lv, cap, slots, bonus, statLabel) =>
          `Cấp ${lv}/${cap} · ${slots} vị trí · +${bonus}% ${statLabel}`,
        formationUnlockHint: 'Cấp 3 mở 4 tướng · Cấp 5 mở tối đa 5 tướng ra trận.',
      },
      market: {
        grainPriceTitle: (seasonName) => `Giá Lương Thảo Mùa ${seasonName}`,
        grainPriceUnit: (price) => `${price} Bạc / 1 Lúa`,
        grainStorageSummary: (cur, max) => `Kho chứa: ${cur} / ${max} Lúa.`,
        advanceSeasonBtn: 'Sang Mùa (Đổi Giá & Thu Hoạch)',
        buyTitle: 'Mua Lúa',
        buyDesc: 'Mua vào khi mùa Hạ / Thu giá rẻ để tích trữ chiêu binh.',
        buyBtn: (actual, costFormatted) => `+${actual} Lúa (-${costFormatted} Bạc)`,
        sellTitle: 'Bán Lúa',
        sellDesc: 'Bán ra vào mùa Đông / Xuân giá cao để thu thêm Bạc.',
        sellBtn: (actual, gainFormatted) => `-${actual} Lúa (+${gainFormatted} Bạc)`,
      },
      tavern: {
        parleyTitle: 'Hội Đàm Danh Tướng',
        parleyDesc: (silverFormatted, talkCount) =>
          `Bạc hiện có: ${silverFormatted} — Đã hội đàm ${talkCount} lượt. Mỗi lượt gặp ngẫu nhiên 1 trong 4 danh tướng Quán Rượu để nhận 1–3 Hồn Tướng.`,
        parleyHint: (level) =>
          `Quán Rượu Cấp ${level}: tăng tỷ lệ nhận 2–3 Hồn Tướng; tái ngộ tướng đã chiêu mộ sẽ hoàn Bạc và thưởng Chiến Công.`,
        talkBtn: (costFormatted) => `Hội Đàm (-${costFormatted} Bạc)`,
        rosterTitle: 'Danh Tướng Quán Rượu',
        statsLine: (troopName, lead, might, intel) =>
          `${troopName} — Thống ${lead} / Võ ${might} / Trí ${intel}`,
        skillPrefix: 'Tuyệt kỹ:',
        soulsLabel: (have, required) => `Hồn Tướng: ${have}/${required}`,
        exchangeBtn: (required) => `Đổi ${required} Hồn Chiêu Mộ`,
        recruitedBadge: '✓ Đã chiêu mộ',
        progressAria: (heroName, have, required) => `Hồn Tướng ${heroName}: ${have}/${required}`,
      },
    },
    formation: {
      colLabels: ['Hậu', 'Trung', 'Tiền →'],
      selectTitle: 'Chọn Trận Pháp',
      selectSubtitle:
        'Thăng cấp trận pháp tại Phủ Sách Lược để mở khóa vị trí thứ 4 (Cấp 3) và thứ 5 (Cấp 5).',
      totalPowerLabel: 'Tổng Lực Chiến:',
      slotsShort: (count) => `${count} tướng`,
      boardTitle: (formationName) => `Bàn Cờ 3×3 (${formationName})`,
      slotCoord: (slotNum) => `Ô #${slotNum}`,
      lockedSlot: 'Khóa',
      emptySlot: '+ Trống',
      removeFromSlotBtn: (slotNum) => `Gỡ tướng khỏi Ô #${slotNum}`,
      assignToSlotTitle: (slotNum) => `Chọn Tướng vào Ô #${slotNum}`,
      officerSummary: (lvStr, power, skillName) =>
        `${lvStr} · LC ${power} · Tuyệt kỹ: ${skillName}`,
      assignedHereBtn: 'Đang ở ô này',
      swapSlotBtn: (slotNum) => `Đổi (Ô #${slotNum})`,
      deployHereBtn: 'Xếp vào ô',
    },
    campaign: {
      kicker: 'Phó Bản Cốt Truyện',
      title: 'Chinh Phạt Phó Bản',
      subtitle:
        'Đánh bại tuần tự các đạo quân địch để nhận Bạc, Chiến Công, Trang Bị và chiêu mộ Danh Tướng.',
      needPrevMap: (prevMapName) => `Cần thông ải ${prevMapName}`,
      needMainHall: (lvStr) => `Cần Thành Chính ${lvStr}`,
      deployedHeader: (formationName, count) =>
        `Đội Hình Xuất Trận: ${formationName} (${count} tướng)`,
      totalPowerLabel: 'Tổng Lực Chiến:',
      battleCostLabel: 'Chi phí mỗi trận:',
      battleCostFree: 'Miễn phí (Thành Chính < Cấp 10)',
      battleCostOrders: (cost) => `${cost} Quân Lệnh`,
      replenishBtn: 'Bổ Sung Quân',
      editFormationBtn: 'Sắp Xếp Trận',
      stageTitle: (order, name) => `Ải ${order}: ${name}`,
      clearedBadge: '✓ Đã thông',
      enemiesHeader: (count) => `Địch (${count} đội):`,
      recPowerLabel: 'LC khuyến nghị:',
      rewardPrefix: 'Thưởng:',
      rewardSilverText: (silver) => `+${silver} Bạc`,
      firstClearText: (bonus) => `(+${bonus} lần đầu)`,
      rewardMeritText: (merit) => `+${merit} Chiến Công`,
      dropText: (itemName) => `Rơi: ${itemName}`,
      unlockText: (generalName) => `Mở chiêu mộ: ${generalName}`,
      lockedBtn: 'Chưa mở',
      noOfficersBtn: 'Thiếu tướng',
      replayBtn: '⚔ Đánh lại',
      attackBtn: '⚔ Xuất Chiến',
    },
    battle: {
      bannerAria: 'Tiến trình trận chiến',
      reportAria: 'Chiến báo kết quả',
      controlsAria: 'Điều khiển trận đấu',
      alliesLabel: 'Quân Ta',
      enemyFallbackLabel: 'Địch Quân',
      finishedLabel: 'Kết Thúc',
      startLabel: 'Khai Chiến',
      roundLabel: (round) => `Lượt ${round}`,
      reportKicker: 'Chiến Báo Phó Bản',
      victoryHeading: 'CHIẾN THẮNG!',
      defeatHeading: 'THẤT BẠI',
      stageRoundsSummary: (stageName, rounds) => `Ải ${stageName} · Tổng ${rounds} lượt giao chiến`,
      rewardsTitle: 'Chiến Lợi Phẩm',
      rewardSilver: (amount) => `+${amount} Bạc`,
      rewardMerit: (amount) => `+${amount} Chiến Công`,
      rewardExp: (exp) => `+${exp} kinh nghiệm / tướng`,
      droppedItem: (name) => `🎁 Rơi đồ: ${name}`,
      unlockedGeneral: (name) => `★ Mở chiêu mộ: ${name}`,
      unlockedCap: (capStr) => `🏰 Mở giới hạn Thành Chính ${capStr}!`,
      returnCitadelBtn: 'Về Thành Chính',
      nextCampaignBtn: 'Phó Bản Tiếp Theo',
      waitingLog: 'Đội hình sẵn sàng khai chiến...',
      cutsceneBtn: (modeLabel) => `Cắt cảnh: ${modeLabel}`,
      speedBtn: (speed) => `Tốc độ: ${speed}×`,
      skipBtn: 'Bỏ Qua',
      moraleShort: 'SK',
      stunPopup: 'CHOÁNG!',
      critPrefix: 'BẠO ',
      stunnedTag: 'Choáng',
      defDownTag: '-Giáp',
      atkUpTag: '+Công',
      muteBtn: 'Tắt tiếng',
      muteTip: 'Tắt âm thanh',
      unmuteTip: 'Bật lại âm thanh',
      detailedLogTitle: 'Chiến Báo Chi Tiết',
      showLogBtn: (count) => `Xem chiến báo (${count} diễn biến)`,
      hideLogBtn: (count) => `Ẩn chiến báo (${count} diễn biến)`,
      emptyLogText: 'Chưa có diễn biến chiến đấu nào được ghi nhận.',
      eventSkillTag: 'Tuyệt Kỹ',
      eventCritTag: 'Bạo Kích',
      eventStunTag: 'Choáng',
      eventRoundLabel: (round) => `Lượt ${round}`,
    },
    cutscene: {
      channelLabels: {
        strategy: 'MƯU CÔNG',
        tactic: 'CHIẾN PHÁP',
        physical: 'VẬT CÔNG',
      },
      sideAlly: 'PHE TA',
      sideEnemy: 'ĐỊCH',
      sealMorale100: 'SĨ KHÍ 100',
      skillAria: (skillName) => `Kỹ năng ${skillName}. Bấm để bỏ qua`,
      skipHintShort: 'Space / Nhấn',
      skipHintFull: 'Space / Nhấn để bỏ qua',
    },
    showcase: {
      headerAria: 'Thông tin mô hình nhân vật 3D',
      modelSelectAria: 'Chọn mô hình nhân vật 3D',
      modelSelectLabel: 'Mô hình',
      noModelsAvailable: 'Chưa có tệp GLB trong public/models',
      controlsAria: 'Bảng điều khiển hoạt ảnh và chi tiết 3D',
      clipsAria: 'Chọn hoạt ảnh nhân vật',
      variantAria: 'Chọn biến thể hoạt ảnh',
      playbackAria: 'Điều khiển phát hoạt ảnh',
      frameAria: 'Kiểm tra từng khung hình hoạt ảnh',
      lodAria: 'Chọn mức chi tiết LOD',
      cameraAria: 'Điều khiển góc nhìn 3D',
      kicker: 'TRƯNG BÀY MÔ HÌNH GLB 3D',
      meshStats: (visible, total, clips, visibleTriangles = 0) =>
        visibleTriangles > 0
          ? `${visibleTriangles.toLocaleString('vi-VN')} tam giác · ${clips} hoạt ảnh`
          : `${visible}/${total} lưới · ${clips} hoạt ảnh`,
      clipsLabel: 'Hoạt Ảnh',
      clipRandom: 'Ngẫu nhiên',
      clipRandomTip: 'Đổi ngẫu nhiên hoạt ảnh mỗi 3 giây (trừ Trúng Đòn & Tử Trận)',
      variantLabel: 'Biến Thể',
      variantRandom: 'Ngẫu nhiên',
      clipLabels: {
        Idle: 'Đứng Chờ',
        Move: 'Di Chuyển',
        Attack: 'Đánh Thường',
        Skill: 'Tuyệt Kỹ',
        Hit: 'Trúng Đòn',
        Death: 'Tử Trận',
      },
      playbackLabel: 'Phát Lại',
      playBtn: 'Phát',
      pauseBtn: 'Tạm Dừng',
      loopOn: 'Lặp: Bật',
      loopOff: 'Lặp: Tắt',
      speedLabel: (speed) => `Tốc độ: ${speed}×`,
      frameLabel: 'Khung Hình (24 fps)',
      prevFrameBtn: '◀ 1',
      nextFrameBtn: '1 ▶',
      frameScrubAria: 'Thanh trượt chọn từng khung hình hoạt ảnh',
      frameStatus: (clipName, frame, totalFrames) =>
        clipName ? `${clipName} · ${frame}/${totalFrames}` : `${frame}/${totalFrames}`,
      lodLabel: 'Mức LOD',
      cameraLabel: 'Góc Nhìn',
      autoRotateOn: 'Xoay: Bật',
      autoRotateOff: 'Xoay: Tắt',
      resetCameraBtn: 'Góc Gốc',
      hideHudBtn: 'Ẩn HUD (H)',
      showHudBtn: 'Hiện HUD (H)',
      toggleHudAria: 'Ẩn hoặc hiện toàn bộ giao diện trưng bày',
      battleDemoBtn: '⚔ Thử Chiến Đấu',
      backToCitadelBtn: 'Về Thành Chính',
    },
    toasts: {
      upgradeSuccess: (buildingName, nextLvStr) => `🏯 ${buildingName} thăng cấp ${nextLvStr}!`,
      collectTaxSuccess: '💰 Thu thuế ngân khố thành công!',
      collectTaxNoOrders: 'Đã hết Quân Lệnh để thu thuế!',
      seasonAdvanced: (seasonName) => `🍃 Đã sang mùa ${seasonName}!`,
      enhanceSuccess: '⚒ Cường hóa trang bị thành công!',
      tradeSuccess: '🪙 Giao dịch hoàn tất!',
      militaryUpdated: '⚔ Quân vụ đã được điều chỉnh!',
      tavernTalkSuccess: '🍶 Hội Đàm Quán Rượu thành công!',
      tavernTalkNotEnoughSilver: 'Không đủ Bạc để Hội Đàm tại Quán Rượu!',
      tavernRecruitSuccess: (heroName) => `★ Đã chiêu mộ danh tướng ${heroName}!`,
      languageSwitched: '🌐 Đã chuyển ngôn ngữ sang Tiếng Việt.',
      saveReset: '🔄 Đã đặt lại tiến trình thành trì!',
    },
  },
  en: {
    documentTitle: 'Ngoa Long Web 3D — Three Kingdoms Tactics',
    common: {
      close: 'Close',
      closeDialogAria: 'Close dialog',
      bossTag: 'Boss',
    },
    toastsAria: 'Quick notifications',
    scene: {
      loadingSceneLabel: 'Loading 3D Imperial Citadel…',
      loadingBattleLabel: 'Preparing 3D Battle Arena…',
      loadingShowcaseLabel: 'Loading 3D Character Model…',
    },
    topBar: {
      navAria: 'Resources and main navigation bar',
      resourcesAria: 'Resources',
      actionsAria: 'Tactical shortcuts',
      brandTitle: 'Ngoa Long 3D',
      yearLabel: (year) => `Year ${year}`,
      seasonTooltip: 'Current season shapes 3D weather and Grain market rates',
      seasonAdvanceBtn: 'Next Season',
      keepLabel: 'Keep',
      keepTip: 'Main Keep Level',
      silverLabel: 'Silver',
      silverTip: 'Silver: building upgrades & gear enhancement',
      grainLabel: 'Grain',
      grainTip: (maxGrain) => `Grain (Cap ${maxGrain})`,
      reservesLabel: 'Troops',
      reservesTip: (maxReserve) => `Soldier Reserves (Cap ${maxReserve})`,
      meritLabel: 'Merit',
      meritTip: 'Merit: tactical research & officer training',
      ordersLabel: 'Orders',
      ordersTip: 'Command Orders spent per campaign battle',
      powerLabel: 'Power',
      powerTip: 'Combined combat power of deployed squadrons',
      campaignBtn: '⚔ Campaign',
      formationBtn: 'Formation',
      generalsBtn: 'Generals',
      armoryBtn: 'Armory',
      muteTip: 'Mute audio',
      unmuteTip: 'Unmute audio',
      settingsBtn: '⚙ Settings',
      settingsTip: 'Configure language, graphics, cut-scenes & audio',
      resetBtn: 'Reset',
      resetTip: 'Start a fresh campaign save',
    },
    citadel: {
      bottomAria: 'Citadel buildings and activity log',
      dockLabel: 'Citadel building shortcuts',
      activityTitle: 'Citadel Chronicle',
      activityWelcome: 'Welcome, My Lord, to your 3D Imperial Citadel!',
      upgradeAvailableTag: 'Upgrade available',
      autoRotateOn: 'Orbit: On',
      autoRotateOff: 'Orbit: Off',
      resetCameraBtn: 'Reset View',
      resetCameraTip: 'Reset camera to Citadel overview',
      characterShowcaseBtn: '3D Model',
      characterShowcaseTip: 'Inspect 3D character model and animations',
    },
    settings: {
      kicker: 'SYSTEM & EXPERIENCE',
      title: 'System Settings',
      subtitle:
        'Adjust display language, 3D graphics quality, hero skill cut-scenes, and synthesized audio.',
      languageSectionTitle: 'Display Language',
      languageSectionBadge: 'Monolingual',
      languageGroupAria: 'Choose display language',
      languageHint:
        'Render all menus, 3D Citadel building labels, battle plates, and logs strictly in one language.',
      graphicsSectionTitle: '3D Graphics Quality',
      graphicsGroupAria: 'Choose 3D graphics quality',
      shadowBadge: (px) => `Shadows: ${px}px`,
      particlesBadge: (count) => `Weather particles: ${count}`,
      texturesBadge: (enabled) => `3D textures: ${enabled ? 'On' : 'Flat'}`,
      citadelLifeBadge: (full) => `Citadel life: ${full ? 'Full' : 'Light'}`,
      lodBadge: (textureSize, maxFlankerSoldiers) =>
        textureSize > 0
          ? `3D LOD: ${textureSize}px, 1+${maxFlankerSoldiers} squad`
          : `3D LOD: Low-poly, 1+${maxFlankerSoldiers} squad`,
      cutsceneSectionTitle: 'Hero Skill Cut-scenes',
      cutsceneSectionBadge: '3 Rotating Styles',
      cutsceneGroupAria: 'Choose hero skill cut-scene mode',
      cutsceneSkipHint: 'Click or press Space to skip immediately',
      cutsceneOptions: {
        all: {
          label: 'All Officers',
          description: 'Play cinematic cut-scenes whenever any officer reaches 100 Morale.',
        },
        'allies-boss': {
          label: 'Allies & Boss',
          description:
            'Play cut-scenes only for allied officers and stage Bosses for faster pacing.',
        },
        off: {
          label: 'Off',
          description: 'Skip cut-scenes and hold the tactical 3D arena camera.',
        },
      },
      audioSectionTitle: 'Procedural Audio',
      audioSectionBadge: 'Web Audio',
      audioMutedBadge: 'Muted',
      masterVolumeLabel: 'Master Volume',
      sfxLabel: 'Combat & Upgrade Sound Effects',
      ambienceLabel: 'Pentatonic Score, Stream & War Drums',
      muteLabel: 'Mute All Audio Channels',
      resetDefaultsBtn: 'Restore Defaults',
      closeBtn: 'Done',
    },
    resetDialog: {
      kicker: 'Confirmation',
      title: 'Reset Campaign Save?',
      subtitle: 'Your browser citadel and campaign progress will be reset to Year 184 Spring.',
      cancelBtn: 'Cancel',
      confirmBtn: 'Reset',
    },
    buildingModal: {
      upgradeHeader: 'Upgrade Structure',
      mainHallCapHint: (capStr) =>
        `Current level cap: ${capStr} (defeat Campaign Bosses to raise cap)`,
      subCapHint: (capStr) => `Capped by current Main Keep level: ${capStr}`,
      capReachedBtn: (capStr) => `Capped at ${capStr}`,
      upgradeToBtn: (nextLvStr, costFormatted) =>
        `Upgrade to ${nextLvStr} (-${costFormatted} Silver)`,
      mainHall: {
        taxTitle: 'Collect Silver Tax',
        taxDesc: 'Levy taxes from Main Keep & Market to fund upgrades and gear enhancements.',
        collectTaxBtn: (taxFormatted) => `Collect (+${taxFormatted} Silver)`,
        overviewTitle: 'Citadel Overview',
        bossUnlocksTitle: 'Main Keep Cap Milestones',
        bossCleared: '✓ Cleared',
        bossUnlockCap: (capStr) => `Unlocks ${capStr}`,
        bossPrefix: 'Boss:',
      },
      trainingGround: {
        tabGenerals: 'Generals & Training',
        tabFormation: '3×3 Formation',
        tabRecruit: (pending) => `Recruit (${pending} ready)`,
        tabMatrix: 'Unit Counter Matrix',
        ownedListTitle: 'Recruited Officers',
        powerShort: 'Pwr',
        officerMeta: (lv, cap, exp, nextExp, troops, maxTroops) =>
          `Lv.${lv}/${cap} · EXP ${exp}/${nextExp} · Troops ${troops}/${maxTroops}`,
        trainMeritBtn: 'Train (-60 Merit)',
        trainSilverBtn: 'Train (-120 Silver)',
        statLabels: {
          physicalAtk: 'Physical ATK',
          physicalDef: 'Physical DEF',
          tacticAtk: 'Tactic ATK',
          tacticDef: 'Tactic DEF',
          strategyAtk: 'Strategy ATK',
          strategyDef: 'Strategy DEF',
        },
        skillHeader: (name) => `100 Morale Skill: ${name}`,
        equippedTitle: 'Equipped Gear (6 slots)',
        emptySlot: 'Empty',
        unequipBtn: 'Unequip',
        traitLine: (troopName, lead, might, intel) =>
          `${troopName} · LDR ${lead} / MGT ${might} / INT ${intel}`,
        recruitedBadge: '✓ Recruited',
        recruitCostBtn: (costFormatted) => `Recruit (${costFormatted} Silver)`,
        unlockStageBadge: (stageName) => `Clear: ${stageName}`,
        tavernSourceBadge: 'Tavern (Hero Souls)',
        matrixTitle: 'Troop Counter Matrix',
        matrixDesc:
          'Infantry counters Spearmen (125%) · Spearmen counter Cavalry (125%) & Archers (150%) · Cavalry counters Infantry (125%).',
        matrixCorner: 'ATK \\ DEF',
      },
      barracks: {
        reserveTitle: 'Soldier Reserves',
        reserveDescPrefix: 'Available',
        reserveDescSuffix: 'troops (1 Grain = 1 Soldier).',
        replenishAllBtn: 'Reinforce All',
        militiaBtn: 'Call Militia (Free)',
        recruitReserveBtn: (amt, grainUsed) => `Recruit +${amt} (-${grainUsed} Grain)`,
        troopStatusTitle: 'Officer Troop Strength',
      },
      armory: {
        tabGear: (count) => `Inventory & Enhance (${count})`,
        tabShop: 'Basic Gear Shop',
        quickEquipHint: (capStr) =>
          `Quick-equip officer gear (enhancement capped at Armory ${capStr}):`,
        equippedByBadge: (owner) => `On: ${owner}`,
        atCapBtn: (capStr) => `Max ${capStr}`,
        enhanceBtn: (costFormatted) => `Enhance (${costFormatted} Silver)`,
        alreadyEquippedBtn: 'Equipped',
        equipForBtn: (name) => `Equip on ${name}`,
        sellBtn: 'Sell',
        shopStatLine: (slotName, baseStat, statLabel, perLevel) =>
          `${slotName} · +${baseStat} ${statLabel} (+${perLevel}/Lv)`,
        buyBtn: (costFormatted) => `Buy (${costFormatted} Silver)`,
      },
      strategyHall: {
        tabTech: 'Military Tech (6 branches)',
        tabFormations: 'Upgrade Formations',
        techProgress: (lv, cap, bonus) => `Lv.${lv}/${cap} · +${bonus} stat bonus`,
        atCapShort: 'Maxed',
        upgradeMeritBtn: (costFormatted) => `Research (${costFormatted} Merit)`,
        formationProgress: (lv, cap, slots, bonus, statLabel) =>
          `Lv.${lv}/${cap} · ${slots} slots · +${bonus}% ${statLabel}`,
        formationUnlockHint: 'Lv.3 unlocks 4th slot · Lv.5 unlocks 5th deployment slot.',
      },
      market: {
        grainPriceTitle: (seasonName) => `${seasonName} Grain Market`,
        grainPriceUnit: (price) => `${price} Silver / Grain`,
        grainStorageSummary: (cur, max) => `Granary: ${cur} / ${max} Grain.`,
        advanceSeasonBtn: 'Next Season (Shift Rates)',
        buyTitle: 'Buy Grain',
        buyDesc: 'Stockpile cheaper Grain during Summer and Autumn for troop recruitment.',
        buyBtn: (actual, costFormatted) => `+${actual} Grain (-${costFormatted} Silver)`,
        sellTitle: 'Sell Grain',
        sellDesc: 'Sell surplus Grain during high-demand Winter and Spring seasons for Silver.',
        sellBtn: (actual, gainFormatted) => `-${actual} Grain (+${gainFormatted} Silver)`,
      },
      tavern: {
        parleyTitle: 'Officer Parley',
        parleyDesc: (silverFormatted, talkCount) =>
          `Current Silver: ${silverFormatted} — Parleys held: ${talkCount}. Meet one of 4 Tavern officers to gather 1–3 Hero Souls.`,
        parleyHint: (level) =>
          `Tavern Lv.${level}: improves 2–3 Soul odds; meeting an owned officer refunds Silver and grants Merit.`,
        talkBtn: (costFormatted) => `Parley (-${costFormatted} Silver)`,
        rosterTitle: 'Tavern Officer Roster',
        statsLine: (troopName, lead, might, intel) =>
          `${troopName} — LDR ${lead} / MGT ${might} / INT ${intel}`,
        skillPrefix: 'Skill:',
        soulsLabel: (have, required) => `Hero Souls: ${have}/${required}`,
        exchangeBtn: (required) => `Recruit (${required} Souls)`,
        recruitedBadge: '✓ Recruited',
        progressAria: (heroName, have, required) => `${heroName} Hero Souls: ${have}/${required}`,
      },
    },
    formation: {
      colLabels: ['Back', 'Mid', 'Front →'],
      selectTitle: 'Active Formation',
      selectSubtitle:
        'Upgrade formations at Strategy Hall to unlock slot 4 (Lv.3) and slot 5 (Lv.5).',
      totalPowerLabel: 'Total Power:',
      slotsShort: (count) => `${count} slots`,
      boardTitle: (formationName) => `3×3 Board (${formationName})`,
      slotCoord: (slotNum) => `Slot #${slotNum}`,
      lockedSlot: 'Locked',
      emptySlot: '+ Empty',
      removeFromSlotBtn: (slotNum) => `Withdraw from Slot #${slotNum}`,
      assignToSlotTitle: (slotNum) => `Assign Officer to Slot #${slotNum}`,
      officerSummary: (lvStr, power, skillName) => `${lvStr} · Pwr ${power} · Skill: ${skillName}`,
      assignedHereBtn: 'In This Slot',
      swapSlotBtn: (slotNum) => `Swap (Slot #${slotNum})`,
      deployHereBtn: 'Deploy',
    },
    campaign: {
      kicker: 'Story Campaign',
      title: 'Campaign Maps',
      subtitle:
        'Defeat enemy armies in sequence to earn Silver, Merit, Gear, and recruit Legendary Officers.',
      needPrevMap: (prevMapName) => `Clear ${prevMapName} first`,
      needMainHall: (lvStr) => `Requires Main Keep ${lvStr}`,
      deployedHeader: (formationName, count) =>
        `Active Squad: ${formationName} (${count} officers)`,
      totalPowerLabel: 'Total Power:',
      battleCostLabel: 'Battle Cost:',
      battleCostFree: 'Free (Keep < Lv.10)',
      battleCostOrders: (cost) => `${cost} Orders`,
      replenishBtn: 'Reinforce',
      editFormationBtn: 'Formation',
      stageTitle: (order, name) => `Stage ${order}: ${name}`,
      clearedBadge: '✓ Cleared',
      enemiesHeader: (count) => `Enemies (${count} squads):`,
      recPowerLabel: 'Rec. Power:',
      rewardPrefix: 'Rewards:',
      rewardSilverText: (silver) => `+${silver} Silver`,
      firstClearText: (bonus) => `(+${bonus} first clear)`,
      rewardMeritText: (merit) => `+${merit} Merit`,
      dropText: (itemName) => `Drop: ${itemName}`,
      unlockText: (generalName) => `Unlocks: ${generalName}`,
      lockedBtn: 'Locked',
      noOfficersBtn: 'No Officers',
      replayBtn: '⚔ Replay',
      attackBtn: '⚔ Attack',
    },
    battle: {
      bannerAria: 'Battle progress banner',
      reportAria: 'Battle report',
      controlsAria: 'Battle playback controls',
      alliesLabel: 'Allied Forces',
      enemyFallbackLabel: 'Enemy Forces',
      finishedLabel: 'Finished',
      startLabel: 'Engaging',
      roundLabel: (round) => `Round ${round}`,
      reportKicker: 'Campaign Battle Report',
      victoryHeading: 'VICTORY!',
      defeatHeading: 'DEFEAT',
      stageRoundsSummary: (stageName, rounds) => `${stageName} · ${rounds} rounds fought`,
      rewardsTitle: 'Spoils of War',
      rewardSilver: (amount) => `+${amount} Silver`,
      rewardMerit: (amount) => `+${amount} Merit`,
      rewardExp: (exp) => `+${exp} EXP / Officer`,
      droppedItem: (name) => `🎁 Loot: ${name}`,
      unlockedGeneral: (name) => `★ Unlocked: ${name}`,
      unlockedCap: (capStr) => `🏰 Main Keep Cap raised to ${capStr}!`,
      returnCitadelBtn: 'Return to Citadel',
      nextCampaignBtn: 'Campaign Map',
      waitingLog: 'Squads are taking battle positions...',
      cutsceneBtn: (modeLabel) => `Cut-scenes: ${modeLabel}`,
      speedBtn: (speed) => `Speed: ${speed}×`,
      skipBtn: 'Skip',
      moraleShort: 'MR',
      stunPopup: 'STUN!',
      critPrefix: 'CRIT ',
      stunnedTag: 'Stun',
      defDownTag: '-DEF',
      atkUpTag: '+ATK',
      muteBtn: 'Mute',
      muteTip: 'Mute audio',
      unmuteTip: 'Unmute audio',
      detailedLogTitle: 'Detailed Battle Log',
      showLogBtn: (count) => `Show Battle Log (${count} ${count === 1 ? 'event' : 'events'})`,
      hideLogBtn: (count) => `Hide Battle Log (${count} ${count === 1 ? 'event' : 'events'})`,
      emptyLogText: 'No battle events recorded.',
      eventSkillTag: 'Skill',
      eventCritTag: 'Crit',
      eventStunTag: 'Stun',
      eventRoundLabel: (round) => `Round ${round}`,
    },
    cutscene: {
      channelLabels: {
        strategy: 'STRATEGY',
        tactic: 'TACTIC',
        physical: 'PHYSICAL',
      },
      sideAlly: 'ALLIES',
      sideEnemy: 'ENEMY',
      sealMorale100: 'MORALE 100',
      skillAria: (skillName) => `Skill ${skillName}. Click to skip`,
      skipHintShort: 'Space / Click',
      skipHintFull: 'Space / Click to skip',
    },
    showcase: {
      headerAria: '3D Character model header',
      modelSelectAria: 'Select 3D character model',
      modelSelectLabel: 'Model',
      noModelsAvailable: 'No GLB files in public/models',
      controlsAria: 'Animation and LOD controls',
      clipsAria: 'Character animation clips',
      variantAria: 'Animation variant selector',
      playbackAria: 'Animation playback controls',
      frameAria: 'Frame-by-frame animation scrubber',
      lodAria: 'Level of Detail quality tier',
      cameraAria: '3D camera controls',
      kicker: '3D GLB CHARACTER SHOWCASE',
      meshStats: (visible, total, clips, visibleTriangles = 0) =>
        visibleTriangles > 0
          ? `${visibleTriangles.toLocaleString('en-US')} tris · ${clips} clips`
          : `${visible}/${total} meshes · ${clips} clips`,
      clipsLabel: 'Animations',
      clipRandom: 'Random',
      clipRandomTip: 'Cycle random animation sets every 3s (excludes Hit & Death)',
      variantLabel: 'Variant',
      variantRandom: 'Random',
      clipLabels: {
        Idle: 'Idle',
        Move: 'Move',
        Attack: 'Attack',
        Skill: 'Skill',
        Hit: 'Hit',
        Death: 'Death',
      },
      playbackLabel: 'Playback',
      playBtn: 'Play',
      pauseBtn: 'Pause',
      loopOn: 'Loop: On',
      loopOff: 'Loop: Off',
      speedLabel: (speed) => `Speed: ${speed}×`,
      frameLabel: 'Frame Step (24 fps)',
      prevFrameBtn: '◀ 1',
      nextFrameBtn: '1 ▶',
      frameScrubAria: 'Scrub animation frame by frame',
      frameStatus: (clipName, frame, totalFrames) =>
        clipName ? `${clipName} · ${frame}/${totalFrames}` : `${frame}/${totalFrames}`,
      lodLabel: 'LOD Tier',
      cameraLabel: 'Camera',
      autoRotateOn: 'Orbit: On',
      autoRotateOff: 'Orbit: Off',
      resetCameraBtn: 'Reset View',
      hideHudBtn: 'Hide HUD (H)',
      showHudBtn: 'Show HUD (H)',
      toggleHudAria: 'Toggle showcase HUD visibility',
      battleDemoBtn: '⚔ Battle Demo',
      backToCitadelBtn: 'Back to Citadel',
    },
    toasts: {
      upgradeSuccess: (buildingName, nextLvStr) => `🏯 ${buildingName} upgraded to ${nextLvStr}!`,
      collectTaxSuccess: '💰 Civic taxes collected!',
      collectTaxNoOrders: 'Out of Command Orders to collect tax!',
      seasonAdvanced: (seasonName) => `🍃 Shifted to ${seasonName}!`,
      enhanceSuccess: '⚒ Equipment enhanced!',
      tradeSuccess: '🪙 Transaction completed!',
      militaryUpdated: '⚔ Military roster updated!',
      tavernTalkSuccess: '🍶 Tavern Parley completed!',
      tavernTalkNotEnoughSilver: 'Not enough Silver for a Tavern Parley!',
      tavernRecruitSuccess: (heroName) => `★ Successfully recruited ${heroName}!`,
      languageSwitched: '🌐 Switched language to English.',
      saveReset: '🔄 Citadel progress has been reset!',
    },
  },
}

export function getCopy(language: Language): UiCopy {
  return UI_COPY[language] ?? UI_COPY.vi
}
