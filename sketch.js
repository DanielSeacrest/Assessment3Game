"use strict";

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 540;
const TERRAIN_BASE_Y = 410;
const GRAVITY = 0.18;
const WIND_FORCE = 0.006;
const MAX_HEALTH = 100;
const PLAYER_X = 150;
const PLAYER_TWO_X = 810;
const TANK_WIDTH = 64;
const TANK_HEIGHT = 36;
const AI_THINK_FRAMES = 70;
const SPLASH_DURATION_MS = 1600;
const TANK_MOVE_SPEED = 1.7;
const TANK_NUDGE_DISTANCE = 8;
const TURN_FUEL_MAX = 120;
function getTurnFuelMax() {
  const profile = getMapSizeProfile();
  return TURN_FUEL_MAX + (profile && profile.fuelBonus ? profile.fuelBonus : 0);
}
const FUEL_PER_PIXEL = 0.22;
const POWER_ADJUST_PER_FRAME = 0.65;
const MELT_CAPACITY_MAX = 160;
const MELT_DRAIN_PER_FRAME = 1.5;
const MELT_BEAM_MAX_FRAMES = 130;
const MELT_BEAM_RANGE = 360;
const MELT_BEAM_SPLASH_INTERVAL = 16;
const MELT_BEAM_DIRECT_INTERVAL = 14;
const MELT_BEAM_DIRECT_DAMAGE_RATIO = 0.32;
const MELT_BEAM_DIRECT_DAMAGE_MIN = 3;
const RAIL_SLUG_RANGE = 1100;
const RAIL_SLUG_TUNNEL_RADIUS = 7;
const LAVA_DAMAGE_INTERVAL = 30;
const LAVA_DAMAGE_AMOUNT = 1;
const LAVA_DAMAGE_MIN_TEMP = 90;
const POST_EXPLOSION_CAMERA_FRAMES = 95;
const PLAYER_MIN_X = 55;
const PLAYER_MAX_X = 455;
const OPPONENT_MIN_X = 505;
const OPPONENT_MAX_X = 905;
const LEADERBOARD_KEY = "shellshockSkiesLeaderboard";
const WORLD_WIDTH = 1920;
const WORLD_HEIGHT = 720;
const CELL_SIZE = 6;
const GRID_COLS = Math.ceil(WORLD_WIDTH / CELL_SIZE);
const GRID_ROWS = Math.ceil(WORLD_HEIGHT / CELL_SIZE);
const MAT_EMPTY = 0;
const MAT_DIRT = 1;
const MAT_STONE = 2;
const MAT_MAGMA = 3;
const MAT_GRASS = 4;
const PARTICLE_SIZE = 6;
const MAX_TERRAIN_PARTICLES = 3600;
const MAX_TERRAIN_CHUNKS = 90;
const MAX_EFFECTS = 160;
const TANK_DEATH_BLAST_RADIUS = 82;
const TANK_DEATH_BLAST_FORCE = 8.5;
const TERRAIN_GRAVITY_COLUMNS_PER_FRAME = 5;
const TANK_GRAVITY = 0.38;
const CAMERA_LERP = 0.08;
const CAMERA_ZOOM_LERP = 0.045;
const CAMERA_NORMAL_ZOOM = 1;
const CAMERA_INTRO_ZOOM = 0.72;
const CAMERA_RESULT_ZOOM = 0.58;
const CAMERA_INTRO_FRAMES = 210;
const TANK_DRAW_SCALE = 0.78;

const DEFAULT_WEAPONS = [
  { id: "basic_shell", name: "Basic Shell", damage: 25, radius: 45, speedMultiplier: 1, category: "Standard", description: "Reliable balanced shot.", unlockDefault: true },
  { id: "heavy_bomb", name: "Heavy Bomb", damage: 42, radius: 65, speedMultiplier: 0.75, category: "Explosive", description: "Slow heavy round with a large blast radius.", unlockDefault: true },
  { id: "needle_shot", name: "Needle Shot", damage: 55, radius: 22, speedMultiplier: 1.35, category: "Precision", description: "Fast precision shell with a tiny explosion.", unlockDefault: true }
];

const DEFAULT_MAPS = [
  { id: "sky_ridge", name: "Sky Ridge", size: "Medium", windMultiplier: 1, terrainStyle: "rolling hills", feature: "Grass boulders", description: "Balanced rolling hills dotted with grass-topped boulders for cover." },
  { id: "dust_valley", name: "Dust Valley", size: "Large", windMultiplier: 1.4, terrainStyle: "wide sand dunes", feature: "Soft, easy to dig", description: "Long sightlines across deep sand with strong, swirling wind." },
  { id: "frozen_peak", name: "Frozen Peak", size: "Small", windMultiplier: 0.75, terrainStyle: "icy ridges", feature: "Snow-capped peaks", description: "Snowy peaks and soft ridges with calmer wind and tight quarters." }
];

const DIFFICULTIES = {
  easy: { label: "Easy", aiError: 18, windMax: 7, projectionSteps: 120 },
  medium: { label: "Medium", aiError: 10, windMax: 10, projectionSteps: 72 },
  hard: { label: "Hard", aiError: 5, windMax: 14, projectionSteps: 24 }
};

const MAP_SIZE_PROFILES = {
  small: { label: "small", spawnLeft: 0.34, spawnRight: 0.66, ridgeScale: 0.72, caveMultiplier: 0.6, baseYOffset: -14, featureDensity: 0.7, fuelBonus: 0 },
  medium: { label: "medium", spawnLeft: 0.18, spawnRight: 0.82, ridgeScale: 1.0, caveMultiplier: 1.0, baseYOffset: 0, featureDensity: 1.0, fuelBonus: 20 },
  large: { label: "large", spawnLeft: 0.06, spawnRight: 0.94, ridgeScale: 1.32, caveMultiplier: 1.55, baseYOffset: 18, featureDensity: 1.4, fuelBonus: 50 }
};

const MAP_TERRAIN_PROFILES = {
  sky_ridge: {
    baseHeight: 295,
    ridgeFn: function (col, scale, n1, n2) {
      // Rolling hills: layered sines + medium noise
      return (sin(col * 0.65) * 26 + cos(col * 0.22) * 22 + (n1 - 0.5) * 36) * scale;
    },
    surfaceMaterial: MAT_GRASS,
    dirtDepth: 15,
    caveMin: 4,
    caveMax: 9,
    caveYBand: [0.7, 0.92],
    extraFeature: "boulders"
  },
  dust_valley: {
    baseHeight: 330,
    ridgeFn: function (col, scale, n1, n2) {
      // Wide rounded dunes: very low frequency long waves
      return (sin(col * 0.12) * 46 + cos(col * 0.05) * 30 + (n1 - 0.5) * 18) * scale;
    },
    surfaceMaterial: MAT_DIRT,
    dirtDepth: 24,
    caveMin: 6,
    caveMax: 11,
    caveYBand: [0.76, 0.94],
    extraFeature: "dunes"
  },
  frozen_peak: {
    baseHeight: 270,
    ridgeFn: function (col, scale, n1, n2) {
      // Extreme rolling hills: large smooth waves, no sharp peaks - tanks can navigate the slopes
      return (sin(col * 0.35) * 46 + cos(col * 0.12) * 32 + (n1 - 0.5) * 22) * scale;
    },
    surfaceMaterial: MAT_GRASS,
    dirtDepth: 6,
    caveMin: 3,
    caveMax: 6,
    caveYBand: [0.78, 0.94],
    extraFeature: "icecaps"
  }
};

const TANK_THEMES = {
  Crimson: "#d85c4f",
  Azure: "#4f9bd8",
  Olive: "#54a760",
  Gold: "#d6a84f",
  Shadow: "#394052"
};

const TANK_ASSET_CONFIG = {
  Crimson: { body: "tanks_tankDesert_body1.png", full: "tanks_tankDesert1.png", barrel: "tanks_barrelRed.png" },
  Azure: { body: "tanks_tankNavy_body1.png", full: "tanks_tankNavy1.png", barrel: "tanks_barrelGrey.png" },
  Olive: { body: "tanks_tankGreen_body1.png", full: "tanks_tankGreen1.png", barrel: "tanks_barrelGreen.png" },
  Gold: { body: "tanks_tankDesert_body1.png", full: "tanks_tankDesert1.png", barrel: "tanks_barrelGrey.png" },
  Shadow: { body: "tanks_tankGrey_body1.png", full: "tanks_tankGrey1.png", barrel: "tanks_barrelGrey.png" }
};

const MAIN_MENU_OPTIONS = ["Play", "Leaderboard", "Controls"];
const PAUSE_MENU_OPTIONS = ["Resume", "Controls", "Main Menu"];
const SETUP_FIELDS = ["Game Mode", "Rounds", "Difficulty", "Map", "Map Size", "Player 1 Name", "Player 2 / AI Name", "Continue"];
const CUSTOM_FIELDS = ["Theme", "Tank Callsign", "Weapon 1", "Weapon 2", "Weapon 3", "Start Match"];

const matchSettings = {
  mode: "solo",
  roundsToWin: 1,
  difficulty: "medium",
  mapId: "sky_ridge",
  mapSize: "medium"
};

let players = [];
let matchStats;
let scene = "splash";
let previousScene = "menu";
let splashStartedAt = 0;
let weapons = DEFAULT_WEAPONS;
let maps = DEFAULT_MAPS;
let leaderboard = [];
let menuSelection = 0;
let pauseSelection = 0;
let setupSelection = 0;
let customSelection = 0;
let customPlayerIndex = 0;
let weaponCursor = 0;
let editingNameField = null;
let resetLeaderboardArmed = false;
let gameMessage = "";
let winner = "";
let introVideo;
let introVideoReady = false;
let introVideoFailed = false;
let sounds = {};
let audioReady = false;
let clouds = [];
let stars = [];
let craters = [];
let explosions = [];
let tanks = [];
let playerTank;
let aiTank;
let currentProjectile = null;
let activePlayerIndex = 0;
let currentTurn = "player";
let turnResolving = false;
let turnNumber = 1;
let aiTimer = 0;
let wind = 0;
let selectedWeaponIndexes = [0, 0];
let playerAngles = [45, 135];
let playerPowers = [58, 58];
let roundWinnerIndex = 0;
let matchWinnerIndex = 0;
let finalScore = 0;
let turnBannerTimer = 0;
let focusMarkerX = PLAYER_X;
let fuelRemaining = [TURN_FUEL_MAX, TURN_FUEL_MAX];
let meltCapacity = [MELT_CAPACITY_MAX, MELT_CAPACITY_MAX];
let activeBeam = null;
let fireInputHeld = false;
let cameraMode = "tank";
let cameraHoldFrames = 0;
let cameraTargetX = PLAYER_X;
let cameraTargetY = 300;
let pendingRoundWinnerIndex = null;
let roundEndQueued = false;
let terrainGrid = [];
let terrainBuffer;
let terrainStaticCount = 0;
let terrainParticles = [];
let terrainChunks = [];
let terrainScanCol = 0;
let cameraX = 0;
let cameraY = 0;
let cameraZoom = CAMERA_NORMAL_ZOOM;
let cameraIntroTimer = 0;
let renderCameraX = 0;
let renderCameraY = 0;
let renderCameraZoom = CAMERA_NORMAL_ZOOM;
let mouseWorldX = 0;
let mouseWorldY = 0;
let visualEffects = [];
let tankImages = {};
let tankBodyImages = {};
let tankBarrelImages = {};
let projectileImages = {};
let explosionImages = [];
let uiImages = {};
let uiFont = null;

function preload() {
  loadJSON("weapons.json", data => {
    weapons = Array.isArray(data) ? data : DEFAULT_WEAPONS;
  }, () => {
    weapons = DEFAULT_WEAPONS;
  });

  loadJSON("maps.json", data => {
    maps = Array.isArray(data) ? data : DEFAULT_MAPS;
  }, () => {
    maps = DEFAULT_MAPS;
  });

  // Note: Kenney tank assets are loaded in setup() instead of preload().
  // When called from preload, p5 1.6.0's preload tracker fires the error
  // callback for these images (even though the files serve fine), leaving
  // every entry as null. Loading them post-setup works reliably and the
  // draw code falls back to shapes for the few frames before they resolve.
  uiFont = loadFont("assets/ui/font/kenney_future_narrow.ttf", function () {}, function () {
    uiFont = null;
  });
}

function loadKenneyTankAssets() {
  const basePath = "assets/kenney_tanks/";
  for (const theme of Object.keys(TANK_ASSET_CONFIG)) {
    const config = TANK_ASSET_CONFIG[theme];
    tankImages[theme] = loadImage(basePath + config.full, function () {}, function () {
      tankImages[theme] = null;
    });
    tankBodyImages[theme] = loadImage(basePath + config.body, function () {}, function () {
      tankBodyImages[theme] = null;
    });
    tankBarrelImages[theme] = loadImage(basePath + config.barrel, function () {}, function () {
      tankBarrelImages[theme] = null;
    });
  }
  projectileImages.shell = loadImage(basePath + "tank_bulletFly.png", function () {}, function () {
    projectileImages.shell = null;
  });
  projectileImages.small = loadImage(basePath + "tank_bullet1.png", function () {}, function () {
    projectileImages.small = null;
  });
  for (let i = 1; i <= 4; i++) {
    explosionImages.push(loadImage(basePath + "tank_explosion" + i + ".png", function () {}, function () {}));
  }
}

function loadShellshockUiAssets() {
  const paths = {
    panelBorder: "assets/ui/fantasy/panel_border.png",
    fantasyDivider: "assets/ui/fantasy/divider.png",
    fantasyDividerFade: "assets/ui/fantasy/divider_fade.png",
    loadoutPanelBorder: "assets/ui/fantasy_download/panel-border-double.png",
    loadoutDivider: "assets/ui/fantasy_download/divider-double.png",
    loadoutDividerFade: "assets/ui/fantasy_download/divider-fade-double.png",
    buttonGold: "assets/ui/pack/button_gold.png",
    buttonBlue: "assets/ui/pack/button_blue.png",
    loadoutButtonBlue: "assets/ui/kenney_pack/button_blue_depth.png",
    loadoutButtonGold: "assets/ui/kenney_pack/button_yellow_depth.png",
    loadoutButtonGrey: "assets/ui/kenney_pack/button_grey_border.png",
    loadoutArrow: "assets/ui/kenney_pack/arrow_yellow_e.png",
    loadoutStar: "assets/ui/kenney_pack/star_outline_depth.png",
    loadoutSquare: "assets/ui/kenney_pack/icon_square_yellow.png",
    loadoutPlay: "assets/ui/kenney_pack/icon_play_light.png",
    arrowGold: "assets/ui/pack/arrow_gold.png",
    starGold: "assets/ui/pack/star_gold.png",
    dividerEdges: "assets/ui/pack/divider_edges.png",
    iconPlay: "assets/ui/pack/icon_play.png",
    iconLeaderboard: "assets/ui/pack/icon_leaderboard.png",
    iconControls: "assets/ui/pack/icon_controls.png",
    iconSettings: "assets/ui/pack/icon_settings.png",
    iconReset: "assets/ui/pack/icon_reset.png",
    iconContinue: "assets/ui/pack/icon_continue.png",
    iconPlayer: "assets/ui/pack/icon_player.png",
    iconCpu: "assets/ui/pack/icon_cpu.png",
    iconDifficulty: "assets/ui/pack/icon_difficulty.png",
    iconGrid: "assets/ui/pack/icon_grid.png",
    iconRepeat: "assets/ui/pack/icon_repeat.png"
  };
  for (const key of Object.keys(paths)) {
    uiImages[key] = loadImage(paths[key], function () {}, function () {
      uiImages[key] = null;
    });
  }
}

function setup() {
  createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
  textFont("Georgia");
  angleMode(DEGREES);
  world.gravity.y = 0;
  allSprites.autoDraw = false;
  splashStartedAt = millis();
  createSkyObjects();
  loadLeaderboard();
  setupPlayers();
  setupIntroVideo();
  setupOptionalSounds();
  initializeTerrainEngine();
  loadKenneyTankAssets();
  loadShellshockUiAssets();
}

function draw() {
  background(18, 24, 38);
  updateSky();

  if (scene === "splash") drawSplash();
  else if (scene === "menu") drawMainMenu();
  else if (scene === "setup") drawPlaySetup();
  else if (scene === "customise") drawCustomisation();
  else if (scene === "leaderboard") drawLeaderboard();
  else if (scene === "controls") drawControls();
  else if (scene === "settings") drawSettingsCredits();
  else if (scene === "game") drawGame();
  else if (scene === "pause") drawPauseMenu();
  else if (scene === "roundResult") drawRoundResult();
  else if (scene === "matchResults") drawMatchResults();
}

function keyPressed() {
  startAudioIfNeeded();
  resetLeaderboardArmed = scene === "leaderboard" && keyCode === DELETE ? resetLeaderboardArmed : false;

  if (scene === "menu") handleMainMenuInput();
  else if (scene === "setup") handlePlaySetupInput();
  else if (scene === "customise") handleCustomisationInput();
  else if (scene === "leaderboard") handleLeaderboardInput();
  else if (scene === "controls" || scene === "settings") handleBackOnlyInput();
  else if (scene === "game") handleGameInput();
  else if (scene === "pause") handlePauseMenuInput();
  else if (scene === "roundResult") handleRoundResultInput();
  else if (scene === "matchResults") handleMatchResultsInput();
}

function keyReleased() {
  if (key === " " && activeBeam) finishMeltBeam();
}

function mouseMoved() {
  updateMouseWorldPosition();
  if (scene === "menu") updateMainMenuHover();
  if (scene === "pause") updatePauseMenuHover();
  if (scene === "setup") updateSetupHover();
  if (scene === "customise") updateCustomisationHover();
  if (scene === "game") updateMouseAim();
}

function mouseDragged() {
  updateMouseWorldPosition();
  if (scene === "game") updateMouseAim();
}

function mousePressed() {
  startAudioIfNeeded();
  updateMouseWorldPosition();
  if (scene === "menu") clickMainMenu();
  else if (scene === "setup") clickPlaySetup();
  else if (scene === "customise") clickCustomisation();
  else if (scene === "leaderboard" || scene === "controls" || scene === "settings") {
    if (mouseY > height - 55) scene = "menu";
  } else if (scene === "game") {
    updateMouseAim();
    if (!isIntroCinematicActive() && mouseY < height - 105) tryFireActiveWeapon();
  } else if (scene === "pause") {
    clickPauseMenu();
  } else if (scene === "roundResult") {
    handleRoundResultInputFromMouse();
  } else if (scene === "matchResults") {
    handleMatchResultsClick();
  }
}

function mouseReleased() {
  if (activeBeam) finishMeltBeam();
}

function handleBackOnlyInput() {
  if (keyCode === ESCAPE || key === "b" || key === "B") {
    scene = previousScene === "pause" ? "pause" : "menu";
    previousScene = "menu";
  }
}

function handleMainMenuInput() {
  if (keyCode === UP_ARROW) menuSelection = wrapIndex(menuSelection - 1, MAIN_MENU_OPTIONS.length);
  if (keyCode === DOWN_ARROW) menuSelection = wrapIndex(menuSelection + 1, MAIN_MENU_OPTIONS.length);
  if (keyCode === ENTER) selectMainMenuOption();
}

function getMainMenuRowY(index) {
  return 226 + index * 64;
}

function clickMainMenu() {
  for (let i = 0; i < MAIN_MENU_OPTIONS.length; i++) {
    if (isMouseInRect(280, getMainMenuRowY(i), 400, 44)) {
      menuSelection = i;
      selectMainMenuOption();
      return;
    }
  }
}

function updateMainMenuHover() {
  for (let i = 0; i < MAIN_MENU_OPTIONS.length; i++) {
    if (isMouseInRect(280, getMainMenuRowY(i), 400, 44)) menuSelection = i;
  }
}

function selectMainMenuOption() {
  const option = MAIN_MENU_OPTIONS[menuSelection];
  if (option === "Play") {
    setupSelection = 0;
    scene = "setup";
  } else if (option === "Leaderboard") {
    scene = "leaderboard";
  } else if (option === "Controls") {
    previousScene = "menu";
    scene = "controls";
  }
}

function handlePauseMenuInput() {
  if (keyCode === ESCAPE) {
    resumeGameFromPause();
    return;
  }
  if (keyCode === UP_ARROW) pauseSelection = wrapIndex(pauseSelection - 1, PAUSE_MENU_OPTIONS.length);
  if (keyCode === DOWN_ARROW) pauseSelection = wrapIndex(pauseSelection + 1, PAUSE_MENU_OPTIONS.length);
  if (keyCode === ENTER) selectPauseMenuOption();
}

function clickPauseMenu() {
  for (let i = 0; i < PAUSE_MENU_OPTIONS.length; i++) {
    if (isMouseInRect(280, getPauseMenuRowY(i), 400, 44)) {
      pauseSelection = i;
      selectPauseMenuOption();
      return;
    }
  }
}

function updatePauseMenuHover() {
  for (let i = 0; i < PAUSE_MENU_OPTIONS.length; i++) {
    if (isMouseInRect(280, getPauseMenuRowY(i), 400, 44)) pauseSelection = i;
  }
}

function getPauseMenuRowY(index) {
  return 226 + index * 64;
}

function selectPauseMenuOption() {
  const option = PAUSE_MENU_OPTIONS[pauseSelection];
  if (option === "Resume") resumeGameFromPause();
  else if (option === "Controls") {
    previousScene = "pause";
    scene = "controls";
  }
  else {
    clearBattleSprites();
    scene = "menu";
    playIntroVideo();
  }
}

function resumeGameFromPause() {
  scene = "game";
}

function handlePlaySetupInput() {
  if (editingNameField !== null) {
    handleNameTyping(editingNameField);
    return;
  }

  if (keyCode === ESCAPE || key === "b" || key === "B") {
    scene = "menu";
    return;
  }
  if (keyCode === UP_ARROW) setupSelection = wrapIndex(setupSelection - 1, SETUP_FIELDS.length);
  if (keyCode === DOWN_ARROW) setupSelection = wrapIndex(setupSelection + 1, SETUP_FIELDS.length);
  if (keyCode === LEFT_ARROW) changeSetupValue(-1);
  if (keyCode === RIGHT_ARROW) changeSetupValue(1);
  if (keyCode === ENTER) {
    if (setupSelection === 5 || setupSelection === 6) {
      beginEditingName(setupSelection);
    }
    else if (setupSelection === SETUP_FIELDS.length - 1) {
      applySetupDefaults();
      customPlayerIndex = 0;
      customSelection = 0;
      scene = "customise";
    } else {
      changeSetupValue(1);
    }
  }
}

function clickPlaySetup() {
  const rowX = 122;
  const rowStartY = 166;
  for (let i = 0; i < SETUP_FIELDS.length; i++) {
    if (isMouseInRect(rowX, rowStartY + i * 36, 440, 30)) {
      setupSelection = i;
      if (i === SETUP_FIELDS.length - 1) {
        applySetupDefaults();
        customPlayerIndex = 0;
        customSelection = 0;
        scene = "customise";
      } else if (i === 5 || i === 6) {
        beginEditingName(i);
      } else {
        changeSetupValue(1);
      }
      return;
    }
  }
}

function beginEditingName(fieldIndex) {
  editingNameField = fieldIndex;
  const playerIndex = fieldIndex === 5 ? 0 : 1;
  // Wipe default placeholder name so the user can just start typing.
  const current = players[playerIndex].username;
  if (current === "Player 1" || current === "Player 2" || current === "CPU-Ranger") {
    players[playerIndex].username = "";
  }
}

function updateSetupHover() {
  const rowX = 122;
  const rowStartY = 166;
  for (let i = 0; i < SETUP_FIELDS.length; i++) {
    if (isMouseInRect(rowX, rowStartY + i * 36, 440, 30)) setupSelection = i;
  }
}

function handleNameTyping(fieldIndex) {
  const playerIndex = fieldIndex === 5 ? 0 : 1;
  if (keyCode === ENTER || keyCode === ESCAPE) {
    editingNameField = null;
    applySetupDefaults();
    return;
  }
  if (keyCode === BACKSPACE) {
    players[playerIndex].username = players[playerIndex].username.slice(0, -1);
    return;
  }
  if (key.length === 1 && players[playerIndex].username.length < 16) {
    players[playerIndex].username += key;
  }
}

function handleCustomisationInput() {
  if (keyCode === ESCAPE || key === "b" || key === "B") {
    scene = "setup";
    return;
  }
  if (keyCode === UP_ARROW) customSelection = wrapIndex(customSelection - 1, CUSTOM_FIELDS.length);
  if (keyCode === DOWN_ARROW) customSelection = wrapIndex(customSelection + 1, CUSTOM_FIELDS.length);
  if (keyCode === LEFT_ARROW) changeCustomValue(-1);
  if (keyCode === RIGHT_ARROW) changeCustomValue(1);
  if (keyCode === TAB && matchSettings.mode === "duel") customPlayerIndex = customPlayerIndex === 0 ? 1 : 0;
  if (keyCode === ENTER) {
    if (customSelection === CUSTOM_FIELDS.length - 1) startMatch();
    else changeCustomValue(1);
  }
}

function clickCustomisation() {
  const panel = getCustomPanelFrame(mouseX < width / 2 ? 0 : 1);
  if (panel.index === 1 && matchSettings.mode !== "duel") return;
  customPlayerIndex = panel.index;
  for (let i = 0; i < CUSTOM_FIELDS.length; i++) {
    const row = getCustomRowRect(panel, i);
    if (isMouseInRect(row.x, row.y, row.w, row.h)) {
      customSelection = i;
      if (i === CUSTOM_FIELDS.length - 1) startMatch();
      else changeCustomValue(1);
      return;
    }
  }
}

function updateCustomisationHover() {
  const panel = getCustomPanelFrame(mouseX < width / 2 ? 0 : 1);
  if (panel.index === 1 && matchSettings.mode !== "duel") return;
  for (let i = 0; i < CUSTOM_FIELDS.length; i++) {
    const row = getCustomRowRect(panel, i);
    if (isMouseInRect(row.x, row.y, row.w, row.h)) {
      customPlayerIndex = panel.index;
      customSelection = i;
    }
  }
}

function handleLeaderboardInput() {
  if (keyCode === ESCAPE || key === "b" || key === "B") {
    scene = "menu";
    resetLeaderboardArmed = false;
    return;
  }
  if (keyCode === DELETE) {
    if (resetLeaderboardArmed) {
      resetLeaderboard();
      resetLeaderboardArmed = false;
    } else {
      resetLeaderboardArmed = true;
    }
  }
}

function handleGameInput() {
  if (keyCode === ESCAPE) {
    pauseSelection = 0;
    scene = "pause";
    return;
  }
  const activePlayer = getActivePlayer();
  if (isIntroCinematicActive() || activePlayer.isAI || currentProjectile || (turnResolving && !activeBeam)) return;

  const weapon = getSelectedActiveWeapon();
  if (keyCode === LEFT_ARROW) rotateActiveAim(2, weapon);
  if (keyCode === RIGHT_ARROW) rotateActiveAim(-2, weapon);
  if (!activeBeam) {
    if (keyCode === UP_ARROW || key === "w" || key === "W") playerPowers[activePlayerIndex] = constrain(playerPowers[activePlayerIndex] + 2, 20, 100);
    if (keyCode === DOWN_ARROW || key === "s" || key === "S") playerPowers[activePlayerIndex] = constrain(playerPowers[activePlayerIndex] - 2, 20, 100);
    if (key === "a" || key === "A") moveActiveTankWithFuel(-TANK_NUDGE_DISTANCE);
    if (key === "d" || key === "D") moveActiveTankWithFuel(TANK_NUDGE_DISTANCE);
    if (key === "1") selectedWeaponIndexes[activePlayerIndex] = 0;
    if (key === "2") selectedWeaponIndexes[activePlayerIndex] = 1;
    if (key === "3") selectedWeaponIndexes[activePlayerIndex] = 2;
    if (key === " ") tryFireActiveWeapon();
  }
}

function handleRoundResultInput() {
  if (keyCode === ENTER) {
    advanceAfterRoundResult();
  }
}

function handleRoundResultInputFromMouse() {
  advanceAfterRoundResult();
}

function advanceAfterRoundResult() {
  if (matchStats.playerRoundWins[roundWinnerIndex] >= matchSettings.roundsToWin) endMatch(roundWinnerIndex);
  else {
    matchStats.roundNumber++;
    startRound();
  }
}

function handleMatchResultsInput() {
  if (key === "r" || key === "R") startMatch();
  if (key === "m" || key === "M" || keyCode === ESCAPE || key === "b" || key === "B") {
    clearBattleSprites();
    scene = "menu";
    playIntroVideo();
  }
}

function handleMatchResultsClick() {
  const rematchButton = getResultButtonRect(width / 2 - 112, 448, 150, 34);
  const menuButton = getResultButtonRect(width / 2 + 112, 448, 126, 34);
  if (isMouseInRect(rematchButton.x, rematchButton.y, rematchButton.w, rematchButton.h)) startMatch();
  else if (isMouseInRect(menuButton.x, menuButton.y, menuButton.w, menuButton.h)) {
    clearBattleSprites();
    scene = "menu";
    playIntroVideo();
  }
}

function drawSplash() {
  drawSkyBackground();
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(60);
  text("Shellshock Skies", width / 2, height / 2 - 30);
  textSize(22);
  fill(222, 232, 247);
  text("Loading battlefield...", width / 2, height / 2 + 38);

  if (millis() - splashStartedAt > SPLASH_DURATION_MS) {
    scene = "menu";
    playIntroVideo();
  }
}

function drawMainMenu() {
  drawMenuBackdrop();
  drawMenuVideoLayer();
  drawOrnateTitle("Shellshock Skies", "Command the wind. Break the ridge.", 80);
  drawOrnatePanel(248, 190, 464, 270, 210);
  drawStarDivider(width / 2, 184, 160);
  for (let i = 0; i < MAIN_MENU_OPTIONS.length; i++) {
    drawMainMenuRow(MAIN_MENU_OPTIONS[i], 280, getMainMenuRowY(i), 400, i === menuSelection, i);
  }
  drawMenuFooter("UP/DOWN navigate", "ENTER", "select");
}

function drawPauseMenu() {
  drawPausedBattlefield();
  fill(4, 8, 16, 118);
  rect(0, 0, width, height);
  drawOrnateTitle("Paused", "Battlefield menu", 92);
  drawOrnatePanel(248, 190, 464, 270, 210);
  drawStarDivider(width / 2, 184, 160);
  for (let i = 0; i < PAUSE_MENU_OPTIONS.length; i++) {
    drawMainMenuRow(PAUSE_MENU_OPTIONS[i], 280, getPauseMenuRowY(i), 400, i === pauseSelection, i);
  }
  drawMenuFooter("UP/DOWN navigate", "ENTER", "select");
}

function drawPausedBattlefield() {
  drawSkyBackground();
  if (!terrainBuffer || tanks.length < 2) return;
  setRenderCamera(cameraX, cameraY, cameraZoom);
  push();
  scale(cameraZoom);
  translate(-cameraX, -cameraY);
  drawTerrain();
  allSprites.draw();
  for (const tank of tanks) drawTankDetails(tank);
  drawProjectileSprite();
  drawExplosionEffects();
  drawTerrainChunks();
  drawTerrainParticles();
  drawVisualEffects();
  pop();
}

function drawPlaySetup() {
  drawMenuBackdrop();
  drawSetupTitle();
  const panelGap = 28;
  const listPanel = { x: 87, y: 146, w: 520, h: 326 };
  const mapPanel = { x: listPanel.x + listPanel.w + panelGap, y: 146, w: 238, h: 326 };
  drawOrnatePanel(listPanel.x, listPanel.y, listPanel.w, listPanel.h, 210);
  drawOrnatePanel(mapPanel.x, mapPanel.y, mapPanel.w, mapPanel.h, 200);
  drawStarDivider(listPanel.x + listPanel.w / 2, listPanel.y, 470);
  drawStarDivider(mapPanel.x + mapPanel.w / 2, mapPanel.y, 196);

  const rowStartY = 166;
  for (let i = 0; i < SETUP_FIELDS.length; i++) {
    const label = SETUP_FIELDS[i];
    const value = getSetupValueText(i);
    drawSetupRow(label, value, listPanel.x + 35, rowStartY + i * 36, 440, i === setupSelection, i);
  }

  const mapData = getSelectedMap();
  drawSetupMapPanel(mapData, mapPanel);

  const editing = editingNameField !== null ? "Typing name - ENTER confirms" : "LEFT/RIGHT changes values   ENTER edits/continues";
  drawSetupFooter(editingNameField !== null, editing);
}

function drawCustomisation() {
  drawMenuBackdrop();
  fill(5, 10, 20, 58);
  rect(0, 0, width, height);
  drawLoadoutTitle();
  drawPlayerCustomisationPanel(0, getCustomPanelFrame(0), customPlayerIndex === 0);
  drawPlayerCustomisationPanel(1, getCustomPanelFrame(1), customPlayerIndex === 1 && matchSettings.mode === "duel");
  drawLoadoutFooter();
}

function drawLeaderboard() {
  drawMenuBackdrop();
  drawLeaderboardTitle();
  drawOrnatePanel(130, 170, 700, 306, 205);
  const sorted = getSortedLeaderboard();

  fill(255, 218, 132);
  textAlign(LEFT, TOP);
  textFont("Georgia");
  textSize(18);
  text("Username", 172, 202);
  text("Wins", 336, 202);
  text("Played", 438, 202);
  text("Win %", 548, 202);
  text("K/D", 654, 202);
  text("Accuracy", 736, 202);
  drawStarDivider(width / 2, 245, 640);

  fill(230, 238, 250);
  textSize(18);
  for (let i = 0; i < min(6, sorted.length); i++) {
    const row = sorted[i];
    const y = 276 + i * 29;
    drawLeaderboardRow(row, y, i);
  }

  if (sorted.length === 0) {
    textAlign(CENTER, CENTER);
    textFont("Georgia");
    fill(244, 236, 220);
    drawEmptyLeaderboardState();
  }
  textFont("Georgia");
  drawLeaderboardFooter();
}

function drawControls() {
  drawMenuBackdrop();
  drawControlsTitle();
  const panel = { x: 108, y: 158, w: 744, h: 312 };
  const labelX = panel.x + 224;
  drawOrnatePanel(panel.x, panel.y, panel.w, panel.h, 205);
  drawControlsSection(panel.x + 70, 218, "Main menu", uiImages.iconControls);
  drawControlTextLine(labelX, 262, [
    { text: "UP/DOWN:", gold: true },
    { text: " navigate" },
    { text: "   |   " },
    { text: "ENTER:", gold: true },
    { text: " select" },
    { text: "   |   " },
    { text: "ESC/B:", gold: true },
    { text: " back" }
  ]);
  drawControlsDivider(panel.x + 64, 300, panel.w - 128);
  drawControlsSection(panel.x + 70, 340, "Gameplay", uiImages.iconLeaderboard);
  drawControlTextLine(labelX, 380, [
    { text: "A/D", gold: true },
    { text: " or hold " },
    { text: "LEFT/RIGHT:", gold: true },
    { text: " move tank" }
  ]);
  drawControlTextLine(labelX, 406, [
    { text: "Tap " },
    { text: "LEFT/RIGHT", gold: true },
    { text: " or move mouse: rotate tank arm" }
  ]);
  drawControlTextLine(labelX, 432, [
    { text: "UP/DOWN", gold: true },
    { text: " or " },
    { text: "W/S:", gold: true },
    { text: " power" }
  ]);
  drawControlTextLine(labelX, 458, [
    { text: "1/2/3:", gold: true },
    { text: " select weapon     " },
    { text: "SPACE:", gold: true },
    { text: " fire" }
  ]);
  drawControlsFooter();
}

function drawSettingsCredits() {
  drawSkyBackground();
  drawTitle("Settings / Credits", "Placeholder options for submission polish");
  drawPanel(160, 155, 640, 255);
  fill(235, 243, 255);
  textAlign(CENTER, CENTER);
  textSize(21);
  text("Shellshock Skies", width / 2, 205);
  textSize(17);
  text("Creative coding artillery game built with p5.js, p5.play and p5.sound.", width / 2, 255);
  text("Optional assets: assets/intro.mp4 and sound effects gracefully fall back if missing.", width / 2, 295);
  text("Weather, weapons, maps, local profiles and round-based matches are data-driven.", width / 2, 335);
  drawFooter("ESC/B back");
}

function drawGame() {
  drawSkyBackground();
  updatePlayerMovement();
  updateTanks();
  if (scene !== "game") return;
  updateActiveBeam();
  if (scene !== "game") return;
  updateProjectile();
  if (scene !== "game") return;
  updateTerrainPhysics();
  updateExplosions();
  updateVisualEffects();
  updateAI();
  if (scene !== "game") return;
  updateCamera();
  if (scene !== "game" || tanks.length < 2) return;

  setRenderCamera(cameraX, cameraY, cameraZoom);
  push();
  scale(cameraZoom);
  translate(-cameraX, -cameraY);
  drawTerrain();
  drawAimLine();
  allSprites.draw();
  for (const tank of tanks) drawTankDetails(tank);
  drawProjectileSprite();
  drawExplosionEffects();
  drawTerrainChunks();
  drawTerrainParticles();
  drawVisualEffects();
  pop();

  drawUI();
  drawTurnBanner();
}

function drawRoundResult() {
  drawSkyBackground();
  drawWideBattlefieldBackground();
  fill(4, 8, 16, 82);
  rect(0, 0, width, height);
  drawResultHeader("Round Complete", "Press ENTER to continue", 50);
  drawResultCard();
}

function drawResultCard() {
  const x = 250;
  const y = 178;
  const w = 460;
  const h = 214;
  drawGameHudPanel(x, y, w, h, true);

  textAlign(CENTER, CENTER);
  textFont("Georgia");
  fill(249, 235, 202);
  textSize(20);
  text("Round " + matchStats.roundNumber + " winner", x + w / 2, y + 48);
  fill(255, 218, 132);
  drawCenteredFittedText(players[roundWinnerIndex].username, x + w / 2, y + 86, w - 70, 32, 22);
  drawResultScorePlaque(x + 54, y + 114, w - 108, 44);
  drawResultKeyButton("ENTER", "continue", x + w / 2, y + 180, 238);
}

function drawResultScorePlaque(x, y, w, h) {
  fill(6, 13, 25, 185);
  stroke(202, 151, 86, 135);
  strokeWeight(1.3);
  rect(x, y, w, h, 7);
  fill(226, 185, 112);
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  drawCenteredFittedText(players[0].username + "  " + matchStats.playerRoundWins[0] + " - " + matchStats.playerRoundWins[1] + "  " + players[1].username, x + w / 2, y + h / 2, w - 34, 21, 15);
}

function drawCenteredFittedText(value, x, y, maxWidth, maxSize, minSize) {
  textSize(maxSize);
  while (textWidth(value) > maxWidth && maxSize > minSize) {
    maxSize--;
    textSize(maxSize);
  }
  text(value, x, y);
}

function drawResultCornerStars(x, y, w, h) {
  const star = uiImages.loadoutStar || uiImages.starGold;
  if (!star || star.width <= 0) return;
  tint(226, 185, 112, 210);
  imageMode(CENTER);
  image(star, x + 22, y + 22, 12, 12);
  image(star, x + w - 22, y + 22, 12, 12);
  image(star, x + 22, y + h - 22, 12, 12);
  image(star, x + w - 22, y + h - 22, 12, 12);
  imageMode(CORNER);
  noTint();
}

function drawMatchResults() {
  drawSkyBackground();
  drawWideBattlefieldBackground();
  fill(4, 8, 16, 82);
  rect(0, 0, width, height);
  drawResultHeader("Match Results", "Leaderboard updated", 50);
  drawMatchResultsCard();
}

function drawResultHeader(title, subtitle, titleY) {
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  const star = uiImages.loadoutStar || uiImages.starGold;
  if (star && star.width > 0) {
    tint(226, 185, 112, 230);
    imageMode(CENTER);
    image(star, width / 2, titleY - 24, 24, 24);
    imageMode(CORNER);
    noTint();
  }
  fill(249, 235, 202);
  drawCenteredFittedText(title, width / 2, titleY + 16, 620, 48, 34);
  fill(246, 230, 196);
  textSize(17);
  text(subtitle, width / 2, titleY + 64);
}

function drawMatchResultsCard() {
  const x = 126;
  const y = 142;
  const w = 708;
  const h = 328;
  drawGameHudPanel(x, y, w, h, false);
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  fill(249, 235, 202);
  drawCenteredFittedText(players[matchWinnerIndex].username + " wins", x + w / 2, y + 52, w - 70, 34, 24);
  fill(255, 218, 132);
  drawCenteredFittedText(players[0].username + "  " + matchStats.playerRoundWins[0] + " - " + matchStats.playerRoundWins[1] + "  " + players[1].username, x + w / 2, y + 94, w - 120, 24, 17);

  drawResultInfoPanel(x + 56, y + 126, 278, 84, "Battlefield", [
    getModeLabel(),
    getSelectedMap().name + " / " + matchSettings.mapSize,
    DIFFICULTIES[matchSettings.difficulty].label
  ]);
  drawResultInfoPanel(x + 374, y + 126, 278, 84, "Performance", [
    "Shots " + matchStats.shotsFired.join(" / "),
    "Hits " + matchStats.shotsHit.join(" / "),
    "Damage " + matchStats.damageDealt.join(" / ")
  ]);

  fill(226, 185, 112);
  textSize(18);
  text("Weapons", x + w / 2, y + 238);
  fill(230, 238, 250);
  textSize(12);
  const archive = weapons.slice(0, 4).map(wpn => wpn.name + " (" + wpn.damage + ")").join("   ");
  text(archive, x + w / 2, y + 266);

  drawResultKeyButton("R", "rematch", width / 2 - 112, 448, 150);
  drawResultKeyButton("M", "menu", width / 2 + 112, 448, 126);
}

function drawResultInfoPanel(x, y, w, h, title, rows) {
  fill(6, 13, 25, 165);
  stroke(202, 151, 86, 105);
  strokeWeight(1.2);
  rect(x, y, w, h, 7);
  fill(226, 185, 112);
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  textSize(15);
  text(title, x + w / 2, y + 18);
  fill(230, 238, 250);
  textSize(12);
  for (let i = 0; i < rows.length; i++) text(rows[i], x + w / 2, y + 40 + i * 16);
}

function drawResultKeyButton(keyLabel, label, centerX, centerY, widthValue) {
  const button = getResultButtonRect(centerX, centerY, widthValue, 34);
  const keyW = keyLabel.length > 1 ? 70 : 34;
  const keyX = button.x + 18 + keyW / 2;
  fill(6, 13, 25, 190);
  stroke(202, 151, 86, 150);
  strokeWeight(1.4);
  rect(button.x, button.y, button.w, button.h, 7);
  drawKeyCap(keyLabel, keyX, centerY, keyW, 22);
  fill(246, 230, 196);
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(15);
  text(label, keyX + keyW / 2 + 14, centerY);
}

function getResultButtonRect(centerX, centerY, w, h) {
  return { x: centerX - w / 2, y: centerY - h / 2, w: w, h: h };
}

function drawMenuBackdrop() {
  for (let y = 0; y < height; y += 2) {
    const t = y / height;
    stroke(lerpColor(color(5, 14, 30), color(126, 73, 55), pow(t, 1.45)));
    line(0, y, width, y);
  }
  noStroke();
  drawMenuStars();
  drawMenuMoon();
  drawDistantCloudMasses();
  drawDistantMountains();
  drawTankSilhouette(78, 458, 0.74);
  drawSubtleMapLines();
}

function drawMenuStars() {
  fill(255, 255, 255, 155);
  for (const star of stars) {
    const twinkle = 0.65 + 0.35 * sin(frameCount * 0.025 + star.x);
    circle(star.x, star.y * 0.95, star.size * twinkle);
  }
}

function drawMenuMoon() {
  const x = 820;
  const y = 104;
  const r = 58;
  noStroke();
  fill(255, 222, 150, 36);
  circle(x, y, r * 2.45);
  fill(232, 207, 146, 240);
  circle(x, y, r);
  fill(194, 174, 126, 44);
  circle(x - 12, y - 7, 12);
  circle(x + 10, y + 9, 15);
  circle(x + 1, y - 19, 8);
}

function drawDistantCloudMasses() {
  noStroke();
  for (const cloud of clouds) {
    const x = cloud.x;
    const y = cloud.y + 50;
    fill(24, 31, 45, cloud.alpha + 25);
    ellipse(x, y, cloud.w * 1.35, cloud.h * 1.25);
    ellipse(x + cloud.w * 0.35, y + 5, cloud.w, cloud.h);
    fill(212, 167, 126, cloud.alpha * 0.34);
    ellipse(x - cloud.w * 0.2, y + cloud.h * 0.12, cloud.w * 0.9, cloud.h * 0.55);
  }
}

function drawDistantMountains() {
  noStroke();
  fill(15, 20, 30, 190);
  beginShape();
  vertex(0, height);
  for (let x = 0; x <= width; x += 56) {
    vertex(x, 465 + sin(x * 0.02) * 16 + cos(x * 0.011) * 5);
  }
  vertex(width, height);
  endShape(CLOSE);
  fill(6, 11, 20, 230);
  beginShape();
  vertex(0, height);
  vertex(0, 482);
  for (let x = 0; x <= width; x += 48) {
    vertex(x, 505 + sin(x * 0.032 + 2) * 22);
  }
  vertex(width, height);
  endShape(CLOSE);
}

function drawTankSilhouette(x, y, scaleValue) {
  push();
  translate(x, y);
  scale(scaleValue);
  noStroke();
  fill(3, 8, 15, 210);
  rect(0, -18, 110, 25, 8);
  rect(18, -42, 55, 25, 7);
  rect(-10, 0, 130, 18, 9);
  stroke(3, 8, 15, 220);
  strokeWeight(7);
  line(64, -34, 138, -54);
  noStroke();
  fill(14, 20, 29, 230);
  circle(20, 9, 18);
  circle(55, 9, 18);
  circle(90, 9, 18);
  pop();
}

function drawSubtleMapLines() {
  noFill();
  stroke(255, 204, 126, 18);
  strokeWeight(1);
  for (let i = 0; i < 5; i++) {
    beginShape();
    for (let x = 86; x < 420; x += 26) {
      vertex(x, 120 + i * 26 + sin(x * 0.025 + i) * 12);
    }
    endShape();
  }
}

function drawOrnateTitle(title, subtitle, titleY) {
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  drawStarDivider(width / 2, titleY - 50, 130);
  fill(249, 235, 202);
  textSize(title === "Shellshock Skies" ? 70 : 62);
  text(title, width / 2, titleY);
  fill(226, 185, 114);
  textSize(21);
  fill(240, 219, 180);
  text(subtitle, width / 2, titleY + 58);
}

function drawLeaderboardTitle() {
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  drawStarDivider(width / 2, 48, 135);
  fill(249, 235, 202);
  textSize(62);
  text("Leaderboard", width / 2, 92);
  fill(240, 219, 180);
  textSize(21);
  text("Local player profile records", width / 2, 146);
  drawSubtitleRules(width / 2, 146, 430);
}

function drawControlsTitle() {
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  drawStarDivider(width / 2, 48, 135);
  fill(249, 235, 202);
  textSize(62);
  text("Controls", width / 2, 92);
  fill(226, 185, 114);
  textSize(21);
  text("Menu and battlefield input", width / 2, 146);
  drawSubtitleRules(width / 2, 146, 430);
}

function drawSetupTitle() {
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  drawStarDivider(width / 2, 34, 135);
  fill(249, 235, 202);
  textSize(56);
  text("Match Setup", width / 2, 78);
  fill(226, 185, 114);
  textSize(19);
  text("Choose the battlefield rules before launch.", width / 2, 122);
}

function drawSetupRow(label, value, x, y, w, selected, index) {
  const h = 30;
  const buttonImage = selected ? uiImages.buttonGold : uiImages.buttonBlue;
  if (buttonImage && buttonImage.width > 0) {
    tint(255, selected ? 255 : 205);
    image(buttonImage, x, y, w, h);
    noTint();
  } else {
    noStroke();
    fill(selected ? color(226, 183, 94, 230) : color(14, 24, 39, 220));
    rect(x, y, w, h, 6);
  }
  fill(selected ? color(16, 19, 26) : color(242, 236, 224));
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  textSize(16);
  text(label + ": " + value, x + w / 2, y + h / 2);
}

function drawSetupMapPanel(mapData, panel) {
  const centerX = panel.x + panel.w / 2;
  const contentLeft = panel.x + 46;
  const descWidth = panel.w - 30;
  const descLeft = centerX - descWidth / 2;
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  fill(226, 185, 112, 115);
  drawMountainIcon(centerX, 194);
  fill(226, 185, 112);
  textSize(31);
  text(mapData.name, centerX, 230);
  drawStarDivider(centerX, 256, 160);

  const statTextWidth = panel.w - (contentLeft - panel.x) - 14;
  drawSetupStatLine(contentLeft, 286, uiImages.iconGrid, "Size: " + getMapSizeProfile().label + " (" + getSpawnGapLabel() + ")", null, statTextWidth);
  drawSetupStatLine(contentLeft, 314, null, "Wind x" + mapData.windMultiplier, "wind", statTextWidth);
  drawSetupStatLine(contentLeft, 342, null, "Terrain: " + mapData.terrainStyle, "terrain", statTextWidth);
  if (mapData.feature) drawSetupStatLine(contentLeft, 370, null, "Feature: " + mapData.feature, "terrain", statTextWidth);
  drawStarDivider(centerX, 396, 160);

  textAlign(CENTER, TOP);
  textSize(11);
  fill(235, 218, 190);
  textWrap(WORD);
  text(mapData.description, descLeft, 408, descWidth, 56);
  textWrap(CHAR);
}

function getSpawnGapLabel() {
  const profile = getMapSizeProfile();
  const gapPx = round((profile.spawnRight - profile.spawnLeft) * WORLD_WIDTH);
  return gapPx + "px";
}

function drawSetupStatLine(iconX, y, icon, label, fallbackType, maxWidth) {
  if (fallbackType === "wind") drawWindIcon(iconX, y);
  else if (fallbackType === "terrain") drawTerrainIcon(iconX, y);
  else drawSetupInfoIcon(iconX, y, icon);
  noStroke();
  fill(244, 236, 220);
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(12);
  if (maxWidth) {
    text(label, iconX + 28, y - 8, maxWidth, 20);
  } else {
    text(label, iconX + 28, y);
  }
}

function drawMountainIcon(x, y) {
  noStroke();
  fill(226, 185, 112, 72);
  triangle(x - 46, y + 16, x - 10, y - 24, x + 24, y + 16);
  triangle(x - 8, y + 16, x + 22, y - 14, x + 54, y + 16);
  fill(226, 185, 112, 118);
  triangle(x - 10, y - 24, x - 2, y - 4, x - 20, y - 4);
  triangle(x + 22, y - 14, x + 30, y + 2, x + 12, y + 2);
}

function drawSetupInfoIcon(x, y, icon) {
  if (icon && icon.width > 0) {
    tint(226, 185, 112, 210);
    imageMode(CENTER);
    image(icon, x, y, 22, 22);
    imageMode(CORNER);
    noTint();
  }
}

function drawWindIcon(x, y) {
  stroke(226, 185, 112, 210);
  strokeWeight(2);
  noFill();
  line(x - 14, y - 6, x + 10, y - 6);
  arc(x + 10, y - 10, 10, 10, 90, 260);
  line(x - 18, y + 3, x + 14, y + 3);
  arc(x + 14, y - 1, 12, 12, 90, 260);
  noStroke();
}

function drawTerrainIcon(x, y) {
  stroke(226, 185, 112, 210);
  strokeWeight(2);
  noFill();
  line(x - 16, y - 6, x - 8, y - 2);
  line(x - 8, y - 2, x, y - 6);
  line(x, y - 6, x + 8, y - 2);
  line(x + 8, y - 2, x + 16, y - 6);
  line(x - 16, y + 6, x - 8, y + 2);
  line(x - 8, y + 2, x, y + 6);
  line(x, y + 6, x + 8, y + 2);
  line(x + 8, y + 2, x + 16, y + 6);
  noStroke();
}

function drawSetupFooter(isEditing, message) {
  const y = height - 28;
  if (isEditing) {
    fill(246, 230, 196);
    textAlign(CENTER, CENTER);
    textFont("Georgia");
    textSize(16);
    text(message, width / 2, y);
    return;
  }
  const footerW = 700;
  const footerX = width / 2 - footerW / 2;
  fill(5, 12, 23, 118);
  stroke(206, 151, 76, 65);
  strokeWeight(1);
  rect(footerX, y - 18, footerW, 36, 5);
  drawMiniDpad(220, y, false);
  fill(246, 230, 196);
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(15);
  text("UP/DOWN select", 252, y);
  text("LEFT/RIGHT change", 392, y);
  drawKeyCap("ENTER", 588, y, 78, 22);
  textAlign(LEFT, CENTER);
  text("continue", 650, y);
  drawKeyCap("ESC/B", 756, y, 66, 22);
  textAlign(LEFT, CENTER);
  text("back", 808, y);
}

function drawControlsSection(iconX, titleY, title, icon) {
  drawRoundControlIcon(iconX, titleY + 1, icon);
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  fill(249, 235, 202);
  textSize(28);
  text(title, iconX + 58, titleY);
}

function drawRoundControlIcon(x, y, icon) {
  noStroke();
  fill(4, 10, 19, 210);
  circle(x, y, 50);
  stroke(212, 159, 91, 145);
  strokeWeight(1.5);
  noFill();
  circle(x, y, 52);
  circle(x, y, 42);
  if (icon && icon.width > 0) {
    tint(226, 185, 112, 235);
    imageMode(CENTER);
    image(icon, x, y, 25, 25);
    imageMode(CORNER);
    noTint();
  }
}

function drawControlsDivider(x, y, w) {
  stroke(226, 185, 112, 55);
  strokeWeight(1);
  line(x, y, x + w, y);
}

function drawControlTextLine(x, y, segments) {
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(16);
  let cursorX = x;
  for (const segment of segments) {
    fill(segment.gold ? color(226, 185, 112) : color(244, 236, 220));
    text(segment.text, cursorX, y);
    cursorX += textWidth(segment.text);
  }
}

function drawControlsFooter() {
  const y = height - 42;
  drawKeyCap("ESC/B", width / 2, y, 76, 30);
  fill(246, 230, 196);
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(18);
  text("back", width / 2 + 58, y);
}

function drawMiniDpad(x, y, showLetters = true) {
  const buttonSize = 9;
  fill(226, 185, 112, 220);
  noStroke();
  rectMode(CENTER);
  rect(x, y - 12, buttonSize, buttonSize, 2);
  rect(x - 12, y, buttonSize, buttonSize, 2);
  rect(x, y, buttonSize, buttonSize, 2);
  rect(x + 12, y, buttonSize, buttonSize, 2);
  rect(x, y + 12, buttonSize, buttonSize, 2);
  if (showLetters) {
    fill(15, 18, 28, 190);
    textAlign(CENTER, CENTER);
    textSize(8);
    text("A", x, y - 12);
    text("B", x, y + 12);
  }
  rectMode(CORNER);
}

function drawSubtitleRules(centerX, y, w) {
  stroke(206, 151, 76, 150);
  strokeWeight(1.2);
  line(centerX - w / 2, y, centerX - 135, y);
  line(centerX + 135, y, centerX + w / 2, y);
}

function drawOrnatePanel(x, y, w, h, alphaValue) {
  noStroke();
  fill(6, 13, 25, alphaValue);
  rect(x + 8, y + 10, w - 16, h - 20, 10);
  fill(9, 15, 27, alphaValue - 35);
  rect(x, y, w, h, 8);
  stroke(202, 151, 86, 120);
  strokeWeight(1.5);
  noFill();
  rect(x, y, w, h, 10);
  stroke(255, 232, 160, 42);
  rect(x + 8, y + 8, w - 16, h - 16, 5);
  drawPanelCornerAccents(x, y, w, h);
}

function drawPanelCornerAccents(x, y, w, h) {
  stroke(214, 164, 91, 150);
  strokeWeight(1.4);
  const l = 28;
  line(x + 16, y + 16, x + 16 + l, y + 16);
  line(x + 16, y + 16, x + 16, y + 16 + l);
  line(x + w - 16, y + 16, x + w - 16 - l, y + 16);
  line(x + w - 16, y + 16, x + w - 16, y + 16 + l);
  line(x + 16, y + h - 16, x + 16 + l, y + h - 16);
  line(x + 16, y + h - 16, x + 16, y + h - 16 - l);
  line(x + w - 16, y + h - 16, x + w - 16 - l, y + h - 16);
  line(x + w - 16, y + h - 16, x + w - 16, y + h - 16 - l);
}

function drawMainMenuRow(label, x, y, w, selected, index) {
  const h = 44;
  const buttonImage = selected ? uiImages.buttonGold : uiImages.buttonBlue;
  if (buttonImage && buttonImage.width > 0) {
    tint(255, selected ? 255 : 210);
    image(buttonImage, x, y, w, h);
    noTint();
  } else {
    noStroke();
    fill(selected ? color(226, 183, 94, 230) : color(14, 24, 39, 220));
    rect(x, y, w, h, 7);
    stroke(selected ? color(255, 232, 151) : color(89, 111, 135));
    noFill();
    rect(x, y, w, h, 7);
  }
  drawMenuOptionIcon(x + 31, y + h / 2, index, selected);
  fill(selected ? color(16, 19, 26) : color(242, 236, 224));
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(29);
  text(label, x + 82, y + h / 2);
}

function drawMenuOptionIcon(x, y, index, selected) {
  const icons = [uiImages.iconPlay, uiImages.iconLeaderboard, uiImages.iconControls, uiImages.iconSettings];
  const icon = icons[index];
  if (icon && icon.width > 0) {
    if (selected) tint(42, 29, 12, 235);
    else tint(226, 185, 112, 230);
    imageMode(CENTER);
    image(icon, x, y, 25, 25);
    imageMode(CORNER);
    noTint();
  }
}

function drawArrowGlyph(x, y, selected) {
  const arrow = uiImages.arrowGold;
  if (arrow && arrow.width > 0) {
    tint(255, selected ? 245 : 185);
    imageMode(CENTER);
    image(arrow, x, y, 20, 20);
    imageMode(CORNER);
    noTint();
  } else {
    fill(226, 185, 112, selected ? 255 : 190);
    textAlign(CENTER, CENTER);
    textSize(26);
    text(">", x, y - 1);
  }
}

function drawStarDivider(centerX, y, w) {
  stroke(206, 151, 76, 155);
  strokeWeight(1.25);
  line(centerX - w / 2, y, centerX - 18, y);
  line(centerX + 18, y, centerX + w / 2, y);
  const star = uiImages.starGold;
  if (star && star.width > 0) {
    tint(236, 176, 84, 230);
    imageMode(CENTER);
    image(star, centerX, y, 18, 17);
    imageMode(CORNER);
    noTint();
  } else {
    noStroke();
    fill(226, 185, 112);
    textAlign(CENTER, CENTER);
    textSize(18);
    text("*", centerX, y + 1);
  }
}

function drawMenuFooter(leftText, keyText, rightText) {
  drawStarDivider(width / 2, height - 76, 260);
  textFont("Georgia");
  fill(246, 230, 196);
  textAlign(CENTER, CENTER);
  textSize(16);
  text(leftText, width / 2 - 74, height - 47);
  drawKeyCap(keyText, width / 2 + 62, height - 47, 74, 24);
  fill(246, 230, 196);
  textAlign(LEFT, CENTER);
  text(rightText, width / 2 + 108, height - 47);
}

function drawKeyCap(label, x, y, w, h) {
  rectMode(CENTER);
  stroke(221, 168, 88, 210);
  strokeWeight(1.5);
  fill(15, 18, 28, 210);
  rect(x, y, w, h, 5);
  noStroke();
  fill(246, 213, 148);
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  textSize(label.length > 5 ? 13 : 15);
  text(label, x, y + 1);
  rectMode(CORNER);
  textFont("Georgia");
}

function drawLeaderboardRow(row, y, index) {
  if (index % 2 === 0) {
    noStroke();
    fill(255, 255, 255, 12);
    rect(156, y - 6, 642, 25, 5);
  }
  textFont("Georgia");
  fill(238, 233, 220);
  textAlign(LEFT, TOP);
  text(row.username, 172, y);
  text(row.matchesWon, 346, y);
  text(row.matchesPlayed, 456, y);
  text(formatPercent(row.winRate), 558, y);
  text(row.killDeathRatio.toFixed(2), 658, y);
  text(formatPercent(row.accuracy), 744, y);
}

function drawEmptyLeaderboardState() {
  drawLeaderboardEmblem(width / 2, 322);
  textSize(23);
  text("No matches recorded yet.", width / 2, 370);
  drawStarDivider(width / 2, 420, 220);
}

function drawLeaderboardEmblem(x, y) {
  const star = uiImages.starGold;
  if (star && star.width > 0) {
    tint(236, 176, 84, 115);
    imageMode(CENTER);
    image(star, x, y - 12, 24, 23);
    imageMode(CORNER);
    noTint();
  }
  stroke(226, 185, 112, 70);
  strokeWeight(3);
  line(x - 54, y + 6, x - 22, y + 6);
  line(x + 22, y + 6, x + 54, y + 6);
  line(x - 44, y + 12, x - 14, y + 16);
  line(x + 14, y + 16, x + 44, y + 12);
}

function drawLeaderboardFooter() {
  const y = height - 38;
  const message = resetLeaderboardArmed ? "Confirm reset: press DELETE again" : "DELETE reset leaderboard";
  drawFooterIcon(uiImages.iconReset, width / 2 - 174, y);
  fill(246, 230, 196);
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(16);
  text(message, width / 2 - 154, y);
  stroke(206, 151, 76, 145);
  strokeWeight(1);
  line(width / 2 + 105, y - 14, width / 2 + 105, y + 14);
  drawKeyCap("ESC/B", width / 2 + 154, y, 62, 24);
  fill(246, 230, 196);
  textAlign(LEFT, CENTER);
  text("back", width / 2 + 194, y);
}

function drawFooterIcon(icon, x, y) {
  if (icon && icon.width > 0) {
    tint(226, 185, 112, 230);
    imageMode(CENTER);
    image(icon, x, y, 18, 18);
    imageMode(CORNER);
    noTint();
  }
}

function drawTitle(title, subtitle) {
  textAlign(CENTER, CENTER);
  fill(255);
  textSize(54);
  text(title, width / 2, 72);
  fill(226, 235, 248);
  textSize(19);
  text(subtitle, width / 2, 120);
}

function drawPanel(x, y, w, h) {
  noStroke();
  fill(9, 15, 27, 190);
  rect(x, y, w, h, 8);
  stroke(255, 255, 255, 30);
  noFill();
  rect(x, y, w, h, 8);
}

function drawMenuRow(textValue, x, y, w, selected) {
  noStroke();
  fill(selected ? color(255, 218, 132, 220) : color(255, 255, 255, 28));
  rect(x, y, w, 34, 6);
  fill(selected ? color(17, 24, 39) : color(235, 243, 255));
  textAlign(LEFT, CENTER);
  textSize(18);
  text(textValue, x + 16, y + 17);
}

function drawFooter(textValue) {
  textAlign(CENTER, CENTER);
  fill(230, 238, 250);
  textSize(15);
  text(textValue, width / 2, height - 28);
}

function getCustomPanelFrame(index) {
  return {
    index,
    x: index === 0 ? 36 : 494,
    y: 148,
    w: 430,
    h: 316
  };
}

function getCustomRowRect(panel, rowIndex) {
  return {
    x: panel.x + 208,
    y: panel.y + 76 + rowIndex * 37,
    w: 194,
    h: 31
  };
}

function drawLoadoutTitle() {
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  drawLoadoutHeaderEmblem(width / 2, 34);
  fill(249, 235, 202);
  textSize(58);
  text("Tank & Loadout", width / 2, 75);
  fill(226, 185, 112);
  textSize(18);
  text("Pick a tank theme and exactly three weapons.", width / 2, 121);
  stroke(206, 151, 76, 150);
  strokeWeight(1.2);
  line(width / 2 - 278, 121, width / 2 - 176, 121);
  line(width / 2 + 176, 121, width / 2 + 278, 121);
}

function drawLoadoutHeaderEmblem(x, y) {
  const star = uiImages.loadoutStar || uiImages.starGold;
  stroke(206, 151, 76, 180);
  strokeWeight(1);
  line(x - 54, y, x - 18, y);
  line(x + 18, y, x + 54, y);
  if (star && star.width > 0) {
    tint(226, 185, 112, 235);
    imageMode(CENTER);
    image(star, x, y, 22, 22);
    imageMode(CORNER);
    noTint();
  } else {
    noStroke();
    fill(226, 185, 112);
    textSize(18);
    text("*", x, y + 1);
  }
}

function drawLoadoutPanelFrame(panel, selected) {
  const x = panel.x;
  const y = panel.y;
  const w = panel.w;
  const h = panel.h;
  noStroke();
  fill(5, 12, 23, 218);
  rect(x + 10, y + 12, w - 20, h - 24, 10);
  fill(7, 14, 25, 188);
  rect(x, y, w, h, 9);
  stroke(202, 151, 86, selected ? 175 : 125);
  strokeWeight(1.5);
  noFill();
  rect(x, y, w, h, 9);
  stroke(255, 232, 160, selected ? 75 : 45);
  rect(x + 9, y + 9, w - 18, h - 18, 5);
  if (selected) {
    stroke(255, 218, 132, 170);
    strokeWeight(2.5);
    noFill();
    rect(x + 8, y + 8, w - 16, h - 16, 8);
  }
}

function drawPlayerCustomisationPanel(index, panel, selected) {
  const player = players[index];
  const isEditable = index === 0 || matchSettings.mode === "duel";
  const x = panel.x;
  const y = panel.y;
  const w = panel.w;
  drawLoadoutPanelFrame(panel, selected);

  drawLoadoutBadge(x + 48, y + 33, selected);
  fill(isEditable ? color(249, 235, 202) : color(216, 210, 199));
  noStroke();
  textAlign(LEFT, TOP);
  textFont("Georgia");
  textSize(31);
  text(player.username, x + 76, y + 17);
  fill(226, 185, 112);
  textSize(16);
  text(player.isAI ? "AI preset" : "Human commander", x + 78, y + 56);

  const tankImage = tankImages[player.tankTheme] || tankBodyImages[player.tankTheme];
  if (tankImage && tankImage.width > 0) {
    const imgScale = index === 0 ? 1.05 : 0.98;
    if (!isEditable) tint(110, 122, 145, 170);
    imageMode(CENTER);
    image(tankImage, x + 118, y + 140, tankImage.width * imgScale, tankImage.height * imgScale);
    imageMode(CORNER);
    noTint();
  } else {
    fill(player.themeColor);
    rect(x + 54, y + 112, 104, 42, 5);
    fill(34, 38, 45);
    ellipse(x + 78, y + 156, 14, 14);
    ellipse(x + 128, y + 156, 14, 14);
    stroke(34, 38, 45);
    strokeWeight(6);
    line(x + 103, y + 112, x + 155, y + 84);
    noStroke();
  }

  const rows = [
    "Theme: " + player.tankTheme,
    "Callsign: " + player.tankName,
    "Weapon 1: " + getWeaponById(player.loadout[0]).name,
    "Weapon 2: " + getWeaponById(player.loadout[1]).name,
    "Weapon 3: " + getWeaponById(player.loadout[2]).name,
    "Start Match"
  ];

  for (let i = 0; i < rows.length; i++) {
    const active = selected && customSelection === i && isEditable;
    drawLoadoutRow(rows[i], getCustomRowRect(panel, i), active, i === CUSTOM_FIELDS.length - 1, isEditable);
  }

  const weapon = getWeaponById(player.loadout[constrain(customSelection - 2, 0, 2)]);
  drawWeaponCard(weapon, x + 28, y + 182, 142, 102);
}

function drawWeaponCard(weapon, x, y, w, h) {
  fill(5, 12, 23, 205);
  stroke(205, 151, 76, 155);
  strokeWeight(1.4);
  rect(x, y, w, h, 6);
  stroke(255, 232, 160, 45);
  noFill();
  rect(x + 4, y + 4, w - 8, h - 8, 4);
  drawProjectileIcon(x + 20, y + 26);
  fill(255, 218, 132);
  textAlign(LEFT, TOP);
  textFont("Georgia");
  textSize(13);
  text(weapon.name, x + 38, y + 16, w - 48);
  stroke(226, 185, 112, 72);
  strokeWeight(1);
  line(x + 38, y + 41, x + w - 18, y + 41);
  noStroke();
  fill(244, 236, 220);
  textSize(12);
  text("Dmg  " + weapon.damage, x + 16, y + 52);
  text("Radius  " + weapon.radius, x + 16, y + 68);
  text("Speed  x" + weapon.speedMultiplier, x + 16, y + 84);
}

function drawLoadoutBadge(x, y, selected) {
  const star = uiImages.loadoutStar || uiImages.starGold;
  stroke(226, 185, 112, selected ? 235 : 180);
  strokeWeight(1.4);
  noFill();
  beginShape();
  vertex(x - 14, y - 20);
  vertex(x + 14, y - 20);
  vertex(x + 14, y + 12);
  vertex(x, y + 23);
  vertex(x - 14, y + 12);
  endShape(CLOSE);
  line(x - 9, y + 13, x, y + 20);
  line(x + 9, y + 13, x, y + 20);
  if (star && star.width > 0) {
    tint(226, 185, 112, selected ? 245 : 200);
    imageMode(CENTER);
    image(star, x, y - 5, 19, 19);
    imageMode(CORNER);
    noTint();
  }
}

function drawLoadoutRow(label, row, selected, isStartRow, isEditable) {
  const buttonImage = selected ? uiImages.loadoutButtonGold : (isEditable ? uiImages.loadoutButtonBlue : uiImages.loadoutButtonGrey);
  if (buttonImage && buttonImage.width > 0) {
    tint(255, isEditable ? 235 : 145);
    image(buttonImage, row.x, row.y, row.w, row.h);
    noTint();
  } else {
    noStroke();
    fill(selected ? color(226, 183, 94, 230) : color(16, 24, 38, isEditable ? 220 : 130));
    rect(row.x, row.y, row.w, row.h, 5);
    stroke(selected ? color(255, 232, 151) : color(98, 112, 132, 120));
    noFill();
    rect(row.x, row.y, row.w, row.h, 5);
  }
  fill(selected ? color(18, 18, 20) : color(244, 236, 220, isEditable ? 245 : 150));
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(isStartRow ? 14 : 12);
  text(label, row.x + 17, row.y + row.h / 2 + 1);
  if (!isStartRow) drawLoadoutArrow(row.x + row.w - 18, row.y + row.h / 2, selected && isEditable);
  else drawFooterIcon(uiImages.loadoutPlay || uiImages.iconContinue, row.x + row.w - 18, row.y + row.h / 2);
}

function drawLoadoutArrow(x, y, selected) {
  const arrow = uiImages.loadoutArrow || uiImages.arrowGold;
  if (arrow && arrow.width > 0) {
    tint(255, selected ? 245 : 185);
    imageMode(CENTER);
    image(arrow, x, y, 14, 14);
    imageMode(CORNER);
    noTint();
  } else {
    fill(226, 185, 112, selected ? 255 : 190);
    textAlign(CENTER, CENTER);
    textSize(18);
    text(">", x, y - 1);
  }
}

function drawProjectileIcon(x, y) {
  const icon = projectileImages.small || projectileImages.shell;
  if (icon && icon.width > 0) {
    tint(255, 215, 135, 230);
    imageMode(CENTER);
    image(icon, x, y, 19, 24);
    imageMode(CORNER);
    noTint();
    return;
  }
  fill(226, 185, 112);
  noStroke();
  triangle(x, y - 12, x - 7, y + 4, x + 7, y + 4);
  rect(x - 5, y + 4, 10, 10, 2);
}

function drawLoadoutFooter() {
  const y = height - 31;
  fill(5, 12, 23, 135);
  stroke(206, 151, 76, 65);
  strokeWeight(1);
  rect(154, y - 20, 652, 40, 5);
  drawMiniDpad(206, y, false);
  fill(246, 230, 196);
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(14);
  text("UP/DOWN field", 238, y);
  drawLoadoutHorizontalArrows(366, y);
  text("LEFT/RIGHT change", 402, y);
  drawKeyCap("ENTER", 574, y, 66, 22);
  textAlign(LEFT, CENTER);
  text("start", 622, y);
  drawKeyCap("ESC/B", 700, y, 66, 22);
  textAlign(LEFT, CENTER);
  text("back", 748, y);
}

function drawLoadoutHorizontalArrows(x, y) {
  drawLoadoutArrow(x - 8, y, false);
  push();
  translate(x + 10, y);
  scale(-1, 1);
  drawLoadoutArrow(0, 0, false);
  pop();
}

function startMatch() {
  applySetupDefaults();
  autoSelectLoadouts();
  matchStats = createEmptyMatchStats();
  startRound();
}

function startRound() {
  clearBattleSprites();
  hideIntroVideo();
  scene = "game";
  craters = [];
  explosions = [];
  visualEffects = [];
  terrainParticles = [];
  terrainChunks = [];
  currentProjectile = null;
  activePlayerIndex = 0;
  currentTurn = players[activePlayerIndex].isAI ? "ai" : "player";
  turnResolving = false;
  turnNumber = 1;
  selectedWeaponIndexes = [0, 0];
  playerAngles = [45, 135];
  playerPowers = [100, 100];
  const startingFuel = getTurnFuelMax();
  fuelRemaining = [startingFuel, startingFuel];
  meltCapacity = [MELT_CAPACITY_MAX, MELT_CAPACITY_MAX];
  activeBeam = null;
  fireInputHeld = false;
  cameraMode = matchStats.roundNumber === 1 ? "intro" : "tank";
  cameraHoldFrames = 0;
  cameraIntroTimer = cameraMode === "intro" ? CAMERA_INTRO_FRAMES : 0;
  pendingRoundWinnerIndex = null;
  roundEndQueued = false;
  aiTimer = 0;
  turnBannerTimer = 55;
  gameMessage = cameraMode === "intro" ? "Surveying battlefield..." : players[0].username + " turn";
  generateTerrainGrid();
  wind = randomWind();

  const sizeProfile = getMapSizeProfile();
  const leftSpawnX = WORLD_WIDTH * sizeProfile.spawnLeft;
  const rightSpawnX = WORLD_WIDTH * sizeProfile.spawnRight;
  tanks = [
    new Tank(0, leftSpawnX, players[0].themeColor),
    new Tank(1, rightSpawnX, players[1].themeColor)
  ];
  playerTank = tanks[0];
  aiTank = tanks[1];
  focusMarkerX = playerTank.sprite.x;
  cameraX = constrain(playerTank.sprite.x - width / 2, 0, WORLD_WIDTH - width);
  cameraY = constrain(playerTank.sprite.y - height / 2, 0, WORLD_HEIGHT - height);
  cameraZoom = CAMERA_NORMAL_ZOOM;
}

function endRound(winnerIndex) {
  if (scene !== "game") return;
  pendingRoundWinnerIndex = null;
  roundEndQueued = false;
  roundWinnerIndex = winnerIndex;
  const loserIndex = winnerIndex === 0 ? 1 : 0;
  matchStats.playerRoundWins[winnerIndex]++;
  matchStats.kills[winnerIndex]++;
  matchStats.deaths[loserIndex]++;
  matchStats.roundsWon[winnerIndex]++;
  matchStats.roundsLost[loserIndex]++;
  scene = "roundResult";
  clearBattleSprites();
}

function queueEndRound(winnerIndex) {
  if (scene !== "game" || roundEndQueued) return;
  pendingRoundWinnerIndex = winnerIndex;
  roundEndQueued = true;
  setTimeout(function () {
    if (scene === "game" && pendingRoundWinnerIndex !== null) endRound(pendingRoundWinnerIndex);
  }, 0);
}

function endMatch(winnerIndex) {
  matchWinnerIndex = winnerIndex;
  finalScore = matchStats.playerRoundWins[winnerIndex] * 1000 + matchStats.damageDealt[winnerIndex] * 5;
  updateLeaderboard(winnerIndex);
  scene = "matchResults";
  playSound("gameover");
}

function fireProjectile(tank, angle, power, weapon) {
  const muzzle = getMuzzlePosition(tank, angle);
  currentProjectile = new Projectile(muzzle.x, muzzle.y, angle, power, weapon, tank);
  cameraMode = "projectile";
  cameraHoldFrames = 0;
  addVisualEffect({ type: "muzzle", x: muzzle.x, y: muzzle.y, life: 8, maxLife: 8 });
  matchStats.shotsFired[tank.playerIndex]++;
  gameMessage = players[tank.playerIndex].username + " fired " + weapon.name;
  playSound("fire");
}

function tryFireActiveWeapon() {
  if (isIntroCinematicActive() || getActivePlayer().isAI || currentProjectile || turnResolving) return;
  const weapon = getSelectedActiveWeapon();
  if (weapon.id === "melt_laser") {
    fireInputHeld = true;
    startMeltBeam(weapon);
    return;
  }
  if (weapon.id === "rail_slug") {
    fireRailSlug(getActiveTank(), playerAngles[activePlayerIndex], weapon);
    return;
  }
  fireProjectile(getActiveTank(), playerAngles[activePlayerIndex], playerPowers[activePlayerIndex], weapon);
}

function fireRailSlug(tank, angle, weapon) {
  const start = getMuzzlePosition(tank, angle);
  const beam = traceRailSlug(start.x, start.y, angle, RAIL_SLUG_RANGE, tank.playerIndex);
  const impactX = beam.hitTank ? beam.hitX : beam.x;
  const impactY = beam.hitTank ? beam.hitY : beam.y;
  turnResolving = true;
  cameraMode = "impact";
  cameraTargetX = impactX;
  cameraTargetY = impactY;
  cameraHoldFrames = POST_EXPLOSION_CAMERA_FRAMES;
  matchStats.shotsFired[tank.playerIndex]++;
  gameMessage = players[tank.playerIndex].username + " fired " + weapon.name;
  addVisualEffect({ type: "muzzle", x: start.x, y: start.y, life: 8, maxLife: 8 });
  addVisualEffect({ type: "laser", x1: start.x, y1: start.y, x2: beam.x, y2: beam.y, life: 22, maxLife: 22, color: color(80, 240, 255), weight: 5 });
  addBeamTraceParticles(start.x, start.y, beam.x, beam.y, color(80, 240, 255), 18);
  carveRailSlugTunnel(start.x, start.y, beam.x, beam.y);
  explosions.push(new Explosion(impactX, impactY, weapon.radius));
  addExplosionSpriteEffect(impactX, impactY, weapon.radius * 2.4, 24);
  createTerrainExplosion(impactX, impactY, weapon.radius, getWeaponOutwardForce(weapon), getTerrainExplosionOptions(weapon));
  applyExplosionDamage(impactX, impactY, weapon, tank.playerIndex);
  if (beam.hitTank) pushTankFromBlast(beam.hitTank, impactX, impactY, weapon.radius * 0.22);
  playSound("fire");
  playSound("explosion");
  setTimeout(function () {
    if (scene === "game") switchToNextTurn();
  }, 1200);
}

function startMeltBeam(weapon) {
  if (meltCapacity[activePlayerIndex] <= 0 || activeBeam) return;
  activeBeam = {
    playerIndex: activePlayerIndex,
    weapon: weapon,
    frames: 0
  };
  turnResolving = true;
  matchStats.shotsFired[activePlayerIndex]++;
  gameMessage = players[activePlayerIndex].username + " fired Melt Beam";
  playSound("fire");
}

function finishMeltBeam() {
  if (!activeBeam) return;
  const beamOwnerIndex = activeBeam.playerIndex;
  activeBeam = null;
  fireInputHeld = false;
  cameraHoldFrames = POST_EXPLOSION_CAMERA_FRAMES;
  // If the beam still has more than 10% capacity left, hand control back to the
  // player so they can move and fire again instead of ending the turn.
  const remainingRatio = meltCapacity[beamOwnerIndex] / MELT_CAPACITY_MAX;
  if (remainingRatio > 0.1) {
    turnResolving = false;
    gameMessage = players[beamOwnerIndex].username + " - Melt Beam ready (" + round(remainingRatio * 100) + "% left)";
    return;
  }
  setTimeout(function () {
    if (scene === "game" && !activeBeam && !currentProjectile && activePlayerIndex === beamOwnerIndex) switchToNextTurn();
  }, 900);
}

function updateActiveBeam() {
  if (!activeBeam) return;
  const tank = tanks[activeBeam.playerIndex];
  if (!tank || scene !== "game") {
    activeBeam = null;
    return;
  }
  updateMeltBeamAimControls();
  const weapon = activeBeam.weapon;
  const start = getMuzzlePosition(tank, playerAngles[activeBeam.playerIndex]);
  const beam = traceBeam(start.x, start.y, playerAngles[activeBeam.playerIndex], MELT_BEAM_RANGE, activeBeam.playerIndex);
  addVisualEffect({ type: "laser", x1: start.x, y1: start.y, x2: beam.x, y2: beam.y, life: 4, maxLife: 4, color: color(255, 88, 32), weight: 7 });
  if (activeBeam.frames % 2 === 0) {
    carveTerrainDisk(beam.x, beam.y, weapon.radius, MAT_EMPTY, 0.55);
    createTerrainExplosion(beam.x, beam.y, weapon.radius * 0.75, 2.2, { weaponId: "melt_laser", createMagma: true, particleSpawnChance: 0.35 });
  }
  if (activeBeam.frames % MELT_BEAM_SPLASH_INTERVAL === 0) applyExplosionDamage(beam.x, beam.y, weapon, activeBeam.playerIndex);
  if (beam.hitTank && activeBeam.frames % MELT_BEAM_DIRECT_INTERVAL === 0) {
    const tickDamage = max(MELT_BEAM_DIRECT_DAMAGE_MIN, ceil(weapon.damage * MELT_BEAM_DIRECT_DAMAGE_RATIO));
    applyDirectTankDamage(beam.hitTank, activeBeam.playerIndex, tickDamage, "Melt Beam");
    pushTankFromBlast(beam.hitTank, start.x, start.y, 2.4);
  }
  meltCapacity[activeBeam.playerIndex] = max(0, meltCapacity[activeBeam.playerIndex] - MELT_DRAIN_PER_FRAME);
  activeBeam.frames++;
  cameraMode = "beam";
  cameraTargetX = beam.x;
  cameraTargetY = beam.y;
  if (!fireInputHeld || meltCapacity[activeBeam.playerIndex] <= 0 || activeBeam.frames > MELT_BEAM_MAX_FRAMES) finishMeltBeam();
}

function updateMeltBeamAimControls() {
  if (!activeBeam || activeBeam.playerIndex !== activePlayerIndex) return;
  const weapon = activeBeam.weapon;
  if (keyIsDown(LEFT_ARROW)) rotateActiveAim(1.8, weapon);
  if (keyIsDown(RIGHT_ARROW)) rotateActiveAim(-1.8, weapon);
  if (mouseIsPressed && mouseY < height - 95) updateMouseAim();
}

function traceBeam(startX, startY, angle, maxLength, shooterIndex) {
  let x = startX;
  let y = startY;
  const targetTank = shooterIndex === undefined ? null : tanks[shooterIndex === 0 ? 1 : 0];
  for (let d = 0; d <= maxLength; d += CELL_SIZE) {
    x = startX + cos(angle) * d;
    y = startY - sin(angle) * d;
    if (targetTank && projectileHitsTank(x, y, targetTank)) return { x: x, y: y, hitTank: targetTank };
    if (x < 0 || x > WORLD_WIDTH || y < 0 || y > WORLD_HEIGHT || isSolidWorld(x, y)) break;
  }
  return { x: x, y: y, hitTank: null };
}

function traceRailSlug(startX, startY, angle, maxLength, shooterIndex) {
  let x = startX;
  let y = startY;
  const targetTank = tanks[shooterIndex === 0 ? 1 : 0];
  let hitTank = null;
  let hitX = null;
  let hitY = null;
  for (let d = 0; d <= maxLength; d += CELL_SIZE) {
    x = startX + cos(angle) * d;
    y = startY - sin(angle) * d;
    if (targetTank && !hitTank && projectileHitsTank(x, y, targetTank)) {
      hitTank = targetTank;
      hitX = x;
      hitY = y;
    }
    if (x < 0 || x > WORLD_WIDTH || y < 0 || y > WORLD_HEIGHT) break;
  }
  return {
    x: constrain(x, 0, WORLD_WIDTH),
    y: constrain(y, 0, WORLD_HEIGHT),
    hitTank: hitTank,
    hitX: hitX,
    hitY: hitY
  };
}

function carveRailSlugTunnel(startX, startY, endX, endY) {
  const length = dist(startX, startY, endX, endY);
  const steps = max(1, ceil(length / CELL_SIZE));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = lerp(startX, endX, t);
    const y = lerp(startY, endY, t);
    carveTerrainDisk(x, y, RAIL_SLUG_TUNNEL_RADIUS, MAT_EMPTY, 0.12);
  }
}

function updateProjectile() {
  if (!currentProjectile) return;
  currentProjectile.update();
  const projectileSprite = currentProjectile.sprite;
  const ownerIndex = currentProjectile.owner.playerIndex;
  const targetTank = tanks[ownerIndex === 0 ? 1 : 0];
  const hitTank = projectileSprite.overlapping(targetTank.sprite) || projectileHitsTank(projectileSprite.x, projectileSprite.y, targetTank);
  const hitTerrain = isSolidWorld(projectileSprite.x, projectileSprite.y);
  const outOfBounds = projectileSprite.x < -80 || projectileSprite.x > WORLD_WIDTH + 80 || projectileSprite.y < -220 || projectileSprite.y > WORLD_HEIGHT + 80;

  if (currentProjectile.weapon.id === "cluster_burst" && currentProjectile.life === 28 && !hitTank) {
    handleProjectileImpact(currentProjectile, projectileSprite.x, projectileSprite.y, false);
    currentProjectile.remove();
    currentProjectile = null;
    return;
  }

  if (currentProjectile.weapon.id === "needle_shot" && hitTerrain && currentProjectile.penetration > 0) {
    carveTerrainDisk(projectileSprite.x, projectileSprite.y, 8, MAT_EMPTY, 0.18);
    currentProjectile.penetration--;
    currentProjectile.vx *= 0.93;
    currentProjectile.vy *= 0.93;
    return;
  }

  if (hitTank || hitTerrain || outOfBounds) {
    const x = constrain(projectileSprite.x, 0, WORLD_WIDTH);
    const y = constrain(projectileSprite.y, 0, WORLD_HEIGHT);
    handleProjectileImpact(currentProjectile, x, y, hitTank);
    currentProjectile.remove();
    currentProjectile = null;
  }
}

function handleProjectileImpact(projectile, x, y, hitTank) {
  const weapon = projectile.weapon;
  const shooterIndex = projectile.owner.playerIndex;
  if (weapon.id === "rail_slug") createRailSlugEffect(projectile, x, y);
  else if (weapon.id === "storm_mortar") createStormMortarEffect(x, y, weapon, shooterIndex, hitTank ? getOpponentTank() : null);
  else if (weapon.id === "cluster_burst") createClusterBurstEffect(x, y, shooterIndex, weapon);
  else if (weapon.id === "wind_cutter") createWindCutterEffect(x, y, weapon);
  else if (weapon.id === "melt_laser") createMeltLaserEffect(projectile, x, y, weapon);

  if (weapon.id !== "cluster_burst") createExplosion(x, y, weapon, shooterIndex);
  if (hitTank) pushTankFromBlast(getOpponentTank(), x, y, weapon.radius * 0.16);
}

function projectileHitsTank(x, y, tank) {
  if (!tank) return false;
  const bounds = getTankVisualBounds(tank, 6);
  return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
}

function createExplosion(x, y, weapon, shooterIndex, radiusOverride) {
  turnResolving = true;
  cameraMode = "impact";
  cameraTargetX = x;
  cameraTargetY = y;
  cameraHoldFrames = POST_EXPLOSION_CAMERA_FRAMES;
  const radius = radiusOverride || weapon.radius;
  explosions.push(new Explosion(x, y, radius));
  addExplosionSpriteEffect(x, y, radius * 2.5, 24);
  addImpactBurstParticles(x, y, radius, weapon);
  createTerrainExplosion(x, y, radius, getWeaponOutwardForce(weapon), getTerrainExplosionOptions(weapon));
  applyExplosionDamage(x, y, weapon, shooterIndex);
  playSound("explosion");
  setTimeout(function () {
    if (scene === "game") switchToNextTurn();
  }, 1800);
}

function applyExplosionDamage(x, y, weapon, shooterIndex) {
  let hitSomeone = false;
  for (const tank of tanks) {
    if (tank.destroyed) continue;
    const damage = calculateTankDamage(tank, x, y, weapon);
    if (damage > 0) {
      hitSomeone = true;
      tank.health = max(0, tank.health - damage);
      tank.lastDamage = damage;
      matchStats.damageTaken[tank.playerIndex] += damage;
      if (tank.playerIndex !== shooterIndex) {
        matchStats.damageDealt[shooterIndex] += damage;
        matchStats.shotsHit[shooterIndex]++;
      }
      gameMessage = players[tank.playerIndex].username + " took " + damage + " damage";
      if (tank.health <= 0) createTankDeathExplosion(tank, shooterIndex);
    }
  }
  if (hitSomeone) playSound("hit");

  if (tanks[0].health <= 0 || tanks[1].health <= 0) {
    const winnerIndex = tanks[0].health > tanks[1].health ? 0 : 1;
    setTimeout(() => queueEndRound(winnerIndex), 450);
  }
}

function applyDirectTankDamage(tank, shooterIndex, damage, sourceLabel) {
  if (!tank || tank.destroyed || damage <= 0) return;
  tank.health = max(0, tank.health - damage);
  tank.lastDamage = damage;
  matchStats.damageTaken[tank.playerIndex] += damage;
  if (tank.playerIndex !== shooterIndex) {
    matchStats.damageDealt[shooterIndex] += damage;
    matchStats.shotsHit[shooterIndex]++;
  }
  gameMessage = players[tank.playerIndex].username + " took " + damage + " " + sourceLabel + " damage";
  playSound("hit");
  if (tank.health <= 0) createTankDeathExplosion(tank, shooterIndex);
  if (tanks[0].health <= 0 || tanks[1].health <= 0) {
    const winnerIndex = tanks[0].health > tanks[1].health ? 0 : 1;
    setTimeout(() => queueEndRound(winnerIndex), 450);
  }
}

function calculateTankDamage(tank, x, y, weapon) {
  const distanceToTank = distanceToTankBounds(x, y, tank);
  if (distanceToTank > weapon.radius) return 0;
  const damageRatio = 1 - distanceToTank / weapon.radius;
  return ceil(weapon.damage * damageRatio);
}

function createTankDeathExplosion(tank, killerIndex) {
  if (!tank || tank.destroyed) return;
  tank.destroyed = true;
  tank.health = 0;
  const x = tank.sprite.x;
  const y = tank.sprite.y + 8;
  explosions.push(new Explosion(x, y, TANK_DEATH_BLAST_RADIUS));
  addExplosionSpriteEffect(x, y, TANK_DEATH_BLAST_RADIUS * 2.8, 34);
  addImpactBurstParticles(x, y, TANK_DEATH_BLAST_RADIUS, { id: "tank_death", damage: 50, radius: TANK_DEATH_BLAST_RADIUS });
  createTerrainExplosion(x, y, TANK_DEATH_BLAST_RADIUS, TANK_DEATH_BLAST_FORCE, { weaponId: "tank_death", particleSpawnChance: 0.7 });
  for (const otherTank of tanks) {
    if (otherTank !== tank) pushTankFromBlast(otherTank, x, y, 7);
  }
  gameMessage = players[tank.playerIndex].username + " destroyed";
  playSound("explosion");
}

function getTankVisualBounds(tank, padding = 0) {
  const theme = players[tank.playerIndex].tankTheme;
  const bodyImage = tankBodyImages[theme] || tankImages[theme];
  const visualWidth = bodyImage && bodyImage.width > 0 ? bodyImage.width * TANK_DRAW_SCALE : TANK_WIDTH;
  const visualHeight = bodyImage && bodyImage.height > 0 ? bodyImage.height * TANK_DRAW_SCALE : TANK_HEIGHT;
  return {
    left: tank.sprite.x - visualWidth / 2 - padding,
    right: tank.sprite.x + visualWidth / 2 + padding,
    top: tank.sprite.y - visualHeight / 2 - padding,
    bottom: tank.sprite.y + visualHeight / 2 + padding
  };
}

function distanceToTankBounds(x, y, tank) {
  const bounds = getTankVisualBounds(tank, 0);
  const closestX = constrain(x, bounds.left, bounds.right);
  const closestY = constrain(y, bounds.top, bounds.bottom);
  return dist(x, y, closestX, closestY);
}

function switchToNextTurn() {
  if (scene !== "game" || currentProjectile || activeBeam) return;
  if (tanks.length < 2 || players.length < 2) return;
  if (tanks[0].health <= 0 || tanks[1].health <= 0) return;
  activePlayerIndex = activePlayerIndex === 0 ? 1 : 0;
  currentTurn = players[activePlayerIndex].isAI ? "ai" : "player";
  cameraMode = "tank";
  cameraHoldFrames = 0;
  turnResolving = false;
  if (activePlayerIndex === 0) turnNumber++;
  fuelRemaining[activePlayerIndex] = getTurnFuelMax();
  meltCapacity[activePlayerIndex] = MELT_CAPACITY_MAX;
  activeBeam = null;
  fireInputHeld = false;
  aiTimer = 0;
  wind = randomWind();
  turnBannerTimer = 55;
  gameMessage = players[activePlayerIndex].username + " turn";
}

function updateAI() {
  if (scene !== "game" || isIntroCinematicActive() || !getActivePlayer().isAI || currentProjectile || turnResolving) return;
  aiTimer++;
  if (aiTimer < AI_THINK_FRAMES) return;

  const activeTank = getActiveTank();
  moveAITank();
  const shot = chooseAIShot();
  const tuning = getAIDifficultyTuning();
  playerAngles[activePlayerIndex] = constrain(shot.angle + random(-tuning.angleNoise, tuning.angleNoise), 5, 175);
  playerPowers[activePlayerIndex] = constrain(shot.power + random(-tuning.powerNoise, tuning.powerNoise), 20, 100);
  selectedWeaponIndexes[activePlayerIndex] = shot.weaponIndex;
  const weapon = getActiveLoadout()[selectedWeaponIndexes[activePlayerIndex]] || getActiveLoadout()[0];
  if (weapon.id === "rail_slug") fireRailSlug(activeTank, playerAngles[activePlayerIndex], weapon);
  else fireProjectile(activeTank, playerAngles[activePlayerIndex], playerPowers[activePlayerIndex], weapon);
}

function getAIDifficultyTuning() {
  if (matchSettings.difficulty === "easy") {
    return {
      coarseSamples: 14,
      refineRounds: 0,
      refineSamples: 0,
      angleNoise: 11,
      powerNoise: 14,
      weaponJitter: 0.6,
      situationalWeapons: false,
      considerWindFully: false,
      maxSimSteps: 220
    };
  }
  if (matchSettings.difficulty === "hard") {
    return {
      coarseSamples: 48,
      refineRounds: 3,
      refineSamples: 26,
      angleNoise: 1.2,
      powerNoise: 1.8,
      weaponJitter: 0,
      situationalWeapons: true,
      considerWindFully: true,
      maxSimSteps: 320
    };
  }
  return {
    coarseSamples: 28,
    refineRounds: 2,
    refineSamples: 14,
    angleNoise: 3.6,
    powerNoise: 4.8,
    weaponJitter: 0.18,
    situationalWeapons: true,
    considerWindFully: true,
    maxSimSteps: 260
  };
}

function chooseAIShot() {
  const activeTank = getActiveTank();
  const targetTank = getOpponentTank();
  const loadout = getActiveLoadout();
  const tuning = getAIDifficultyTuning();
  const targetLeft = targetTank.sprite.x < activeTank.sprite.x;
  const weaponOrder = orderWeaponsForAI(loadout, activeTank, targetTank, tuning);
  let bestShot = null;

  for (const weaponEntry of weaponOrder) {
    const weapon = weaponEntry.weapon;
    const weaponIndex = weaponEntry.index;
    if (!weapon || weapon.id === "melt_laser") continue;

    const ballisticGuess = estimateBallisticShot(activeTank, targetTank, weapon, tuning);
    let weaponBest = null;

    for (let i = 0; i < tuning.coarseSamples; i++) {
      const useGuess = i < max(2, tuning.coarseSamples * 0.4);
      const angle = useGuess
        ? constrain(ballisticGuess.angle + random(-22, 22), targetLeft ? 92 : 8, targetLeft ? 172 : 88)
        : random(targetLeft ? 95 : 8, targetLeft ? 172 : 85);
      const power = useGuess
        ? constrain(ballisticGuess.power + random(-14, 14), 22, 100)
        : random(28, 100);
      const result = simulateAIShot(activeTank, targetTank, weapon, angle, power, tuning);
      const score = scoreAIShot(result, weapon, activeTank, targetTank) + weaponEntry.bonus;
      if (!weaponBest || score > weaponBest.score) weaponBest = { angle, power, score, weaponIndex };
    }

    for (let round = 0; round < tuning.refineRounds; round++) {
      if (!weaponBest) break;
      const angleSpread = 6 / (round + 1);
      const powerSpread = 8 / (round + 1);
      for (let i = 0; i < tuning.refineSamples; i++) {
        const angle = constrain(weaponBest.angle + random(-angleSpread, angleSpread), targetLeft ? 92 : 8, targetLeft ? 172 : 88);
        const power = constrain(weaponBest.power + random(-powerSpread, powerSpread), 20, 100);
        const result = simulateAIShot(activeTank, targetTank, weapon, angle, power, tuning);
        const score = scoreAIShot(result, weapon, activeTank, targetTank) + weaponEntry.bonus;
        if (score > weaponBest.score) weaponBest = { angle, power, score, weaponIndex };
      }
    }

    if (weaponBest && (!bestShot || weaponBest.score > bestShot.score)) bestShot = weaponBest;
  }

  if (bestShot) return bestShot;
  return {
    angle: targetLeft ? 136 : 44,
    power: 68,
    weaponIndex: 0,
    score: 0
  };
}

function orderWeaponsForAI(loadout, activeTank, targetTank, tuning) {
  const entries = [];
  for (let i = 0; i < loadout.length; i++) {
    const weapon = loadout[i];
    if (!weapon) continue;
    entries.push({ weapon, index: i, bonus: situationalWeaponBonus(weapon, activeTank, targetTank, tuning) });
  }
  if (tuning.weaponJitter > 0) {
    for (const entry of entries) entry.bonus += random(-1, 1) * 60 * tuning.weaponJitter;
  }
  // On Easy, the AI sometimes picks a weapon arbitrarily — limit it to evaluating only one or two weapons.
  if (matchSettings.difficulty === "easy" && entries.length > 1 && random() < 0.55) {
    return [entries[floor(random(entries.length))]];
  }
  return entries;
}

function situationalWeaponBonus(weapon, activeTank, targetTank, tuning) {
  if (!tuning.situationalWeapons) return 0;
  const dx = targetTank.sprite.x - activeTank.sprite.x;
  const dy = targetTank.sprite.y - activeTank.sprite.y;
  const horizontalDistance = abs(dx);
  const ridgeHeight = estimateRidgeBetween(activeTank.sprite.x, targetTank.sprite.x, activeTank.sprite.y);
  const targetHealth = targetTank.health || MAX_HEALTH;
  let bonus = 0;

  if (weapon.id === "rail_slug") {
    if (ridgeHeight < 18) bonus += 25;
    if (horizontalDistance > 600) bonus += 10;
    if (ridgeHeight > 40) bonus -= 35;
  }
  if (weapon.id === "needle_shot") {
    if (ridgeHeight < 30) bonus += 14;
    if (horizontalDistance > 700) bonus += 6;
  }
  if (weapon.id === "heavy_bomb") {
    if (ridgeHeight > 30) bonus += 18;
    if (targetHealth < 45) bonus += 10;
  }
  if (weapon.id === "storm_mortar") {
    if (ridgeHeight > 40) bonus += 26;
    if (horizontalDistance < 350) bonus -= 6;
  }
  if (weapon.id === "flare_round") {
    if (targetHealth < 22) bonus += 14;
    if (horizontalDistance > 500) bonus += 4;
  }
  if (weapon.id === "wind_cutter") {
    if (abs(wind) >= 6) bonus += 16;
  }
  if (weapon.id === "cluster_burst") {
    if (horizontalDistance < 500 && dy < -20) bonus += 8;
  }
  if (weapon.id === "basic_shell") {
    if (horizontalDistance < 500 && ridgeHeight < 28) bonus += 4;
  }
  return bonus;
}

function estimateRidgeBetween(startX, endX, originY) {
  const samples = 9;
  let highest = 0;
  for (let i = 1; i < samples; i++) {
    const x = lerp(startX, endX, i / samples);
    const surfaceY = findSurfaceY(x);
    const above = originY - surfaceY;
    if (above > highest) highest = above;
  }
  return highest;
}

function estimateBallisticShot(activeTank, targetTank, weapon, tuning) {
  const dx = targetTank.sprite.x - activeTank.sprite.x;
  const dy = targetTank.sprite.y - activeTank.sprite.y;
  const targetLeft = dx < 0;
  const horizontalDistance = abs(dx);

  // Higher arc when there's terrain between, lower when there isn't
  const ridgeHeight = estimateRidgeBetween(activeTank.sprite.x, targetTank.sprite.x, activeTank.sprite.y);
  const arcLean = constrain(map(ridgeHeight, 0, 90, 36, 64), 30, 72);
  const idealAngle = targetLeft ? 180 - arcLean : arcLean;

  // Crude power estimate based on distance, weapon speed, and arc
  const speedFactor = weapon.speedMultiplier || 1;
  const arcBoost = weapon.arcBoost || 1;
  let estimatedPower = constrain(map(horizontalDistance, 200, 1000, 38, 96), 28, 100) / (speedFactor * arcBoost);
  if (dy < -40) estimatedPower += 6; // target is higher
  if (dy > 40) estimatedPower -= 4;   // target is lower

  // Account for wind (positive wind pushes right)
  if (tuning && tuning.considerWindFully) {
    const windResistance = weapon.windResistance || 1;
    const windPush = wind * windResistance * 1.2;
    estimatedPower += targetLeft ? windPush * -0.6 : windPush * 0.6;
  }

  return {
    angle: constrain(idealAngle, targetLeft ? 95 : 8, targetLeft ? 172 : 85),
    power: constrain(estimatedPower, 28, 100)
  };
}

function simulateAIShot(activeTank, targetTank, weapon, angle, power, tuning) {
  if (weapon.id === "rail_slug") {
    const muzzle = getMuzzlePosition(activeTank, angle);
    const result = traceRailSlug(muzzle.x, muzzle.y, angle, RAIL_SLUG_RANGE, activeTank.playerIndex);
    return { x: result.x, y: result.y, directHit: !!result.hitTank, hitTerrain: !result.hitTank, steps: 1 };
  }
  const muzzle = getMuzzlePosition(activeTank, angle);
  const speed = power * 0.16 * weapon.speedMultiplier;
  let x = muzzle.x;
  let y = muzzle.y;
  let vx = cos(angle) * speed;
  let vy = -sin(angle) * speed * (weapon.arcBoost || 1);
  const windResistance = weapon.windResistance || 1;
  const maxSteps = (tuning && tuning.maxSimSteps) || 240;

  for (let step = 0; step < maxSteps; step++) {
    vy += GRAVITY;
    vx += wind * WIND_FORCE * windResistance;
    x += vx;
    y += vy;
    if (projectileHitsTank(x, y, targetTank)) return { x, y, directHit: true, hitTerrain: false, steps: step };
    if (x < 0 || x > WORLD_WIDTH || y > WORLD_HEIGHT || isSolidWorld(x, y)) {
      return { x, y, directHit: false, hitTerrain: true, steps: step };
    }
  }
  return { x, y, directHit: false, hitTerrain: false, steps: maxSteps };
}

function scoreAIShot(result, weapon, activeTank, targetTank) {
  const targetDistance = distanceToTankBounds(result.x, result.y, targetTank);
  const selfDistance = distanceToTankBounds(result.x, result.y, activeTank);
  const splashDamage = targetDistance <= weapon.radius ? weapon.damage * (1 - targetDistance / weapon.radius) : 0;
  const selfRisk = selfDistance <= weapon.radius ? weapon.damage * (1 - selfDistance / weapon.radius) : 0;
  const directBonus = result.directHit ? weapon.damage * 2.8 : 0;

  // Killing-blow bonus — if the projected damage would finish the target, push score way up.
  const projectedDamage = (result.directHit ? weapon.damage : 0) + splashDamage;
  const killBonus = projectedDamage >= targetTank.health ? 80 : 0;

  // Terrain-carving value: weapons that dig benefit slightly more if they land near the target.
  const terrainBaseBonus = weapon.id === "heavy_bomb" ? 8 : weapon.id === "flare_round" ? 5 : weapon.id === "storm_mortar" ? 4 : 0;
  const terrainProximity = result.hitTerrain && targetDistance < weapon.radius * 2.6 ? terrainBaseBonus : 0;

  // Don't waste shots flying off the world.
  const offWorldPenalty = !result.hitTerrain && !result.directHit ? 18 : 0;

  return directBonus + killBonus + splashDamage * 3.4 + terrainProximity - targetDistance * 0.42 - selfRisk * 3.1 - offWorldPenalty;
}

function updatePlayerMovement() {
  if (isIntroCinematicActive() || getActivePlayer().isAI || currentProjectile || turnResolving) return;
  let moveDirection = 0;
  if (keyIsDown(65) || keyIsDown(LEFT_ARROW)) moveDirection--;
  if (keyIsDown(68) || keyIsDown(RIGHT_ARROW)) moveDirection++;
  if (moveDirection !== 0) {
    moveActiveTankWithFuel(moveDirection * TANK_MOVE_SPEED);
  }
  updateHeldPowerInput();
}

function updateHeldPowerInput() {
  if (activeBeam) return;
  let powerDirection = 0;
  if (keyIsDown(87) || keyIsDown(UP_ARROW)) powerDirection++;
  if (keyIsDown(83) || keyIsDown(DOWN_ARROW)) powerDirection--;
  if (powerDirection !== 0) {
    playerPowers[activePlayerIndex] = constrain(playerPowers[activePlayerIndex] + powerDirection * POWER_ADJUST_PER_FRAME, 20, 100);
  }
}

function moveActiveTankWithFuel(dx) {
  if (fuelRemaining[activePlayerIndex] <= 0) return;
  const amount = min(abs(dx), fuelRemaining[activePlayerIndex] / FUEL_PER_PIXEL);
  if (amount <= 0) return;
  getActiveTank().move(amount * Math.sign(dx));
  fuelRemaining[activePlayerIndex] = max(0, fuelRemaining[activePlayerIndex] - amount * FUEL_PER_PIXEL);
}

function moveAITank() {
  const activeTank = getActiveTank();
  const targetTank = getOpponentTank();
  if (!activeTank || !targetTank || fuelRemaining[activePlayerIndex] <= 0) return;
  const distanceToTarget = abs(activeTank.sprite.x - targetTank.sprite.x);
  let direction = 0;
  if (distanceToTarget < 520) direction = activeTank.sprite.x < targetTank.sprite.x ? -1 : 1;
  else if (distanceToTarget > 850) direction = activeTank.sprite.x < targetTank.sprite.x ? 1 : -1;
  else direction = random() < 0.35 ? (random() < 0.5 ? -1 : 1) : 0;
  if (isMagmaNearTank(activeTank, -44)) direction = 1;
  if (isMagmaNearTank(activeTank, 44)) direction = -1;
  if (direction !== 0) moveActiveTankWithFuel(direction * random(12, 28));
}

function isMagmaNearTank(tank, xOffset) {
  const left = tank.sprite.x + xOffset - 18;
  const right = tank.sprite.x + xOffset + 18;
  const top = tank.sprite.y - 10;
  const bottom = tank.sprite.y + 34;
  for (const particle of terrainParticles) {
    if (particle.material === MAT_MAGMA && particle.x >= left && particle.x <= right && particle.y >= top && particle.y <= bottom) return true;
  }
  for (const chunk of terrainChunks) {
    if (chunk.material === MAT_MAGMA && chunk.x >= left && chunk.x <= right && chunk.y >= top && chunk.y <= bottom) return true;
  }
  return false;
}

function drawAimLine() {
  if (isIntroCinematicActive() || currentProjectile || turnResolving || scene !== "game") return;
  const tank = getActiveTank();
  const angle = playerAngles[activePlayerIndex];
  const power = playerPowers[activePlayerIndex];
  const weapon = getActiveLoadout()[selectedWeaponIndexes[activePlayerIndex]] || getActiveLoadout()[0];
  const muzzle = getMuzzlePosition(tank, angle);
  if (weapon.id === "melt_laser") {
    drawBeamAimLine(muzzle.x, muzzle.y, angle, MELT_BEAM_RANGE, color(255, 96, 36), color(255, 210, 120));
    return;
  }
  if (weapon.id === "rail_slug") {
    drawBeamAimLine(muzzle.x, muzzle.y, angle, RAIL_SLUG_RANGE, color(80, 240, 255), color(230, 255, 255));
    return;
  }
  drawProjectedShotPath(muzzle.x, muzzle.y, angle, power, weapon);
}

function drawBeamAimLine(startX, startY, angle, range, beamColor, endColor) {
  const weapon = getSelectedActiveWeapon();
  const beam = weapon && weapon.id === "rail_slug" ?
    traceRailSlug(startX, startY, angle, range, activePlayerIndex) :
    traceBeam(startX, startY, angle, range);
  stroke(red(beamColor), green(beamColor), blue(beamColor), 135);
  strokeWeight(4);
  line(startX, startY, beam.x, beam.y);
  stroke(255, 230, 160, 180);
  strokeWeight(1.5);
  line(startX, startY, beam.x, beam.y);
  noStroke();
  fill(red(beamColor), green(beamColor), blue(beamColor), 170);
  for (let d = 22; d < dist(startX, startY, beam.x, beam.y); d += 32) {
    circle(startX + cos(angle) * d, startY - sin(angle) * d, 5);
  }
  fill(red(endColor), green(endColor), blue(endColor), 210);
  circle(beam.x, beam.y, 12);
}

function drawProjectedShotPath(startX, startY, angle, power, weapon) {
  const speed = power * 0.16 * weapon.speedMultiplier;
  const steps = getProjectionLengthForDifficulty();
  let x = startX;
  let y = startY;
  let vx = cos(angle) * speed;
  let vy = -sin(angle) * speed * (weapon.arcBoost || 1);
  const windResistance = weapon.windResistance || 1;

  noStroke();
  fill(255, 240, 166, matchSettings.difficulty === "hard" ? 110 : 145);
  for (let step = 0; step < steps; step++) {
    vy += GRAVITY;
    vx += wind * WIND_FORCE * windResistance;
    x += vx;
    y += vy;
    if (step % 4 === 0) {
      const dotSize = map(step, 0, steps, 8, 3);
      circle(x, y, dotSize);
    }
    if (x < 0 || x > WORLD_WIDTH || y > WORLD_HEIGHT || isSolidWorld(x, y)) break;
  }
}

function getProjectionLengthForDifficulty() {
  return DIFFICULTIES[matchSettings.difficulty].projectionSteps;
}

function drawUI() {
  if (tanks.length < 2 || !players[activePlayerIndex]) return;
  const loadout = getActiveLoadout();
  const weapon = loadout[selectedWeaponIndexes[activePlayerIndex]] || loadout[0];
  if (!weapon) return;
  const turnPlate = getTurnPlateRect();
  drawHealthBar(18, 16, 330, tanks[0], players[0].themeColor, false);
  drawHealthBar(width - 348, 16, 330, tanks[1], players[1].themeColor, true);
  drawTurnPlate(turnPlate.x, turnPlate.y, turnPlate.w, turnPlate.h);
  drawResourceBars(20, height - 120, 366);
  drawBattleStatsPanel(20, height - 80, 366, 60);
  drawWeaponHudPanel(402, height - 102, 538, 82, weapon);
}

function getTurnPlateRect() {
  return { x: width / 2 - 110, y: 22, w: 220, h: 66 };
}

function drawGameHudPanel(x, y, w, h, selected = false) {
  fill(5, 12, 23, 185);
  noStroke();
  rect(x + 3, y + 4, w, h, 8);
  fill(6, 13, 25, 205);
  rect(x, y, w, h, 8);
  stroke(202, 151, 86, selected ? 205 : 125);
  strokeWeight(1.4);
  noFill();
  rect(x, y, w, h, 8);
  if (selected) {
    stroke(255, 232, 160, 72);
    line(x + 16, y + h - 9, x + w - 16, y + h - 9);
  }
}

function drawTurnPlate(x, y, w, h) {
  drawGameHudPanel(x, y, w, h, true);
  const star = uiImages.loadoutStar || uiImages.starGold;
  if (star && star.width > 0) {
    tint(226, 185, 112, 225);
    imageMode(CENTER);
    image(star, x + w / 2, y + 11, 23, 23);
    imageMode(CORNER);
    noTint();
  }
  fill(255, 218, 132);
  textAlign(CENTER, CENTER);
  textFont("Georgia");
  drawCenteredFittedText(players[activePlayerIndex].username + " turn", x + w / 2, y + h / 2 + 10, w - 24, 20, 16);
}

function drawResourceBars(x, y, w) {
  if (!players[activePlayerIndex]) return;
  const fuelWidth = w - 112;
  drawGameHudPanel(x, y, w, 34, false);
  fill(246, 213, 148);
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(14);
  text("FUEL", x + 18, y + 17);
  drawMeterBar(x + 86, y + 11, fuelWidth, 12, fuelRemaining[activePlayerIndex] / getTurnFuelMax(), color(255, 199, 92));

  const weapon = getActiveLoadout()[selectedWeaponIndexes[activePlayerIndex]] || getActiveLoadout()[0];
  if (!weapon) return;
  if (weapon.id === "melt_laser") {
    fill(255, 154, 94);
    textSize(12);
    text("BEAM", x + w - 82, y + 17);
    drawMeterBar(x + w - 38, y + 11, 30, 12, meltCapacity[activePlayerIndex] / MELT_CAPACITY_MAX, color(255, 88, 32));
  }
}

function drawMeterBar(x, y, w, h, ratio, barColor) {
  fill(14, 18, 26, 230);
  stroke(226, 185, 112, 100);
  strokeWeight(1);
  rect(x, y, w, h, 4);
  noStroke();
  fill(barColor);
  rect(x + 2, y + 2, max(0, (w - 4) * constrain(ratio, 0, 1)), h - 4, 3);
}

function drawBattleStatsPanel(x, y, w, h) {
  drawGameHudPanel(x, y, w, h, false);
  const score = matchStats.playerRoundWins[0] + " - " + matchStats.playerRoundWins[1];
  drawHudMetric(x + 22, y + 19, "Turn", turnNumber);
  drawHudMetric(x + 137, y + 19, "Round", matchStats.roundNumber || 1);
  drawHudMetric(x + 256, y + 19, "Score", score);
  drawHudMetric(x + 22, y + 44, "Arm", round(playerAngles[activePlayerIndex]) + " deg");
  drawHudMetric(x + 150, y + 44, "Power", round(playerPowers[activePlayerIndex]));
  drawHudMetric(x + 268, y + 44, "Wind", windLabel());
}

function drawHudMetric(x, y, label, value) {
  fill(226, 185, 112);
  textAlign(LEFT, CENTER);
  textFont("Georgia");
  textSize(12);
  text(label, x, y);
  fill(246, 230, 196);
  textSize(15);
  text(String(value), x + 48, y);
}

function drawMoveHintPanel(x, y, w, h) {
  drawGameHudPanel(x, y, w, h, false);
  textFont("Georgia");
  textAlign(CENTER, CENTER);
  drawKeyCap("A", x + 48, y + 25, 25, 22);
  fill(246, 230, 196);
  textSize(18);
  text("/", x + 70, y + 25);
  drawKeyCap("D", x + 92, y + 25, 25, 22);
  drawKeyCap("<", x + 47, y + 54, 25, 22);
  fill(246, 230, 196);
  textSize(13);
  text("or", x + 70, y + 54);
  drawKeyCap(">", x + 93, y + 54, 25, 22);
}

function drawWeaponHudPanel(x, y, w, h, weapon) {
  drawGameHudPanel(x, y, w, h, false);
  drawProjectileIcon(x + 34, y + 37);
  fill(246, 230, 196);
  textFont("Georgia");
  textAlign(LEFT, CENTER);
  textSize(16);
  text("Weapon: " + weapon.name, x + 70, y + 24);
  fill(226, 185, 112);
  textAlign(CENTER, CENTER);
  textSize(11);
  text("Damage", x + w - 100, y + 20);
  text("Radius", x + w - 34, y + 20);
  fill(246, 230, 196);
  textSize(18);
  text(weapon.damage, x + w - 100, y + 45);
  text(weapon.radius, x + w - 34, y + 45);
  fill(220, 210, 196);
  textAlign(LEFT, TOP);
  textSize(10);
  drawHudWrappedText(weapon.description, x + 70, y + 43, w - 224, 2, 12);
}

function drawHudWrappedText(value, x, y, maxWidth, maxLines, lineHeight) {
  const words = String(value).split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? line + " " + word : word;
    if (textWidth(candidate) <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length > maxLines) lines.length = maxLines;
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    while (lines[maxLines - 1].length > 3 && textWidth(lines[maxLines - 1] + "...") > maxWidth) {
      lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1);
    }
    lines[maxLines - 1] += "...";
  }
  for (let i = 0; i < lines.length; i++) text(lines[i], x, y + i * lineHeight);
}

function drawHealthBar(x, y, w, tank, barColor, alignRight) {
  if (!tank || !players[tank.playerIndex]) return;
  drawGameHudPanel(x, y, w, 48, tank.playerIndex === activePlayerIndex);
  fill(246, 230, 196);
  textFont("Georgia");
  textAlign(LEFT, CENTER);
  textSize(16);
  text(players[tank.playerIndex].username, x + 18, y + 25);
  const barX = alignRight ? x + 188 : x + 134;
  const barW = alignRight ? 82 : 122;
  drawMeterBar(barX, y + 17, barW, 16, tank.health / MAX_HEALTH, barColor);
  fill(246, 213, 148);
  textAlign(RIGHT, CENTER);
  textSize(16);
  text(tank.health + "%", x + w - 18, y + 25);
}

function drawTankDetails(tank) {
  if (tank.destroyed) return;
  const angle = playerAngles[tank.playerIndex];
  const x = tank.sprite.x;
  const y = tank.sprite.y;
  const theme = players[tank.playerIndex].tankTheme;
  // Use body-only image during gameplay so the rotating barrel doesn't double up
  // with the cannon baked into the "full" sprite. Fall back to the full sprite,
  // then to the original shape rendering.
  const bodyImage = tankBodyImages[theme] || tankImages[theme];
  const barrelImage = tankBarrelImages[theme];
  const hasBody = bodyImage && bodyImage.width > 0;
  const usingBodyOnly = hasBody && bodyImage === tankBodyImages[theme];

  push();
  translate(x, y);
  rotate(tank.bodyAngle);
  imageMode(CENTER);
  if (hasBody) {
    image(bodyImage, 0, 0, bodyImage.width * TANK_DRAW_SCALE, bodyImage.height * TANK_DRAW_SCALE);
  } else {
    fill(players[tank.playerIndex].themeColor);
    rectMode(CENTER);
    rect(0, 0, TANK_WIDTH, TANK_HEIGHT, 4);
    fill(32, 36, 42);
    ellipse(-15, 15, 13, 13);
    ellipse(15, 15, 13, 13);
  }
  pop();

  // Only overlay a separate rotating barrel when the body image is the
  // turretless body (otherwise the full sprite already has a cannon).
  if (usingBodyOnly && barrelImage && barrelImage.width > 0) {
    const barrelScale = 0.52;
    const barrelW = barrelImage.width * barrelScale;
    const barrelH = barrelImage.height * barrelScale;
    push();
    translate(x, y - 7);
    rotate(-angle + 90);
    imageMode(CENTER);
    // Source image points up with the muzzle at the top, so offset by
    // half the height to pivot around the base of the barrel.
    image(barrelImage, 0, -barrelH / 2 + 2, barrelW, barrelH);
    pop();
  } else if (!hasBody) {
    const muzzle = getMuzzlePosition(tank, angle);
    push();
    translate(x, y - 11);
    stroke(38, 42, 48);
    strokeWeight(7);
    line(0, 0, muzzle.x - x, muzzle.y - (y - 11));
    stroke(210, 218, 226);
    strokeWeight(3);
    line(0, 0, muzzle.x - x, muzzle.y - (y - 11));
    noStroke();
    pop();
  }

  noStroke();
  fill(255);
  textAlign(CENTER, BOTTOM);
  textSize(14);
  text(players[tank.playerIndex].username, x, y - 32);
  imageMode(CORNER);
  rectMode(CORNER);
}

function drawProjectileSprite() {
  if (!currentProjectile || !currentProjectile.sprite) return;
  const px = currentProjectile.sprite.x;
  const py = currentProjectile.sprite.y;
  // tank_bulletFly.png is a long horizontal shell (muzzle at +x). Rotate it to
  // align with the velocity vector. Fall back to the small bullet image, then
  // to a simple shape if nothing loaded.
  const flyImage = projectileImages.shell;
  const smallImage = projectileImages.small;
  const heading = atan2(currentProjectile.vy, currentProjectile.vx);
  if (flyImage && flyImage.width > 0) {
    push();
    translate(px, py);
    rotate(heading);
    imageMode(CENTER);
    image(flyImage, 0, 0, flyImage.width * 0.55, flyImage.height * 0.55);
    pop();
  } else if (smallImage && smallImage.width > 0) {
    push();
    translate(px, py);
    rotate(heading);
    imageMode(CENTER);
    image(smallImage, 0, 0, smallImage.width * 0.9, smallImage.height * 0.9);
    pop();
  } else {
    noStroke();
    fill(245, 221, 99);
    circle(px, py, 12);
    stroke(74, 54, 25);
    strokeWeight(1.5);
    noFill();
    circle(px, py, 12);
    noStroke();
  }
  imageMode(CORNER);
}

function drawFocusMarker() {
  const targetX = getActiveTank() ? getActiveTank().sprite.x : focusMarkerX;
  focusMarkerX = lerp(focusMarkerX, targetX, 0.08);
  noFill();
  stroke(255, 218, 132, 80);
  strokeWeight(2);
  const y = getActiveTank() ? getActiveTank().sprite.y - 24 : findSurfaceY(focusMarkerX) - 45;
  circle(focusMarkerX, y, 86);
}

function drawTurnBanner() {
  if (turnBannerTimer <= 0) return;
  if (isIntroCinematicActive()) return;
  turnBannerTimer--;
  const plate = getTurnPlateRect();
  noFill();
  stroke(255, 218, 132, map(turnBannerTimer, 0, 55, 0, 120));
  strokeWeight(2);
  rect(plate.x, plate.y, plate.w, plate.h, 8);
}

function getMuzzlePosition(tank, angle) {
  return {
    x: tank.sprite.x + cos(angle) * 38,
    y: tank.sprite.y - 9 - sin(angle) * 38
  };
}

function drawTerrain() {
  if (!terrainBuffer) return;
  drawTerrainView(cameraX, cameraY, cameraZoom);
}

function setRenderCamera(viewX, viewY, zoom) {
  renderCameraX = viewX;
  renderCameraY = viewY;
  renderCameraZoom = zoom;
}

function drawTerrainView(viewX, viewY, zoom) {
  if (!terrainBuffer) return;
  const viewWidth = width / zoom;
  const viewHeight = height / zoom;
  image(terrainBuffer, viewX, viewY, viewWidth, viewHeight, viewX, viewY, viewWidth, viewHeight);
}

function drawWideBattlefieldBackground() {
  if (!terrainBuffer) return;
  const zoom = CAMERA_RESULT_ZOOM;
  const viewWidth = width / zoom;
  const viewHeight = height / zoom;
  const centerX = WORLD_WIDTH / 2;
  const viewX = constrain(centerX - viewWidth / 2, 0, max(0, WORLD_WIDTH - viewWidth));
  const viewY = constrain(170, 0, max(0, WORLD_HEIGHT - viewHeight));
  setRenderCamera(viewX, viewY, zoom);
  push();
  scale(zoom);
  translate(-viewX, -viewY);
  drawTerrainView(viewX, viewY, zoom);
  drawTerrainChunks();
  drawTerrainParticles();
  pop();
}

function drawExplosionEffects() {
  for (const explosion of explosions) explosion.draw();
}

function updateExplosions() {
  for (let i = explosions.length - 1; i >= 0; i--) {
    explosions[i].update();
    if (explosions[i].finished) explosions.splice(i, 1);
  }
}

function initializeTerrainEngine() {
  terrainBuffer = createGraphics(WORLD_WIDTH, WORLD_HEIGHT);
  terrainBuffer.noStroke();
  terrainGrid = [];
  for (let row = 0; row < GRID_ROWS; row++) terrainGrid[row] = new Uint8Array(GRID_COLS);
}

function generateTerrainGrid() {
  if (!terrainBuffer) initializeTerrainEngine();
  terrainStaticCount = 0;
  terrainParticles = [];
  terrainChunks = [];
  terrainScanCol = 0;
  terrainBuffer.clear();

  for (let row = 0; row < GRID_ROWS; row++) terrainGrid[row].fill(MAT_EMPTY);

  const selectedMap = getSelectedMap();
  const mapProfile = MAP_TERRAIN_PROFILES[selectedMap.id] || MAP_TERRAIN_PROFILES.sky_ridge;
  const sizeProfile = getMapSizeProfile();
  for (let col = 0; col < GRID_COLS; col++) {
    const n1 = noise(col * 0.018);
    const n2 = noise(col * 0.07 + 100);
    const ridge = mapProfile.ridgeFn(col, sizeProfile.ridgeScale, n1, n2);
    const base = mapProfile.baseHeight + sizeProfile.baseYOffset;
    const surfaceRow = floor((base + ridge) / CELL_SIZE);

    for (let row = surfaceRow; row < GRID_ROWS; row++) {
      let material = MAT_STONE;
      if (row < surfaceRow + 2) material = mapProfile.surfaceMaterial;
      else if (row < surfaceRow + mapProfile.dirtDepth) material = MAT_DIRT;
      terrainGrid[row][col] = material;
      terrainStaticCount++;
      paintTerrainCell(col, row, material);
    }
  }

  const spawnXs = [WORLD_WIDTH * sizeProfile.spawnLeft, WORLD_WIDTH * sizeProfile.spawnRight];
  addMapFeatures(mapProfile, sizeProfile, spawnXs);
  carveProceduralCaves();
  ensureSpawnPlatform(spawnXs[0]);
  ensureSpawnPlatform(spawnXs[1]);
}

const SPAWN_EXCLUSION_RADIUS = 95;

function isInsideSpawnZone(worldX, spawnXs) {
  for (const sx of spawnXs) {
    if (abs(worldX - sx) <= SPAWN_EXCLUSION_RADIUS) return true;
  }
  return false;
}

function addMapFeatures(mapProfile, sizeProfile, spawnXs) {
  const featureCount = round(6 * sizeProfile.featureDensity);
  if (mapProfile.extraFeature === "icecaps") {
    // Rounded snow caps on hilltops - low and gentle, tanks can drive over them.
    let attempts = 0;
    for (let i = 0; i < featureCount && attempts < featureCount * 6; attempts++) {
      const baseX = random(WORLD_WIDTH * 0.12, WORLD_WIDTH * 0.88);
      if (isInsideSpawnZone(baseX, spawnXs)) continue;
      i++;
      const capRadius = floor(random(14, 26));
      const surfaceY = findSurfaceY(baseX);
      const centerCol = worldToGridX(baseX);
      const surfaceRow = worldToGridY(surfaceY);
      const gridRadius = ceil(capRadius / CELL_SIZE);
      for (let dy = -gridRadius; dy <= 0; dy++) {
        for (let dx = -gridRadius; dx <= gridRadius; dx++) {
          // Wide-and-low ellipse so the cap stays drivable.
          if (dx * dx + dy * dy * 3 > gridRadius * gridRadius) continue;
          const col = centerCol + dx;
          const row = surfaceRow + dy;
          if (!isGridInside(col, row)) continue;
          if (terrainGrid[row][col] === MAT_EMPTY) terrainStaticCount++;
          terrainGrid[row][col] = MAT_GRASS;
          paintTerrainCell(col, row, MAT_GRASS);
        }
      }
    }
  } else if (mapProfile.extraFeature === "dunes") {
    // Soft sand mounds on top of the surface, easy to dig through.
    let attempts = 0;
    for (let i = 0; i < featureCount && attempts < featureCount * 6; attempts++) {
      const baseX = random(WORLD_WIDTH * 0.1, WORLD_WIDTH * 0.9);
      if (isInsideSpawnZone(baseX, spawnXs)) continue;
      i++;
      const moundRadius = floor(random(28, 64));
      const surfaceY = findSurfaceY(baseX);
      const centerCol = worldToGridX(baseX);
      const surfaceRow = worldToGridY(surfaceY);
      const gridRadius = ceil(moundRadius / CELL_SIZE);
      for (let dy = -gridRadius; dy <= 0; dy++) {
        for (let dx = -gridRadius; dx <= gridRadius; dx++) {
          if (dx * dx + dy * dy * 4 > gridRadius * gridRadius) continue;
          const col = centerCol + dx;
          const row = surfaceRow + dy;
          if (!isGridInside(col, row)) continue;
          if (terrainGrid[row][col] === MAT_EMPTY) terrainStaticCount++;
          terrainGrid[row][col] = MAT_DIRT;
          paintTerrainCell(col, row, MAT_DIRT);
        }
      }
    }
  } else if (mapProfile.extraFeature === "boulders") {
    // Round grass-tipped boulders scattered across the ridges.
    let attempts = 0;
    for (let i = 0; i < featureCount && attempts < featureCount * 6; attempts++) {
      const baseX = random(WORLD_WIDTH * 0.1, WORLD_WIDTH * 0.9);
      if (isInsideSpawnZone(baseX, spawnXs)) continue;
      i++;
      const boulderRadius = floor(random(12, 24));
      const surfaceY = findSurfaceY(baseX) - boulderRadius * 0.3;
      const centerCol = worldToGridX(baseX);
      const centerRow = worldToGridY(surfaceY);
      const gridRadius = ceil(boulderRadius / CELL_SIZE);
      for (let dy = -gridRadius; dy <= gridRadius; dy++) {
        for (let dx = -gridRadius; dx <= gridRadius; dx++) {
          if (dx * dx + dy * dy > gridRadius * gridRadius) continue;
          const col = centerCol + dx;
          const row = centerRow + dy;
          if (!isGridInside(col, row)) continue;
          const material = dy <= -gridRadius * 0.55 ? MAT_GRASS : MAT_STONE;
          if (terrainGrid[row][col] === MAT_EMPTY) terrainStaticCount++;
          terrainGrid[row][col] = material;
          paintTerrainCell(col, row, material);
        }
      }
    }
  }
}

function carveProceduralCaves() {
  const sizeProfile = getMapSizeProfile();
  const mapProfile = MAP_TERRAIN_PROFILES[getSelectedMap().id] || MAP_TERRAIN_PROFILES.sky_ridge;
  const baseCaveCount = round(random(mapProfile.caveMin, mapProfile.caveMax));
  const caveCount = round(baseCaveCount * sizeProfile.caveMultiplier);
  const [yMin, yMax] = mapProfile.caveYBand;
  for (let i = 0; i < caveCount; i++) {
    const cx = floor(random(20, GRID_COLS - 20));
    const cy = floor(random(GRID_ROWS * yMin, GRID_ROWS * yMax));
    const radius = floor(random(4, 9));
    for (let y = -radius; y <= radius; y++) {
      for (let x = -radius; x <= radius; x++) {
        if (x * x + y * y <= radius * radius) clearTerrainCell(cx + x, cy + y);
      }
    }
  }
}

function ensureSpawnPlatform(worldX) {
  const mapProfile = MAP_TERRAIN_PROFILES[getSelectedMap().id] || MAP_TERRAIN_PROFILES.sky_ridge;
  const centerCol = worldToGridX(worldX);
  // Width: ~110px on each side so the tank has visibly flat ground.
  const halfWidth = 18;
  // Find the lowest surface in the platform zone so we flatten everything above it.
  let lowestSurfaceRow = GRID_ROWS;
  for (let col = centerCol - halfWidth; col <= centerCol + halfWidth; col++) {
    if (col < 0 || col >= GRID_COLS) continue;
    for (let row = 0; row < GRID_ROWS; row++) {
      if (terrainGrid[row][col] !== MAT_EMPTY) {
        if (row < lowestSurfaceRow) lowestSurfaceRow = row;
        break;
      }
    }
  }
  if (lowestSurfaceRow >= GRID_ROWS) return;
  const platformTopRow = lowestSurfaceRow;
  // Clear EVERYTHING above the platform line (this removes feature spires / boulders / dunes that intrude into the spawn zone).
  for (let col = centerCol - halfWidth; col <= centerCol + halfWidth; col++) {
    if (col < 0 || col >= GRID_COLS) continue;
    // Soft taper at the edges so the platform blends in rather than ending in a cliff.
    const edgeOffset = max(0, abs(col - centerCol) - (halfWidth - 4));
    const localTop = platformTopRow + edgeOffset;
    for (let row = 0; row < localTop; row++) {
      clearTerrainCell(col, row);
    }
    // Fill platform downwards, using the map's natural surface material on top.
    for (let row = localTop; row <= localTop + 12; row++) {
      if (!isGridInside(col, row)) continue;
      const depth = row - localTop;
      let material;
      if (depth < 2) material = mapProfile.surfaceMaterial;
      else if (depth < 6) material = MAT_DIRT;
      else material = MAT_STONE;
      if (terrainGrid[row][col] === MAT_EMPTY) terrainStaticCount++;
      terrainGrid[row][col] = material;
      paintTerrainCell(col, row, material);
    }
  }
}

function paintTerrainCell(col, row, material) {
  if (!isGridInside(col, row)) return;
  terrainBuffer.noStroke();
  terrainBuffer.fill(getMaterialColor(material, col, row));
  terrainBuffer.rect(col * CELL_SIZE, row * CELL_SIZE, CELL_SIZE, CELL_SIZE);
}

function clearTerrainCell(col, row) {
  if (!isGridInside(col, row) || terrainGrid[row][col] === MAT_EMPTY) return MAT_EMPTY;
  const material = terrainGrid[row][col];
  terrainGrid[row][col] = MAT_EMPTY;
  terrainStaticCount = max(0, terrainStaticCount - 1);
  terrainBuffer.erase();
  terrainBuffer.rect(col * CELL_SIZE, row * CELL_SIZE, CELL_SIZE, CELL_SIZE);
  terrainBuffer.noErase();
  return material;
}

function getMaterialColor(material, col, row) {
  const n = abs((col * 17 ^ row * 31) % 7);
  const mapId = getSelectedMap().id;
  if (material === MAT_DIRT) {
    if (mapId === "dust_valley") {
      if (n > 4) return color(196, 158, 96);
      if (n > 2) return color(214, 178, 116);
      return color(178, 138, 78);
    }
    if (mapId === "frozen_peak") {
      if (n > 4) return color(118, 128, 144);
      if (n > 2) return color(138, 148, 162);
      return color(96, 108, 124);
    }
    if (n > 4) return color(93, 64, 55);
    if (n > 2) return color(109, 76, 65);
    return color(78, 52, 46);
  }
  if (material === MAT_STONE) {
    if (mapId === "frozen_peak") return n > 3 ? color(176, 196, 208) : color(118, 138, 152);
    if (mapId === "dust_valley") return n > 3 ? color(150, 122, 86) : color(118, 96, 70);
    if (n > 4) return color(97, 97, 97);
    if (n > 2) return color(117, 117, 117);
    return color(158, 158, 158);
  }
  if (material === MAT_MAGMA) return n > 2 ? color(183, 28, 28) : color(255, 87, 34);
  if (material === MAT_GRASS) {
    if (mapId === "frozen_peak") {
      // Snowcaps
      if (n > 4) return color(220, 232, 240);
      if (n > 2) return color(238, 246, 252);
      return color(204, 220, 232);
    }
    if (mapId === "dust_valley") {
      // Scrub / dry grass
      if (n > 4) return color(168, 148, 88);
      if (n > 2) return color(196, 174, 102);
      return color(148, 128, 70);
    }
    if (n > 4) return color(46, 125, 50);
    if (n > 2) return color(76, 175, 80);
    return color(56, 142, 60);
  }
  return color(0, 0, 0, 0);
}

function createTerrainExplosion(x, y, radius, outwardForce, options) {
  options = options || {};
  const gridRadius = ceil(radius / CELL_SIZE);
  const centerCol = worldToGridX(x);
  const centerRow = worldToGridY(y);
  const spawnChance = options.weaponId === "heavy_bomb" ? 1.0 : (options.particleSpawnChance ?? (radius > 55 ? 0.28 : 0.72));
  let chunkBudget = getExplosionChunkBudget(options.weaponId, radius);

  for (let rowOffset = -gridRadius; rowOffset <= gridRadius; rowOffset++) {
    for (let colOffset = -gridRadius; colOffset <= gridRadius; colOffset++) {
      if (colOffset * colOffset + rowOffset * rowOffset > gridRadius * gridRadius) continue;
      const col = centerCol + colOffset;
      const row = centerRow + rowOffset;
      if (!isGridInside(col, row)) continue;
      const material = terrainGrid[row][col];
      if (material === MAT_EMPTY) continue;
      if (options.dirtOnly && material === MAT_STONE) continue;

      const removed = clearTerrainCell(col, row);
      if (removed === MAT_EMPTY) continue;
      if (terrainParticles.length >= MAX_TERRAIN_PARTICLES || random() > spawnChance) continue;

      let particleMaterial = removed === MAT_GRASS ? MAT_DIRT : removed;
      let temperature = 0;
      if (options.createMagma || options.weaponId === "heavy_bomb" || options.weaponId === "melt_laser") {
        particleMaterial = MAT_MAGMA;
        temperature = random(180, 600);
      }
      const particleX = col * CELL_SIZE + CELL_SIZE / 2;
      const particleY = row * CELL_SIZE + CELL_SIZE / 2;
      const vyOffset = options.weaponId === "heavy_bomb" ? -random(10, 18) : 0;
      if (chunkBudget > 0 && shouldSpawnTerrainChunk(options.weaponId, radius)) {
        spawnTerrainChunk(particleX, particleY, particleMaterial, x, y, outwardForce, vyOffset);
        chunkBudget--;
      } else {
        spawnTerrainParticle(particleX, particleY, particleMaterial, x, y, outwardForce, temperature, vyOffset);
      }
    }
  }
}

function spawnTerrainParticle(x, y, material, blastX, blastY, outwardForce, temperature, vyOffset = 0) {
  if (terrainParticles.length >= MAX_TERRAIN_PARTICLES) return;
  const dx = x - blastX;
  const dy = y - blastY;
  const forceScale = outwardForce * 0.015;
  terrainParticles.push({
    x: x,
    y: y,
    vx: dx * forceScale + random(-1.2, 1.2),
    vy: dy * forceScale + random(-1.8, 0.8) - 1.5 + vyOffset,
    material: material,
    temperature: temperature || 0,
    idleFrames: 0
  });
}

function getExplosionChunkBudget(weaponId, radius) {
  if (weaponId === "heavy_bomb") return 34;
  if (weaponId === "storm_mortar") return 20;
  if (weaponId === "basic_shell") return radius > 40 ? 14 : 8;
  return 0;
}

function shouldSpawnTerrainChunk(weaponId, radius) {
  if (terrainChunks.length >= MAX_TERRAIN_CHUNKS) return false;
  if (weaponId === "heavy_bomb") return random() < 0.16;
  if (weaponId === "storm_mortar") return random() < 0.1;
  if (weaponId === "basic_shell") return random() < (radius > 40 ? 0.08 : 0.04);
  return false;
}

function spawnTerrainChunk(x, y, material, blastX, blastY, outwardForce, vyOffset = 0) {
  if (terrainChunks.length >= MAX_TERRAIN_CHUNKS) return;
  const dx = x - blastX;
  const dy = y - blastY;
  const forceScale = outwardForce * 0.011;
  terrainChunks.push({
    x: x,
    y: y,
    vx: dx * forceScale + random(-1.5, 1.5),
    vy: dy * forceScale + random(-4.2, -1.4) + vyOffset,
    material: material,
    temperature: material === MAT_MAGMA ? random(220, 520) : 0,
    size: random(10, 18),
    angle: random(360),
    spin: random(-6, 6),
    idleFrames: 0,
    life: 0
  });
}

function updateTerrainPhysics() {
  updateTerrainGravityPass();
  updateTerrainChunks();
  updateTerrainParticles();
}

function updateTerrainChunks() {
  for (let i = terrainChunks.length - 1; i >= 0; i--) {
    const chunk = terrainChunks[i];
    chunk.life++;
    if (chunk.material === MAT_MAGMA) {
      chunk.temperature -= 0.45;
      if (chunk.temperature <= 0) chunk.material = MAT_STONE;
    }
    chunk.vy += 0.24;
    chunk.vx *= 0.986;
    chunk.vy *= 0.992;
    chunk.angle += chunk.spin;
    chunk.spin *= 0.98;

    let nextX = chunk.x + chunk.vx;
    let nextY = chunk.y + chunk.vy;
    if (nextX < chunk.size / 2) {
      nextX = chunk.size / 2;
      chunk.vx *= -0.35;
      chunk.idleFrames += 6;
    }
    if (nextX > WORLD_WIDTH - chunk.size / 2) {
      nextX = WORLD_WIDTH - chunk.size / 2;
      chunk.vx *= -0.35;
      chunk.idleFrames += 6;
    }
    if (nextY > WORLD_HEIGHT - chunk.size / 2) {
      nextY = WORLD_HEIGHT - chunk.size / 2;
      chunk.vy *= -0.18;
      chunk.idleFrames += 10;
    }

    if (chunkCollidesAt(chunk, nextX, nextY)) {
      nextX = chunk.x;
      nextY = chunk.y;
      chunk.vx *= 0.42;
      chunk.vy *= -0.16;
      chunk.spin *= 0.55;
      chunk.idleFrames += 9;
    } else if (abs(chunk.vx) + abs(chunk.vy) < 0.35) {
      chunk.idleFrames++;
    } else {
      chunk.idleFrames = 0;
    }

    chunk.x = nextX;
    chunk.y = nextY;
    if (chunk.idleFrames > 26 || chunk.life > 190) {
      shatterTerrainChunk(chunk);
      terrainChunks.splice(i, 1);
    }
  }
}

function chunkCollidesAt(chunk, x, y) {
  const half = chunk.size / 2;
  return isSolidWorld(x - half * 0.65, y + half) ||
    isSolidWorld(x + half * 0.65, y + half) ||
    isSolidWorld(x, y + half) ||
    isSolidWorld(x - half, y) ||
    isSolidWorld(x + half, y);
}

function shatterTerrainChunk(chunk) {
  const pieces = floor(constrain(chunk.size / 2, 5, 9));
  for (let i = 0; i < pieces; i++) {
    if (terrainParticles.length >= MAX_TERRAIN_PARTICLES) break;
    terrainParticles.push({
      x: chunk.x + random(-chunk.size * 0.35, chunk.size * 0.35),
      y: chunk.y + random(-chunk.size * 0.35, chunk.size * 0.35),
      vx: chunk.vx * 0.35 + random(-1.4, 1.4),
      vy: chunk.vy * 0.2 + random(-2.4, 0.4),
      material: chunk.material,
      temperature: chunk.material === MAT_MAGMA ? max(100, chunk.temperature || random(180, 420)) : 0,
      idleFrames: 0
    });
  }
}

function updateTerrainGravityPass() {
  for (let i = 0; i < TERRAIN_GRAVITY_COLUMNS_PER_FRAME; i++) {
    terrainScanCol = (terrainScanCol + 1) % GRID_COLS;
    const col = terrainScanCol;
    for (let row = GRID_ROWS - 2; row >= 0; row--) {
      const material = terrainGrid[row][col];
      if (material === MAT_EMPTY || terrainGrid[row + 1][col] !== MAT_EMPTY) continue;
      let shouldFall = material === MAT_MAGMA || ((material === MAT_DIRT || material === MAT_GRASS) && row > GRID_ROWS * 0.68);
      if (material === MAT_STONE) {
        let support = 0;
        if (col > 0 && terrainGrid[row][col - 1] !== MAT_EMPTY) support++;
        if (col < GRID_COLS - 1 && terrainGrid[row][col + 1] !== MAT_EMPTY) support++;
        if (row > 0 && terrainGrid[row - 1][col] !== MAT_EMPTY) support++;
        shouldFall = support < 2;
      }
      if (shouldFall && terrainParticles.length < MAX_TERRAIN_PARTICLES) {
        const removed = clearTerrainCell(col, row);
        spawnTerrainParticle(col * CELL_SIZE + CELL_SIZE / 2, row * CELL_SIZE + CELL_SIZE / 2, removed === MAT_GRASS ? MAT_DIRT : removed, col * CELL_SIZE, row * CELL_SIZE + 10, 0.3, removed === MAT_MAGMA ? 160 : 0);
      }
    }
  }
}

function updateTerrainParticles() {
  const spatialHash = buildParticleSpatialHash();
  for (let i = terrainParticles.length - 1; i >= 0; i--) {
    const particle = terrainParticles[i];
    if (particle.material === MAT_MAGMA) {
      particle.temperature -= 0.55;
      if (particle.temperature <= 0) {
        particle.material = MAT_STONE;
        particle.idleFrames = 0;
      }
    }

    particle.vy += 0.2;
    particle.vx *= particle.material === MAT_MAGMA ? 0.985 : 0.94;
    particle.vy *= 0.985;
    resolveParticleNeighbors(particle, spatialHash);

    let nextX = particle.x + particle.vx;
    let nextY = particle.y + particle.vy;
    if (nextX < PARTICLE_SIZE) {
      nextX = PARTICLE_SIZE;
      particle.vx *= -0.35;
    }
    if (nextX > WORLD_WIDTH - PARTICLE_SIZE) {
      nextX = WORLD_WIDTH - PARTICLE_SIZE;
      particle.vx *= -0.35;
    }
    if (nextY > WORLD_HEIGHT - PARTICLE_SIZE) {
      nextY = WORLD_HEIGHT - PARTICLE_SIZE;
      particle.vy *= -0.25;
      particle.idleFrames += 2;
    }

    if (isSolidWorld(nextX, nextY + PARTICLE_SIZE / 2.5)) {
      particle.vx *= -0.25;
      particle.vy *= -0.2;
      particle.idleFrames += 3;
    } else {
      particle.x = nextX;
      particle.y = nextY;
      if (abs(particle.vx) < 0.06 && abs(particle.vy) < 0.12) particle.idleFrames++;
      else particle.idleFrames = 0;
    }

    if (particle.idleFrames > 45 && particle.material !== MAT_MAGMA) {
      if (settleTerrainParticle(particle)) terrainParticles.splice(i, 1);
    }
  }
  if (terrainParticles.length > MAX_TERRAIN_PARTICLES) terrainParticles.splice(0, terrainParticles.length - MAX_TERRAIN_PARTICLES);
}

function buildParticleSpatialHash() {
  const hash = new Map();
  for (const particle of terrainParticles) {
    const key = particleHashKey(particle.x, particle.y);
    if (!hash.has(key)) hash.set(key, []);
    hash.get(key).push(particle);
  }
  return hash;
}

function resolveParticleNeighbors(particle, hash) {
  const col = floor(particle.x / 12);
  const row = floor(particle.y / 12);
  for (let y = row - 1; y <= row + 1; y++) {
    for (let x = col - 1; x <= col + 1; x++) {
      const bucket = hash.get(x + "," + y);
      if (!bucket) continue;
      for (const other of bucket) {
        if (other === particle) continue;
        const dx = particle.x - other.x;
        const dy = particle.y - other.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0 && d2 < 36) {
          const d = sqrt(d2);
          const push = (6 - d) * 0.45;
          particle.x += dx / d * push;
          particle.y += dy / d * push;
          particle.vx = (particle.vx + other.vx) * 0.45;
          particle.vy = (particle.vy + other.vy) * 0.45;
        }
      }
    }
  }
}

function particleHashKey(x, y) {
  return floor(x / 12) + "," + floor(y / 12);
}

function isHotMagmaParticle(entity) {
  return entity && entity.material === MAT_MAGMA && (entity.temperature === undefined || entity.temperature > LAVA_DAMAGE_MIN_TEMP);
}

function settleTerrainParticle(particle) {
  let col = worldToGridX(particle.x);
  let row = worldToGridY(particle.y);
  const offsets = [[0, 0], [0, -1], [-1, 0], [1, 0], [-1, -1], [1, -1]];
  for (const offset of offsets) {
    const c = col + offset[0];
    const r = row + offset[1];
    if (isGridInside(c, r) && terrainGrid[r][c] === MAT_EMPTY && !gridCellOverlapsTank(c, r)) {
      terrainGrid[r][c] = particle.material;
      terrainStaticCount++;
      paintTerrainCell(c, r, particle.material);
      return true;
    }
  }
  return true;
}

function gridCellOverlapsTank(col, row) {
  const cellLeft = col * CELL_SIZE;
  const cellRight = cellLeft + CELL_SIZE;
  const cellTop = row * CELL_SIZE;
  const cellBottom = cellTop + CELL_SIZE;
  for (const tank of tanks) {
    if (!tank || !tank.sprite || tank.sprite.removed) continue;
    const visualBounds = getTankVisualBounds(tank, 8);
    const bounds = {
      left: min(visualBounds.left, tank.sprite.x - TANK_WIDTH / 2 - 10),
      right: max(visualBounds.right, tank.sprite.x + TANK_WIDTH / 2 + 10),
      top: min(visualBounds.top, tank.sprite.y - TANK_HEIGHT / 2 - 10),
      bottom: max(visualBounds.bottom, tank.sprite.y + TANK_HEIGHT / 2 + 10)
    };
    if (cellRight >= bounds.left && cellLeft <= bounds.right && cellBottom >= bounds.top && cellTop <= bounds.bottom) return true;
  }
  return false;
}

function drawTerrainParticles() {
  noStroke();
  const viewWidth = width / renderCameraZoom;
  const viewHeight = height / renderCameraZoom;
  for (const particle of terrainParticles) {
    if (particle.x < renderCameraX - 20 || particle.x > renderCameraX + viewWidth + 20 || particle.y < renderCameraY - 20 || particle.y > renderCameraY + viewHeight + 20) continue;
    if (particle.material === MAT_MAGMA) fill(255, random(70, 150), 28, 220);
    else fill(getMaterialColor(particle.material, worldToGridX(particle.x), worldToGridY(particle.y)));
    rect(particle.x - PARTICLE_SIZE / 2, particle.y - PARTICLE_SIZE / 2, PARTICLE_SIZE, PARTICLE_SIZE);
  }
}

function drawTerrainChunks() {
  rectMode(CENTER);
  stroke(30, 24, 20, 110);
  strokeWeight(1);
  const viewWidth = width / renderCameraZoom;
  const viewHeight = height / renderCameraZoom;
  for (const chunk of terrainChunks) {
    if (chunk.x < renderCameraX - 30 || chunk.x > renderCameraX + viewWidth + 30 || chunk.y < renderCameraY - 30 || chunk.y > renderCameraY + viewHeight + 30) continue;
    if (chunk.material === MAT_MAGMA) fill(255, random(70, 140), 28, 230);
    else fill(getMaterialColor(chunk.material, worldToGridX(chunk.x), worldToGridY(chunk.y)));
    push();
    translate(chunk.x, chunk.y);
    rotate(chunk.angle);
    rect(0, 0, chunk.size, chunk.size * 0.82, 2);
    pop();
  }
  noStroke();
  rectMode(CORNER);
}

function updateTanks() {
  for (const tank of tanks) tank.updatePhysics();
}

function updateCamera() {
  let targetWorldX = getActiveTank() ? getActiveTank().sprite.x : cameraTargetX;
  let targetWorldY = getActiveTank() ? getActiveTank().sprite.y : cameraTargetY;
  let targetZoom = CAMERA_NORMAL_ZOOM;
  if (cameraMode === "intro" && cameraIntroTimer > 0) {
    targetZoom = CAMERA_INTRO_ZOOM;
    const introElapsed = CAMERA_INTRO_FRAMES - cameraIntroTimer;
    const introTank = introElapsed < 45 || introElapsed >= 135 ? tanks[0] : tanks[1];
    if (introTank) {
      targetWorldX = introTank.sprite.x;
      targetWorldY = introTank.sprite.y - 25;
    }
    cameraIntroTimer--;
    if (cameraIntroTimer <= 0) {
      cameraMode = "tank";
      gameMessage = players[activePlayerIndex].username + " turn";
    }
  } else if (cameraMode === "projectile" && currentProjectile) {
    targetWorldX = currentProjectile.sprite.x;
    targetWorldY = currentProjectile.sprite.y;
  } else if (cameraMode === "beam" && activeBeam) {
    const beamTank = tanks[activeBeam.playerIndex];
    if (beamTank) {
      targetWorldX = lerp(beamTank.sprite.x, cameraTargetX, 0.45);
      targetWorldY = lerp(beamTank.sprite.y, cameraTargetY, 0.45);
    } else {
      targetWorldX = cameraTargetX;
      targetWorldY = cameraTargetY;
    }
  } else if (cameraMode === "impact" && cameraHoldFrames > 0) {
    targetWorldX = cameraTargetX;
    targetWorldY = cameraTargetY;
    cameraHoldFrames--;
  } else if (cameraMode === "impact") {
    const nextTank = tanks[activePlayerIndex === 0 ? 1 : 0];
    if (nextTank) {
      targetWorldX = nextTank.sprite.x;
      targetWorldY = nextTank.sprite.y;
    }
  } else {
    cameraMode = "tank";
  }
  cameraZoom = lerp(cameraZoom, targetZoom, CAMERA_ZOOM_LERP);
  const viewWidth = width / cameraZoom;
  const viewHeight = height / cameraZoom;
  const targetX = constrain(targetWorldX - viewWidth / 2, 0, max(0, WORLD_WIDTH - viewWidth));
  const targetY = constrain(targetWorldY - viewHeight / 2, 0, max(0, WORLD_HEIGHT - viewHeight));
  cameraX = lerp(cameraX, targetX, CAMERA_LERP);
  cameraY = lerp(cameraY, targetY, CAMERA_LERP);
  updateMouseWorldPosition();
}

function isIntroCinematicActive() {
  return cameraMode === "intro" && cameraIntroTimer > 0;
}

function isSolidWorld(x, y) {
  return isSolidGrid(worldToGridX(x), worldToGridY(y));
}

function isSolidGrid(col, row) {
  return isGridInside(col, row) && terrainGrid[row][col] !== MAT_EMPTY;
}

function isGridInside(col, row) {
  return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
}

function worldToGridX(x) {
  return floor(constrain(x, 0, WORLD_WIDTH - 1) / CELL_SIZE);
}

function worldToGridY(y) {
  return floor(constrain(y, 0, WORLD_HEIGHT - 1) / CELL_SIZE);
}

function findSurfaceY(x) {
  const col = worldToGridX(x);
  for (let row = 0; row < GRID_ROWS; row++) {
    if (terrainGrid[row][col] !== MAT_EMPTY) return row * CELL_SIZE;
  }
  return WORLD_HEIGHT - 20;
}

function calculateGroundAngle(x) {
  const leftY = findSurfaceY(constrain(x - 24, 0, WORLD_WIDTH - 1));
  const rightY = findSurfaceY(constrain(x + 24, 0, WORLD_WIDTH - 1));
  return constrain(atan2(rightY - leftY, 48), -24, 24);
}

function updateMouseWorldPosition() {
  mouseWorldX = mouseX / cameraZoom + cameraX;
  mouseWorldY = mouseY / cameraZoom + cameraY;
}

function updateMouseAim() {
  if (getActivePlayer().isAI || currentProjectile || (turnResolving && !activeBeam) || mouseY > height - 95) return;
  const tank = getActiveTank();
  if (!tank) return;
  const angle = atan2((tank.sprite.y - 9) - mouseWorldY, mouseWorldX - tank.sprite.x);
  const weapon = activeBeam ? activeBeam.weapon : getSelectedActiveWeapon();
  if (weapon && weapon.id === "melt_laser") playerAngles[activePlayerIndex] = normalizeAimAngle(angle);
  else if (weapon && weapon.id === "rail_slug") playerAngles[activePlayerIndex] = constrain(angle, 0, 180);
  else playerAngles[activePlayerIndex] = constrain(angle, 5, 175);
}

function rotateActiveAim(delta, weapon) {
  if (weapon && weapon.id === "melt_laser") playerAngles[activePlayerIndex] = normalizeAimAngle(playerAngles[activePlayerIndex] + delta);
  else if (weapon && weapon.id === "rail_slug") playerAngles[activePlayerIndex] = constrain(playerAngles[activePlayerIndex] + delta, 0, 180);
  else playerAngles[activePlayerIndex] = constrain(playerAngles[activePlayerIndex] + delta, 5, 175);
}

function normalizeAimAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

function addVisualEffect(effect) {
  visualEffects.push(effect);
  if (visualEffects.length > MAX_EFFECTS) visualEffects.shift();
}

function addExplosionSpriteEffect(x, y, size, life) {
  addVisualEffect({ type: "spriteExplosion", x: x, y: y, size: size, life: life, maxLife: life });
}

function addImpactBurstParticles(x, y, radius, weapon) {
  const count = constrain(floor(radius * 0.45), 12, 42);
  const baseColor = weapon && weapon.id === "rail_slug" ? color(105, 240, 255) : color(255, 170, 70);
  for (let i = 0; i < count; i++) {
    const angle = random(360);
    const speed = random(1.2, weapon && weapon.id === "tank_death" ? 8.5 : 5.5);
    addVisualEffect({
      type: "spark",
      x: x,
      y: y,
      vx: cos(angle) * speed,
      vy: sin(angle) * speed - random(0.2, 1.8),
      size: random(3, 8),
      color: baseColor,
      life: floor(random(18, 34)),
      maxLife: 34
    });
  }
}

function addBeamTraceParticles(x1, y1, x2, y2, sparkColor, count) {
  for (let i = 0; i < count; i++) {
    const t = random();
    addVisualEffect({
      type: "spark",
      x: lerp(x1, x2, t),
      y: lerp(y1, y2, t),
      vx: random(-0.8, 0.8),
      vy: random(-0.8, 0.8),
      size: random(2, 5),
      color: sparkColor,
      life: floor(random(10, 18)),
      maxLife: 18
    });
  }
}

function updateVisualEffects() {
  for (let i = visualEffects.length - 1; i >= 0; i--) {
    const effect = visualEffects[i];
    if (effect.type === "spark") {
      effect.vy += 0.12;
      effect.vx *= 0.96;
      effect.vy *= 0.96;
      effect.x += effect.vx;
      effect.y += effect.vy;
    }
    effect.life--;
    if (effect.life <= 0) visualEffects.splice(i, 1);
  }
}

function drawVisualEffects() {
  for (const effect of visualEffects) {
    const alpha = effect.life / effect.maxLife;
    if (effect.type === "muzzle") {
      noStroke();
      fill(255, 220, 120, 220 * alpha);
      circle(effect.x, effect.y, 24 * alpha);
    } else if (effect.type === "laser") {
      stroke(effect.color || color(80, 230, 255), 230 * alpha);
      strokeWeight(effect.weight || 4);
      line(effect.x1, effect.y1, effect.x2, effect.y2);
      stroke(255, 255, 255, 180 * alpha);
      strokeWeight(1);
      line(effect.x1, effect.y1, effect.x2, effect.y2);
    } else if (effect.type === "spriteExplosion") {
      drawExplosionSpriteFrame(effect, alpha);
    } else if (effect.type === "lightning") {
      stroke(160, 210, 255, 230 * alpha);
      strokeWeight(5 * alpha + 1);
      noFill();
      beginShape();
      for (const point of effect.points) vertex(point.x, point.y);
      endShape();
    } else if (effect.type === "smoke") {
      noStroke();
      fill(150, 135, 110, 80 * alpha);
      circle(effect.x, effect.y, effect.size * (1 + (1 - alpha)));
    } else if (effect.type === "spark") {
      noStroke();
      const sparkColor = effect.color || color(255, 190, 80);
      fill(red(sparkColor), green(sparkColor), blue(sparkColor), 230 * alpha);
      circle(effect.x, effect.y, effect.size * alpha);
    }
  }
}

function drawExplosionSpriteFrame(effect, alpha) {
  const availableFrames = explosionImages.filter(img => img && img.width > 0);
  if (availableFrames.length === 0) {
    noStroke();
    fill(255, 148, 64, 170 * alpha);
    circle(effect.x, effect.y, effect.size * (1.1 - alpha * 0.35));
    fill(255, 236, 160, 190 * alpha);
    circle(effect.x, effect.y, effect.size * 0.45);
    return;
  }
  const progress = 1 - alpha;
  const frameIndex = constrain(floor(progress * availableFrames.length), 0, availableFrames.length - 1);
  const img = availableFrames[frameIndex];
  tint(255, 255 * alpha);
  imageMode(CENTER);
  image(img, effect.x, effect.y, effect.size, effect.size);
  noTint();
}

function getWeaponOutwardForce(weapon) {
  if (weapon.id === "heavy_bomb") return 5.8;
  if (weapon.id === "wind_cutter") return 8.5;
  if (weapon.id === "needle_shot") return 2.8;
  if (weapon.id === "flare_round") return 2.2;
  return max(2.5, weapon.damage * 0.11);
}

function getTerrainExplosionOptions(weapon) {
  return {
    weaponId: weapon.id,
    dirtOnly: weapon.id === "flare_round",
    createMagma: weapon.id === "heavy_bomb" || weapon.id === "melt_laser",
    particleSpawnChance: weapon.id === "flare_round" ? 0.35 : undefined
  };
}

function pushTankFromBlast(tank, x, y, force) {
  if (!tank) return;
  const dx = tank.sprite.x - x;
  const dy = tank.sprite.y - y;
  const d = max(1, sqrt(dx * dx + dy * dy));
  tank.vx += dx / d * force;
  tank.vy += dy / d * force - force * 0.35;
}

function createWindCutterEffect(x, y, weapon) {
  for (const particle of terrainParticles) {
    const dx = particle.x - x;
    const dy = particle.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 0 && d2 < 17000) {
      const d = sqrt(d2);
      particle.vx += dx / d * 8;
      particle.vy += dy / d * 8;
      particle.idleFrames = 0;
    }
  }
  for (const tank of tanks) pushTankFromBlast(tank, x, y, 8);
  addVisualEffect({ type: "laser", x1: x - 90, y1: y, x2: x + 90, y2: y, life: 14, maxLife: 14, color: color(190, 235, 255), weight: 2 });
}

function createClusterBurstEffect(x, y, shooterIndex, weapon) {
  turnResolving = true;
  for (let i = 0; i < 5; i++) {
    const angle = i * 72 + random(-14, 14);
    const bx = x + cos(angle) * random(22, 52);
    const by = y + sin(angle) * random(10, 36);
    const radius = weapon.radius * 0.58;
    const cx = constrain(bx, 0, WORLD_WIDTH);
    const cy = constrain(by, 0, WORLD_HEIGHT);
    explosions.push(new Explosion(cx, cy, radius));
    createTerrainExplosion(cx, cy, radius, 3.2, { weaponId: "cluster_burst", particleSpawnChance: 0.45 });
    applyExplosionDamage(cx, cy, weapon, shooterIndex);
  }
  playSound("explosion");
  setTimeout(function () {
    if (scene === "game") switchToNextTurn();
  }, 1800);
}

function createStormMortarEffect(x, y, weapon, shooterIndex, hitTank) {
  const points = [];
  let lx = x + random(-40, 40);
  for (let ly = max(0, y - 320); ly < min(WORLD_HEIGHT, y + 180); ly += random(22, 42)) {
    lx += random(-40, 40);
    points.push({ x: lx, y: ly });
  }
  if (hitTank) {
    points.push({ x: hitTank.sprite.x, y: hitTank.sprite.y - TANK_HEIGHT * 0.5 });
    applyDirectTankDamage(hitTank, shooterIndex, max(14, ceil(weapon.damage * 0.45)), "lightning");
    pushTankFromBlast(hitTank, x, y, 5.8);
  }
  carveLightningPath(points, 16);
  addVisualEffect({ type: "lightning", points: points, life: 22, maxLife: 22 });
}

function carveLightningPath(points, radius) {
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1];
    const current = points[i];
    const length = dist(previous.x, previous.y, current.x, current.y);
    const steps = max(1, ceil(length / (CELL_SIZE * 0.9)));
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      carveTerrainDisk(lerp(previous.x, current.x, t), lerp(previous.y, current.y, t), radius, MAT_EMPTY, 0.08);
    }
  }
}

function createRailSlugEffect(projectile, x, y) {
  const startX = projectile.owner.sprite.x;
  const startY = projectile.owner.sprite.y - 9;
  const angle = atan2(projectile.vy, projectile.vx);
  const beam = traceRailSlug(startX, startY, angle, RAIL_SLUG_RANGE, projectile.owner.playerIndex);
  carveRailSlugTunnel(startX, startY, beam.x, beam.y);
  addVisualEffect({ type: "laser", x1: startX, y1: startY, x2: beam.x, y2: beam.y, life: 18, maxLife: 18, color: color(80, 240, 255), weight: 4 });
}

function createMeltLaserEffect(projectile, x, y, weapon) {
  const start = getMuzzlePosition(projectile.owner, playerAngles[projectile.owner.playerIndex]);
  addVisualEffect({ type: "laser", x1: start.x, y1: start.y, x2: x, y2: y, life: 10, maxLife: 10, color: color(255, 88, 32), weight: 7 });
}

function carveTerrainDisk(x, y, radius, replacement, spawnChance) {
  const gridRadius = ceil(radius / CELL_SIZE);
  const centerCol = worldToGridX(x);
  const centerRow = worldToGridY(y);
  for (let rowOffset = -gridRadius; rowOffset <= gridRadius; rowOffset++) {
    for (let colOffset = -gridRadius; colOffset <= gridRadius; colOffset++) {
      if (colOffset * colOffset + rowOffset * rowOffset > gridRadius * gridRadius) continue;
      const col = centerCol + colOffset;
      const row = centerRow + rowOffset;
      if (!isGridInside(col, row) || terrainGrid[row][col] === MAT_EMPTY) continue;
      const removed = clearTerrainCell(col, row);
      if (random() < spawnChance) spawnTerrainParticle(col * CELL_SIZE, row * CELL_SIZE, removed === MAT_GRASS ? MAT_DIRT : removed, x, y, 3, removed === MAT_MAGMA ? 120 : 0);
    }
  }
}

function drawSkyBackground() {
  const skyGradient = drawingContext.createLinearGradient(0, 0, 0, height);
  skyGradient.addColorStop(0, "#1f4468");
  skyGradient.addColorStop(0.58, "#5f5a6b");
  skyGradient.addColorStop(1, "#f29a60");
  drawingContext.fillStyle = skyGradient;
  drawingContext.fillRect(0, 0, width, height);
  noStroke();
  fill(255, 232, 160, 210);
  circle(820, 92, 72);
  fill(255, 255, 255, 120);
  for (const star of stars) circle(star.x, star.y, star.size);
  for (const cloud of clouds) {
    fill(255, 255, 255, cloud.alpha);
    ellipse(cloud.x, cloud.y, cloud.w, cloud.h);
    ellipse(cloud.x + cloud.w * 0.32, cloud.y + 5, cloud.w * 0.72, cloud.h * 0.78);
    ellipse(cloud.x - cloud.w * 0.35, cloud.y + 7, cloud.w * 0.62, cloud.h * 0.72);
  }
}

function drawMenuVideoLayer() {
  if (introVideoReady && !introVideoFailed) {
    tint(255, 90);
    image(introVideo, 0, 0, width, height);
    noTint();
  }
  fill(10, 18, 31, 120);
  rect(0, 0, width, height);
}

function createSkyObjects() {
  clouds = [];
  for (let i = 0; i < 8; i++) {
    clouds.push({ x: random(width), y: random(60, 260), w: random(80, 150), h: random(24, 42), speed: random(0.12, 0.38), alpha: random(75, 130) });
  }
  stars = [];
  for (let i = 0; i < 45; i++) stars.push({ x: random(width), y: random(20, 230), size: random(1, 2.6) });
}

function updateSky() {
  for (const cloud of clouds) {
    cloud.x += cloud.speed;
    if (cloud.x - cloud.w > width) cloud.x = -cloud.w;
  }
}

function drawMenuFallbackMotion() {
  noStroke();
  for (let i = 0; i < 9; i++) {
    fill(255, 210, 124, 18);
    circle((frameCount * 0.6 + i * 135) % (width + 100) - 50, 120 + sin(frameCount * 0.8 + i * 34) * 54, 90 + i * 7);
  }
}

function setupPlayers() {
  players = [
    createPlayer("Player 1", false, "Azure", "Falcon"),
    createPlayer("CPU-Ranger", true, "Shadow", "Ranger")
  ];
  autoSelectLoadouts();
}

function createPlayer(username, isAI, theme, tankName) {
  return {
    username: username,
    isAI: isAI,
    tankTheme: theme,
    themeColor: color(TANK_THEMES[theme]),
    tankName: tankName,
    loadout: getDefaultLoadoutIds()
  };
}

function applySetupDefaults() {
  players[0].username = players[0].username.trim() || "Player 1";
  players[1].isAI = matchSettings.mode === "solo";
  if (matchSettings.mode === "solo") {
    players[1].username = "CPU-Ranger";
    players[1].tankTheme = "Shadow";
    players[1].tankName = "Ranger";
  } else {
    players[1].username = players[1].username.trim() || "Player 2";
    players[1].isAI = false;
  }
  for (const player of players) player.themeColor = color(TANK_THEMES[player.tankTheme]);
}

function autoSelectLoadouts() {
  for (const player of players) {
    if (!player.loadout || player.loadout.length !== 3) player.loadout = getDefaultLoadoutIds();
  }
}

function getDefaultLoadoutIds() {
  return weapons.slice(0, 3).map(w => w.id || w.name);
}

function changeSetupValue(direction) {
  if (setupSelection === 0) {
    matchSettings.mode = matchSettings.mode === "solo" ? "duel" : "solo";
    if (matchSettings.mode === "solo") players[1].username = "CPU-Ranger";
    else if (players[1].username === "CPU-Ranger") players[1].username = "Player 2";
  } else if (setupSelection === 1) {
    const options = [1, 2, 3];
    matchSettings.roundsToWin = cycleValue(matchSettings.roundsToWin, options, direction);
  } else if (setupSelection === 2) {
    const options = ["easy", "medium", "hard"];
    matchSettings.difficulty = cycleValue(matchSettings.difficulty, options, direction);
  } else if (setupSelection === 3) {
    const options = maps.map(m => m.id);
    matchSettings.mapId = cycleValue(matchSettings.mapId, options, direction);
  } else if (setupSelection === 4) {
    matchSettings.mapSize = cycleValue(matchSettings.mapSize, ["small", "medium", "large"], direction);
  }
}

function changeCustomValue(direction) {
  const player = players[customPlayerIndex];
  if (player.isAI && matchSettings.mode === "solo") return;
  if (customSelection === 0) {
    const themes = Object.keys(TANK_THEMES);
    player.tankTheme = cycleValue(player.tankTheme, themes, direction);
    player.themeColor = color(TANK_THEMES[player.tankTheme]);
  } else if (customSelection === 1) {
    const callsigns = ["Falcon", "Ranger", "Comet", "Viper", "Bulwark"];
    player.tankName = cycleValue(player.tankName, callsigns, direction);
  } else if (customSelection >= 2 && customSelection <= 4) {
    const slot = customSelection - 2;
    selectLoadoutWeapon(customPlayerIndex, slot, direction);
  }
}

function selectLoadoutWeapon(playerIndex, slot, direction) {
  const player = players[playerIndex];
  const ids = weapons.map(w => w.id || w.name);
  let next = player.loadout[slot];
  for (let attempts = 0; attempts < ids.length; attempts++) {
    next = cycleValue(next, ids, direction);
    if (!player.loadout.includes(next) || player.loadout[slot] === next) {
      player.loadout[slot] = next;
      return;
    }
  }
}

function getSetupValueText(index) {
  if (index === 0) return getModeLabel();
  if (index === 1) return "Best of " + (matchSettings.roundsToWin * 2 - 1);
  if (index === 2) return DIFFICULTIES[matchSettings.difficulty].label;
  if (index === 3) return getSelectedMap().name;
  if (index === 4) return titleCase(matchSettings.mapSize);
  if (index === 5) return (editingNameField === 5 ? "> " : "") + (players[0].username || "Player 1");
  if (index === 6) return matchSettings.mode === "solo" ? "CPU-Ranger" : (editingNameField === 6 ? "> " : "") + (players[1].username || "Player 2");
  return "Next";
}

function getModeLabel() {
  return matchSettings.mode === "solo" ? "Solo Command" : "Local Duel";
}

function getSelectedMap() {
  return maps.find(m => m.id === matchSettings.mapId) || maps[0] || DEFAULT_MAPS[0];
}

function getMapSizeProfile() {
  return MAP_SIZE_PROFILES[matchSettings.mapSize] || MAP_SIZE_PROFILES.medium;
}

function createEmptyMatchStats() {
  return {
    roundNumber: 1,
    playerRoundWins: [0, 0],
    shotsFired: [0, 0],
    shotsHit: [0, 0],
    damageDealt: [0, 0],
    damageTaken: [0, 0],
    kills: [0, 0],
    deaths: [0, 0],
    roundsWon: [0, 0],
    roundsLost: [0, 0]
  };
}

function getActivePlayer() {
  return players[activePlayerIndex];
}

function getOpponentPlayer() {
  return players[activePlayerIndex === 0 ? 1 : 0];
}

function getActiveTank() {
  return tanks[activePlayerIndex];
}

function getOpponentTank() {
  return tanks[activePlayerIndex === 0 ? 1 : 0];
}

function getActiveLoadout() {
  return players[activePlayerIndex].loadout.map(id => getWeaponById(id));
}

function getSelectedActiveWeapon() {
  const loadout = getActiveLoadout();
  return loadout[selectedWeaponIndexes[activePlayerIndex]] || loadout[0];
}

function getWeaponById(id) {
  return weapons.find(w => (w.id || w.name) === id) || weapons[0] || DEFAULT_WEAPONS[0];
}

function randomWind() {
  const maxWind = DIFFICULTIES[matchSettings.difficulty].windMax * (getSelectedMap().windMultiplier || 1);
  return round(random(-maxWind, maxWind));
}

function windLabel() {
  if (wind === 0) return "calm";
  return abs(wind) + (wind > 0 ? " ->" : " <-");
}

function loadLeaderboard() {
  try {
    leaderboard = JSON.parse(localStorage.getItem(LEADERBOARD_KEY)) || [];
  } catch (error) {
    leaderboard = [];
  }
}

function saveLeaderboard() {
  localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(leaderboard));
}

function resetLeaderboard() {
  leaderboard = [];
  saveLeaderboard();
}

function updateLeaderboard(winnerIndex) {
  for (let i = 0; i < players.length; i++) {
    if (players[i].isAI) continue;
    const record = getLeaderboardRecord(players[i].username);
    const won = i === winnerIndex;
    record.matchesPlayed++;
    record.matchesWon += won ? 1 : 0;
    record.matchesLost += won ? 0 : 1;
    record.roundsWon += matchStats.roundsWon[i];
    record.roundsLost += matchStats.roundsLost[i];
    record.kills += matchStats.kills[i];
    record.deaths += matchStats.deaths[i];
    record.totalDamageDealt += matchStats.damageDealt[i];
    record.totalDamageTaken += matchStats.damageTaken[i];
    record.shotsFired += matchStats.shotsFired[i];
    record.shotsHit += matchStats.shotsHit[i];
    deriveLeaderboardRates(record);
  }
  saveLeaderboard();
}

function getLeaderboardRecord(username) {
  let record = leaderboard.find(row => row.username === username);
  if (!record) {
    record = {
      username: username,
      matchesPlayed: 0,
      matchesWon: 0,
      matchesLost: 0,
      roundsWon: 0,
      roundsLost: 0,
      kills: 0,
      deaths: 0,
      totalDamageDealt: 0,
      totalDamageTaken: 0,
      shotsFired: 0,
      shotsHit: 0,
      winRate: 0,
      killDeathRatio: 0,
      accuracy: 0
    };
    leaderboard.push(record);
  }
  return record;
}

function deriveLeaderboardRates(record) {
  record.winRate = record.matchesWon / max(1, record.matchesPlayed) * 100;
  record.killDeathRatio = record.kills / max(1, record.deaths);
  record.accuracy = record.shotsHit / max(1, record.shotsFired) * 100;
}

function getSortedLeaderboard() {
  for (const row of leaderboard) deriveLeaderboardRates(row);
  return leaderboard.slice().sort((a, b) => b.matchesWon - a.matchesWon || b.winRate - a.winRate || b.killDeathRatio - a.killDeathRatio);
}

function formatPercent(value) {
  return nf(value, 1, 0) + "%";
}

function setupIntroVideo() {
  try {
    introVideo = createVideo(["assets/intro.mp4"], function () {
      introVideoReady = true;
      if (scene === "menu") playIntroVideo();
    });
    introVideo.hide();
    introVideo.volume(0);
    introVideo.elt.muted = true;
    introVideo.elt.loop = true;
    introVideo.elt.addEventListener("error", function () {
      introVideoFailed = true;
      introVideoReady = false;
    });
  } catch (error) {
    introVideoFailed = true;
    introVideoReady = false;
  }
}

function playIntroVideo() {
  if (!introVideo || introVideoFailed || scene !== "menu") return;
  try {
    introVideo.elt.loop = true;
    const playPromise = introVideo.elt.play();
    if (playPromise && playPromise.catch) {
      playPromise.catch(function () {
        introVideoFailed = true;
        introVideoReady = false;
      });
    }
  } catch (error) {
    introVideoFailed = true;
  }
}

function hideIntroVideo() {
  if (!introVideo) return;
  try {
    introVideo.elt.pause();
    introVideo.elt.currentTime = 0;
  } catch (error) {
    introVideoFailed = true;
  }
}

function tryLoadSound(name, path) {
  try {
    sounds[name] = loadSound(path, function () {}, function () {
      sounds[name] = null;
    });
  } catch (error) {
    sounds[name] = null;
  }
}

function setupOptionalSounds() {
  tryLoadSound("fire", "assets/fire.wav");
  tryLoadSound("explosion", "assets/explosion.wav");
  tryLoadSound("hit", "assets/hit.wav");
  tryLoadSound("gameover", "assets/gameover.wav");
}

function startAudioIfNeeded() {
  if (audioReady) return;
  audioReady = true;
  try {
    userStartAudio();
  } catch (error) {
    audioReady = false;
  }
}

function playSound(name) {
  const sound = sounds[name];
  if (sound && sound.isLoaded && sound.isLoaded()) {
    sound.play();
    return;
  }
  playFallbackSound(name);
}

function playFallbackSound(name) {
  if (!audioReady) return;
  const oscillator = new p5.Oscillator(name === "explosion" ? "sawtooth" : "triangle");
  const envelope = new p5.Envelope();
  const startFrequency = name === "fire" ? 180 : name === "hit" ? 90 : name === "gameover" ? 120 : 70;
  const endFrequency = name === "gameover" ? 45 : 35;
  envelope.setADSR(0.01, 0.08, 0.05, 0.18);
  envelope.setRange(name === "explosion" ? 0.24 : 0.13, 0);
  oscillator.freq(startFrequency);
  oscillator.amp(envelope);
  oscillator.start();
  oscillator.freq(endFrequency, 0.22);
  envelope.play();
  setTimeout(function () {
    oscillator.stop();
    oscillator.dispose();
  }, 360);
}

function clearBattleSprites() {
  if (currentProjectile) {
    currentProjectile.remove();
    currentProjectile = null;
  }
  for (const tank of tanks) tank.remove();
  for (const explosion of explosions) explosion.remove();
  tanks = [];
  explosions = [];
}

function cycleValue(current, options, direction) {
  let index = options.indexOf(current);
  if (index < 0) index = 0;
  return options[wrapIndex(index + direction, options.length)];
}

function wrapIndex(index, length) {
  return (index + length) % length;
}

function titleCase(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isMouseInRect(x, y, w, h) {
  return mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
}

class Tank {
  constructor(playerIndex, x, tankColor) {
    this.playerIndex = playerIndex;
    this.health = MAX_HEALTH;
    this.lastDamage = 0;
    this.vx = 0;
    this.vy = 0;
    this.bodyAngle = 0;
    this.destroyed = false;
    this.sprite = new Sprite(x, findSurfaceY(x) - TANK_HEIGHT / 2 - 2, TANK_WIDTH, TANK_HEIGHT, "static");
    this.sprite.color = tankColor;
    this.sprite.stroke = color(28, 36, 40);
    this.sprite.layer = 2;
    this.sprite.visible = false;
  }

  remove() {
    if (this.sprite && !this.sprite.removed) this.sprite.remove();
  }

  move(dx) {
    this.vx += dx * 0.16;
    this.vx = constrain(this.vx, -3.4, 3.4);
  }

  updatePhysics() {
    this.vx *= 0.84;
    const isGrounded = this.collidesAt(this.sprite.x, this.sprite.y + 0.5);
    if (isGrounded) {
      this.vy = 0;
    } else {
      this.vy += TANK_GRAVITY;
      this.vy = min(this.vy, 8);
    }

    let nextX = constrain(this.sprite.x + this.vx, TANK_WIDTH / 2, WORLD_WIDTH - TANK_WIDTH / 2);
    if (this.collidesAt(nextX, this.sprite.y)) {
      let climbed = false;
      for (let step = 1; step <= 30; step++) {
        if (!this.collidesAt(nextX, this.sprite.y - step)) {
          this.sprite.y -= step;
          climbed = true;
          break;
        }
      }
      if (!climbed) {
        nextX = this.sprite.x;
        this.vx = 0;
      }
    }
    this.sprite.x = nextX;

    let nextY = this.sprite.y + this.vy;
    if (this.collidesAt(this.sprite.x, nextY)) {
      if (this.vy > 0) {
        while (this.collidesAt(this.sprite.x, nextY) && nextY > 0) nextY -= 0.1;
      } else if (this.vy < 0) {
        while (this.collidesAt(this.sprite.x, nextY) && nextY < WORLD_HEIGHT) nextY += 0.5;
      }
      this.vy = 0;
    }
    this.sprite.y = constrain(nextY, 20, WORLD_HEIGHT - TANK_HEIGHT / 2);
    this.resolveTerrainBurial();
    this.bodyAngle = lerp(this.bodyAngle, calculateGroundAngle(this.sprite.x), 0.16);
    this.applyLavaContactDamage();
  }

  resolveTerrainBurial() {
    if (this.isEmbeddedAt(this.sprite.x, this.sprite.y)) {
      let resolved = false;
      for (let step = 1; step <= 90; step++) {
        if (!this.isEmbeddedAt(this.sprite.x, this.sprite.y - step)) {
          this.sprite.y -= step;
          this.vy = 0;
          resolved = true;
          break;
        }
      }
      if (!resolved) this.snapToSurface();
    }

    const surfaceY = findSurfaceY(this.sprite.x);
    if (this.sprite.y > surfaceY + 90) this.snapToSurface();
  }

  snapToSurface() {
    let safeY = findSurfaceY(this.sprite.x) - TANK_HEIGHT / 2 - 6;
    for (let attempts = 0; attempts < 140 && this.isEmbeddedAt(this.sprite.x, safeY); attempts++) {
      safeY -= 1;
    }
    this.sprite.y = constrain(safeY, 20, WORLD_HEIGHT - TANK_HEIGHT / 2);
    this.vy = 0;
  }

  isEmbeddedAt(x, y) {
    const left = worldToGridX(x - TANK_WIDTH / 2 + 8);
    const right = worldToGridX(x + TANK_WIDTH / 2 - 8);
    const top = worldToGridY(y - TANK_HEIGHT / 2 + 8);
    const bottom = worldToGridY(y + TANK_HEIGHT / 2 - 8);
    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) {
        if (isSolidGrid(col, row)) return true;
      }
    }
    return false;
  }

  applyLavaContactDamage() {
    if (frameCount % LAVA_DAMAGE_INTERVAL !== 0 || scene !== "game") return;
    const left = this.sprite.x - TANK_WIDTH / 2 - 6;
    const right = this.sprite.x + TANK_WIDTH / 2 + 6;
    const top = this.sprite.y - TANK_HEIGHT / 2;
    const bottom = this.sprite.y + TANK_HEIGHT / 2 + 12;
    let touchingLava = false;
    for (const particle of terrainParticles) {
      if (isHotMagmaParticle(particle) && particle.x >= left && particle.x <= right && particle.y >= top && particle.y <= bottom) {
        touchingLava = true;
        break;
      }
    }
    if (!touchingLava) {
      for (const chunk of terrainChunks) {
        if (isHotMagmaParticle(chunk) && chunk.x >= left && chunk.x <= right && chunk.y >= top && chunk.y <= bottom) {
          touchingLava = true;
          break;
        }
      }
    }
  if (!touchingLava) return;
  this.health = max(0, this.health - LAVA_DAMAGE_AMOUNT);
    if (this.health <= 0) {
      createTankDeathExplosion(this, this.playerIndex === 0 ? 1 : 0);
      queueEndRound(this.playerIndex === 0 ? 1 : 0);
    }
  }

  collidesAt(x, y) {
    const left = worldToGridX(x - TANK_WIDTH / 2 + 4);
    const right = worldToGridX(x + TANK_WIDTH / 2 - 4);
    const top = worldToGridY(y - TANK_HEIGHT / 2 + 3);
    const bottom = worldToGridY(y + TANK_HEIGHT / 2);
    if (bottom >= GRID_ROWS - 1) return true;
    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) {
        if (isSolidGrid(col, row)) return true;
      }
    }
    return false;
  }
}

class Projectile {
  constructor(x, y, angle, power, weapon, owner) {
    this.weapon = weapon;
    this.owner = owner;
    const speed = power * 0.16 * weapon.speedMultiplier;
    this.vx = cos(angle) * speed;
    this.vy = -sin(angle) * speed * (weapon.arcBoost || 1);
    this.windResistance = weapon.windResistance || 1;
    this.life = 0;
    this.penetration = weapon.id === "needle_shot" ? 8 : 0;
    this.sprite = new Sprite(x, y, 12);
    this.sprite.collider = "kinematic";
    this.sprite.color = color(245, 221, 99);
    this.sprite.stroke = color(74, 54, 25);
    this.sprite.layer = 4;
    // Hide the default circle; drawProjectileSprite() draws the Kenney bullet
    // image in its place. Position is still updated via this.sprite.x/y.
    this.sprite.visible = false;
  }

  update() {
    this.life++;
    this.vy += GRAVITY;
    this.vx += wind * WIND_FORCE * this.windResistance;
    this.sprite.x += this.vx;
    this.sprite.y += this.vy;
    if (this.life % 3 === 0) addVisualEffect({ type: "smoke", x: this.sprite.x, y: this.sprite.y, size: 12, life: 24, maxLife: 24 });
  }

  remove() {
    if (this.sprite && !this.sprite.removed) this.sprite.remove();
  }
}

class Explosion {
  constructor(x, y, radius) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.age = 0;
    this.life = 30;
    this.finished = false;
    this.sprite = new Sprite(x, y, radius * 0.4);
    this.sprite.collider = "none";
    this.sprite.color = color(255, 166, 64, 120);
    this.sprite.layer = 3;
  }

  update() {
    this.age++;
    const progress = this.age / this.life;
    this.sprite.diameter = lerp(this.radius * 0.4, this.radius * 1.6, progress);
    if (this.age >= this.life) {
      this.finished = true;
      this.remove();
    }
  }

  draw() {
    const progress = this.age / this.life;
    noFill();
    strokeWeight(4);
    stroke(255, 226, 126, 220 * (1 - progress));
    circle(this.x, this.y, lerp(8, this.radius * 2, progress));
    stroke(255, 92, 53, 180 * (1 - progress));
    circle(this.x, this.y, lerp(22, this.radius * 1.4, progress));
  }

  remove() {
    if (this.sprite && !this.sprite.removed) this.sprite.remove();
  }
}
