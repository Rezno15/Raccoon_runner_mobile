/* ========================================
   RACCOON RUNNER - GAME ENGINE
   ======================================== */

// Canvas setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Set canvas resolution
function resizeCanvas() {
    const container = canvas.parentElement;
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Get display dimensions
function getDisplaySize() {
    const rect = canvas.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
}

// ========================================
// GAME STATE
// ========================================

const GameState = {
    MENU: 'menu',
    PLAYING: 'playing',
    GAME_OVER: 'gameOver'
};

let state = GameState.MENU;
let score = 0;
let highScore = localStorage.getItem('raccoonRunner_highScore') || 0;
let gameTime = 0;
let lastTime = 0;

// Difficulty settings
const difficulty = {
    baseSpeed: 280,
    currentSpeed: 280,
    maxSpeed: 800,
    speedIncreaseRate: 0.02,
    baseSpawnInterval: 2000,
    minSpawnInterval: 600,
    spawnIntervalDecrease: 15,
    currentSpawnInterval: 2000
};

// ========================================
// LIFELIKE RACCOON CHARACTER
// ========================================

const raccoon = {
    x: 100,
    y: 0,
    width: 70,
    height: 50,
    groundY: 0,
    velocityY: 0,
    jumpForce: -650,
    gravity: 1600,
    isJumping: false,
    isDucking: false,
    duckHeight: 25,
    normalHeight: 50,

    // Animation properties
    runCycle: 0,
    breatheCycle: 0,
    tailWag: 0,

    // Leg positions for smooth animation
    frontLegAngle: 0,
    backLegAngle: 0,

    init(displaySize) {
        this.groundY = displaySize.height - 100;
        this.y = this.groundY;
    },

    jump() {
        if (!this.isJumping && !this.isDucking) {
            this.velocityY = this.jumpForce;
            this.isJumping = true;
        }
    },

    duck(ducking) {
        if (!this.isJumping) {
            this.isDucking = ducking;
            this.height = ducking ? this.duckHeight : this.normalHeight;
            if (ducking) {
                this.y = this.groundY + (this.normalHeight - this.duckHeight);
            } else {
                this.y = this.groundY;
            }
        }
    },

    update(dt) {
        // Apply gravity
        if (this.isJumping) {
            this.velocityY += this.gravity * dt;
            this.y += this.velocityY * dt;

            if (this.y >= this.groundY) {
                this.y = this.groundY;
                this.velocityY = 0;
                this.isJumping = false;
            }
        }

        // Smooth running animation
        const speedFactor = difficulty.currentSpeed / difficulty.baseSpeed;
        this.runCycle += dt * 12 * speedFactor;
        this.breatheCycle += dt * 3;
        this.tailWag += dt * 8;

        // Calculate leg angles for running
        this.frontLegAngle = Math.sin(this.runCycle) * 0.6;
        this.backLegAngle = Math.sin(this.runCycle + Math.PI) * 0.6;
    },

    draw(ctx) {
        ctx.save();

        const x = this.x;
        const y = this.y;
        const w = this.width;
        const h = this.height;

        // Body bob while running
        const bodyBob = this.isJumping ? 0 : Math.sin(this.runCycle * 2) * 2;
        const breathe = Math.sin(this.breatheCycle) * 1;

        // === TAIL (behind body) ===
        ctx.save();
        const tailBaseX = x - 5;
        const tailBaseY = y + h * 0.4 + bodyBob;
        const tailWave = Math.sin(this.tailWag) * 0.3;

        // Tail - bushy striped tail
        ctx.translate(tailBaseX, tailBaseY);
        ctx.rotate(-0.8 + tailWave);

        // Draw tail segments with stripes
        for (let i = 0; i < 5; i++) {
            const segmentY = -i * 8;
            const segmentWidth = 12 - i * 1.5;
            ctx.fillStyle = i % 2 === 0 ? '#4a4a4a' : '#2a2a2a';
            ctx.beginPath();
            ctx.ellipse(0, segmentY, segmentWidth, 5, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        // === BACK LEGS ===
        if (!this.isDucking) {
            ctx.save();
            ctx.fillStyle = '#3d3d3d';

            // Back left leg
            ctx.save();
            ctx.translate(x + 12, y + h - 5 + bodyBob);
            ctx.rotate(this.isJumping ? -0.5 : this.backLegAngle);
            ctx.fillRect(-4, 0, 8, 18);
            // Paw
            ctx.fillStyle = '#2a2a2a';
            ctx.beginPath();
            ctx.ellipse(0, 18, 6, 4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // Back right leg
            ctx.save();
            ctx.translate(x + 22, y + h - 5 + bodyBob);
            ctx.rotate(this.isJumping ? -0.3 : -this.backLegAngle);
            ctx.fillStyle = '#3d3d3d';
            ctx.fillRect(-4, 0, 8, 18);
            ctx.fillStyle = '#2a2a2a';
            ctx.beginPath();
            ctx.ellipse(0, 18, 6, 4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.restore();
        }

        // === BODY ===
        const bodyY = y + bodyBob;

        if (this.isDucking) {
            // Flattened crouching body
            ctx.fillStyle = '#5a5a5a';
            ctx.beginPath();
            ctx.ellipse(x + w / 2, bodyY + h / 2, w / 2 + 5, h / 2, 0, 0, Math.PI * 2);
            ctx.fill();

            // Fur texture
            ctx.fillStyle = '#4a4a4a';
            ctx.beginPath();
            ctx.ellipse(x + w / 2 - 10, bodyY + h / 2, 15, 8, -0.2, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // Main body - oval shape
            ctx.fillStyle = '#5a5a5a';
            ctx.beginPath();
            ctx.ellipse(x + w / 2 - 5, bodyY + h / 2 + 5, w / 2 - 5 + breathe, h / 2 - 5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Lighter belly
            ctx.fillStyle = '#7a7a7a';
            ctx.beginPath();
            ctx.ellipse(x + w / 2, bodyY + h / 2 + 10, w / 3, h / 4, 0, 0, Math.PI * 2);
            ctx.fill();

            // Darker back stripe
            ctx.fillStyle = '#3a3a3a';
            ctx.beginPath();
            ctx.ellipse(x + w / 2 - 10, bodyY + h / 3, w / 3, 6, -0.2, 0, Math.PI * 2);
            ctx.fill();
        }

        // === FRONT LEGS ===
        if (!this.isDucking) {
            ctx.save();
            ctx.fillStyle = '#4a4a4a';

            // Front left leg
            ctx.save();
            ctx.translate(x + w - 25, y + h - 5 + bodyBob);
            ctx.rotate(this.isJumping ? 0.5 : this.frontLegAngle);
            ctx.fillRect(-4, 0, 8, 16);
            ctx.fillStyle = '#2a2a2a';
            ctx.beginPath();
            ctx.ellipse(0, 16, 5, 3, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // Front right leg
            ctx.save();
            ctx.translate(x + w - 15, y + h - 5 + bodyBob);
            ctx.rotate(this.isJumping ? 0.3 : -this.frontLegAngle);
            ctx.fillStyle = '#4a4a4a';
            ctx.fillRect(-4, 0, 8, 16);
            ctx.fillStyle = '#2a2a2a';
            ctx.beginPath();
            ctx.ellipse(0, 16, 5, 3, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.restore();
        }

        // === HEAD ===
        const headX = x + w - 20;
        const headY = bodyY + (this.isDucking ? h / 2 - 8 : 5);
        const headTilt = this.isJumping ? 0.1 : Math.sin(this.runCycle) * 0.05;

        ctx.save();
        ctx.translate(headX, headY);
        ctx.rotate(headTilt);

        // Head shape
        ctx.fillStyle = '#5a5a5a';
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 15, 0.1, 0, Math.PI * 2);
        ctx.fill();

        // Ears
        ctx.fillStyle = '#4a4a4a';
        // Left ear
        ctx.beginPath();
        ctx.ellipse(-12, -12, 6, 9, -0.4, 0, Math.PI * 2);
        ctx.fill();
        // Right ear
        ctx.beginPath();
        ctx.ellipse(8, -14, 6, 9, 0.4, 0, Math.PI * 2);
        ctx.fill();

        // Inner ears
        ctx.fillStyle = '#8a7a7a';
        ctx.beginPath();
        ctx.ellipse(-12, -11, 3, 5, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(8, -13, 3, 5, 0.4, 0, Math.PI * 2);
        ctx.fill();

        // Face mask - white part
        ctx.fillStyle = '#e0e0e0';
        ctx.beginPath();
        ctx.ellipse(5, 2, 12, 10, 0.1, 0, Math.PI * 2);
        ctx.fill();

        // Eye masks - black patches (raccoon's signature look)
        ctx.fillStyle = '#1a1a1a';
        // Left eye mask
        ctx.beginPath();
        ctx.ellipse(-4, -2, 8, 6, -0.2, 0, Math.PI * 2);
        ctx.fill();
        // Right eye mask
        ctx.beginPath();
        ctx.ellipse(10, -2, 8, 6, 0.2, 0, Math.PI * 2);
        ctx.fill();

        // Eyes - white with pupils
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-3, -2, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(9, -2, 4, 0, Math.PI * 2);
        ctx.fill();

        // Pupils - looking forward
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(-1, -2, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(11, -2, 2, 0, Math.PI * 2);
        ctx.fill();

        // Eye shine
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-2, -3, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(10, -3, 1, 0, Math.PI * 2);
        ctx.fill();

        // Nose
        ctx.fillStyle = '#1a1a1a';
        ctx.beginPath();
        ctx.ellipse(15, 5, 5, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Nose highlight
        ctx.fillStyle = '#3a3a3a';
        ctx.beginPath();
        ctx.ellipse(14, 4, 2, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Whiskers
        ctx.strokeStyle = '#888888';
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(12, 6 + i * 3);
            ctx.lineTo(25, 4 + i * 4);
            ctx.stroke();
        }

        ctx.restore();
        ctx.restore();
    },

    getHitbox() {
        const padding = 10;
        return {
            x: this.x + padding,
            y: this.y + padding,
            width: this.width - padding * 2,
            height: this.height - padding * 2
        };
    }
};

// ========================================
// OBSTACLES - TRASHCANS AND NET TRAPS
// ========================================

const ObstacleType = {
    TRASHCAN: 'trashcan',
    BIRD: 'bird'
};

let obstacles = [];
let lastSpawnTime = 0;
let lastObstacleType = null;

function createObstacle(displaySize) {
    let type;
    if (lastObstacleType === ObstacleType.TRASHCAN) {
        type = Math.random() < 0.6 ? ObstacleType.BIRD : ObstacleType.TRASHCAN;
    } else if (lastObstacleType === ObstacleType.BIRD) {
        type = Math.random() < 0.6 ? ObstacleType.TRASHCAN : ObstacleType.BIRD;
    } else {
        type = Math.random() < 0.5 ? ObstacleType.TRASHCAN : ObstacleType.BIRD;
    }

    lastObstacleType = type;
    const groundY = displaySize.height - 100;

    if (type === ObstacleType.TRASHCAN) {
        return {
            type: type,
            x: displaySize.width + 50,
            y: groundY - 5, // Lowered to sit on ground (prevents ducking)
            width: 50,
            height: 55,
            passed: false
        };
    } else {
        // Swooping eagle - spawns high, swoops down low
        return {
            type: type,
            // Start higher up - from top of screen
            x: displaySize.width + 50,
            y: groundY - 300, // Start very high (sky)
            targetY: groundY - 30, // Adjusted for larger bird: Hits standing, safe for ducking
            startX: displaySize.width + 50,
            startY: groundY - 300, // Explicit start Y for curve calculation
            width: 90, // Larger bird (was 70)
            height: 60, // Taller bird (was 45)
            passed: false,
            wingCycle: 0
        };
    }
}

function canSpawnObstacle(displaySize) {
    if (obstacles.length === 0) return true;

    const lastObstacle = obstacles[obstacles.length - 1];
    const reactionTime = 0.4;
    const actionDuration = 0.6;
    const minGap = difficulty.currentSpeed * (reactionTime + actionDuration);
    const actualGap = displaySize.width + 50 - lastObstacle.x;

    return actualGap >= minGap;
}

function ensurePassable() {
    if (obstacles.length < 2) return;

    const last = obstacles[obstacles.length - 1];
    const secondLast = obstacles[obstacles.length - 2];
    const gap = last.x - secondLast.x - secondLast.width;
    const minActionGap = 150;

    if (gap < minActionGap && last.type !== secondLast.type) {
        last.type = secondLast.type;
        const displaySize = getDisplaySize();
        const groundY = displaySize.height - 100;

        if (last.type === ObstacleType.TRASHCAN) {
            last.y = groundY - 5;
            last.width = 50;
            last.height = 55;
        } else {
            last.y = groundY - 300;
            last.targetY = groundY - 30;
            last.startX = displaySize.width + 50;
            last.startY = groundY - 300;
            last.width = 90;
            last.height = 60;
        }
    }
}

function drawTrashcan(ctx, obstacle) {
    const x = obstacle.x;
    const y = obstacle.y;
    const w = obstacle.width;
    const h = obstacle.height;

    // Simple 2D trash can
    // Main body
    ctx.fillStyle = '#5a6a7a';
    ctx.beginPath();
    ctx.moveTo(x + 5, y + h);
    ctx.lineTo(x + 2, y + 12);
    ctx.lineTo(x + w - 2, y + 12);
    ctx.lineTo(x + w - 5, y + h);
    ctx.closePath();
    ctx.fill();

    // Darker side
    ctx.fillStyle = '#4a5a6a';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h);
    ctx.lineTo(x + w / 2, y + 12);
    ctx.lineTo(x + w - 2, y + 12);
    ctx.lineTo(x + w - 5, y + h);
    ctx.closePath();
    ctx.fill();

    // Lid
    ctx.fillStyle = '#3a4a5a';
    ctx.fillRect(x - 2, y + 8, w + 4, 8);

    // Handle on lid
    ctx.fillStyle = '#2a3a4a';
    ctx.fillRect(x + w / 2 - 6, y, 12, 10);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 4, 4, 0, Math.PI * 2);
    ctx.fill();

    // Ridges
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
        const ridgeY = y + 20 + i * 10;
        ctx.beginPath();
        ctx.moveTo(x + 5, ridgeY);
        ctx.lineTo(x + w - 5, ridgeY);
        ctx.stroke();
    }

    // Trash poking out
    ctx.fillStyle = '#8B7355';
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 10);
    ctx.lineTo(x + 18, y - 5);
    ctx.lineTo(x + 24, y + 8);
    ctx.closePath();
    ctx.fill();
}

function drawBird(ctx, obstacle) {
    const x = obstacle.x;
    const y = obstacle.y;
    const w = obstacle.width;
    const h = obstacle.height;

    // Update wing cycle based on speed for fast flapping
    const wingCycle = (Date.now() / 80) % (Math.PI * 2);
    const wingOffset = Math.sin(wingCycle) * 15;

    // Eagle colors
    const featherColor = '#4e342e'; // Dark brown
    const headColor = '#f5f5f5';    // White head (Bald Eagle)
    const beakColor = '#ffca28';    // Yellow beak

    // Wings - large spread
    ctx.fillStyle = featherColor;

    // Back wing (behind body)
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h / 2);
    ctx.lineTo(x + w + 10, y - 20 + wingOffset); // Wing tip
    ctx.quadraticCurveTo(x + w / 2 + 20, y + h / 2 + 10, x + w / 2, y + h / 2 + 5);
    ctx.fill();

    // Body (Main feathers)
    ctx.fillStyle = featherColor;
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + 5, y + h / 2 + 5, w / 2 - 5, h / 3, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Tail feathers (fan shape)
    ctx.fillStyle = '#ffffff'; // White tail
    ctx.beginPath();
    ctx.moveTo(x + w - 5, y + h / 2);
    ctx.lineTo(x + w + 15, y + h / 2 - 5);
    ctx.lineTo(x + w + 15, y + h / 2 + 10);
    ctx.lineTo(x + w - 5, y + h / 2 + 5);
    ctx.fill();

    // White Head (Bald Eagle feature) - scaled position
    ctx.fillStyle = headColor;
    ctx.beginPath();
    ctx.ellipse(x + 18, y + h / 2 - 2, 18, 14, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Neck feathers transition
    ctx.beginPath();
    ctx.moveTo(x + 28, y + h / 2 - 12);
    for (let i = 0; i < 6; i++) {
        ctx.lineTo(x + 35 - i * 3, y + h / 2 - 10 + i * 5);
        ctx.lineTo(x + 28, y + h / 2 - 8 + i * 5);
    }
    ctx.fill();

    // Beak (Yellow, hooked)
    ctx.fillStyle = beakColor;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + h / 2 - 6);
    ctx.quadraticCurveTo(x - 12, y + h / 2, x - 12, y + h / 2 + 10); // Hook
    ctx.lineTo(x + 5, y + h / 2 + 4);
    ctx.fill();

    // Eye (Fierce look)
    ctx.fillStyle = '#000'; // Eye outline
    ctx.beginPath();
    ctx.ellipse(x + 12, y + h / 2 - 5, 4, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffca28'; // Yellow iris
    ctx.beginPath();
    ctx.ellipse(x + 12, y + h / 2 - 5, 2.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000'; // Pupil
    ctx.beginPath();
    ctx.arc(x + 12, y + h / 2 - 5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Brow ridge (angry look)
    ctx.fillStyle = headColor;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + h / 2 - 9);
    ctx.lineTo(x + 18, y + h / 2 - 8);
    ctx.lineTo(x + 15, y + h / 2 - 5);
    ctx.fill();

    // Front wing (closest to viewer)
    ctx.fillStyle = '#5d4037'; // Slightly lighter for contrast
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 5, y + h / 2);
    ctx.lineTo(x + w - 5, y - 25 + wingOffset); // Wing tip
    ctx.quadraticCurveTo(x + w / 2 + 10, y + h / 2 + 10, x + w / 2 - 5, y + h / 2 + 5);
    ctx.fill();

    // Talons (extended for grabbing)
    ctx.fillStyle = beakColor;
    const talonY = y + h - 5 + Math.sin(wingCycle) * 3;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#e6b000';

    // Talon 1
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 5, y + h / 2 + 10);
    ctx.lineTo(x + w / 2 - 10, talonY);
    ctx.stroke();

    // Talon 2
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 5, y + h / 2 + 10);
    ctx.lineTo(x + w / 2, talonY + 2);
    ctx.stroke();
}

// ========================================
// SIMPLE 2D BACKGROUND
// ========================================

let backgroundOffset = 0;

function drawBackground(ctx, displaySize, dt) {
    const width = displaySize.width;
    const height = displaySize.height;

    // Solid night sky
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, width, height * 0.5);

    // Simple moon
    ctx.fillStyle = '#f0f0e8';
    ctx.beginPath();
    ctx.arc(width - 70, 50, 30, 0, Math.PI * 2);
    ctx.fill();

    // Few simple stars
    ctx.fillStyle = '#ffffff';
    const starPositions = [[50, 30], [150, 60], [300, 25], [450, 55], [600, 35], [750, 50]];
    for (const [sx, sy] of starPositions) {
        ctx.beginPath();
        ctx.arc(sx % width, sy, 2, 0, Math.PI * 2);
        ctx.fill();
    }

    // Simple building silhouettes (flat 2D)
    ctx.fillStyle = '#12121f';
    const buildings = [
        { x: 0, w: 80, h: 120 },
        { x: 90, w: 60, h: 80 },
        { x: 160, w: 100, h: 150 },
        { x: 280, w: 70, h: 100 },
        { x: 360, w: 90, h: 130 },
        { x: 470, w: 60, h: 90 },
        { x: 550, w: 110, h: 140 },
        { x: 680, w: 80, h: 110 },
        { x: 780, w: 100, h: 160 },
    ];

    for (const b of buildings) {
        const bx = (b.x - backgroundOffset * 0.1) % (width + 200);
        ctx.fillRect(bx, height * 0.5 - b.h + 50, b.w, b.h + 50);

        // Simple windows
        ctx.fillStyle = '#3a3a4a';
        for (let wy = 0; wy < b.h - 30; wy += 25) {
            for (let wx = 10; wx < b.w - 10; wx += 20) {
                ctx.fillRect(bx + wx, height * 0.5 - b.h + 60 + wy, 12, 15);
            }
        }
        ctx.fillStyle = '#12121f';
    }

    // Ground / Alley floor
    ctx.fillStyle = '#2d2d3d';
    ctx.fillRect(0, height - 100, width, 100);

    // Ground line
    ctx.strokeStyle = '#4a4a5a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, height - 100);
    ctx.lineTo(width, height - 100);
    ctx.stroke();

    // Simple scrolling ground details
    ctx.fillStyle = '#252535';
    const groundOffset = backgroundOffset % 200;
    for (let i = -1; i < width / 200 + 1; i++) {
        const dx = i * 200 - groundOffset;
        // Crack
        ctx.strokeStyle = '#1a1a2a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dx + 50, height - 95);
        ctx.lineTo(dx + 60, height - 50);
        ctx.stroke();

        // Small debris/rocks
        ctx.fillStyle = '#3a3a4a';
        ctx.beginPath();
        ctx.arc(dx + 100, height - 30, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(dx + 150, height - 25, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    // Update background offset
    if (state === GameState.PLAYING) {
        backgroundOffset += difficulty.currentSpeed * dt;
    }
}

// ========================================
// COLLISION DETECTION
// ========================================

function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
        rect1.x + rect1.width > rect2.x &&
        rect1.y < rect2.y + rect2.height &&
        rect1.y + rect1.height > rect2.y;
}

function getObstacleHitbox(obstacle) {
    const padding = 8;
    return {
        x: obstacle.x + padding,
        y: obstacle.y + padding,
        width: obstacle.width - padding * 2,
        height: obstacle.height - padding * 2
    };
}

// ========================================
// GAME LOOP
// ========================================

function update(dt) {
    if (state !== GameState.PLAYING) return;

    gameTime += dt;

    difficulty.currentSpeed = Math.min(
        difficulty.maxSpeed,
        difficulty.baseSpeed + (gameTime * difficulty.speedIncreaseRate * difficulty.baseSpeed)
    );

    difficulty.currentSpawnInterval = Math.max(
        difficulty.minSpawnInterval,
        difficulty.baseSpawnInterval - (gameTime * difficulty.spawnIntervalDecrease)
    );

    document.getElementById('speed').textContent = (difficulty.currentSpeed / difficulty.baseSpeed).toFixed(1) + 'x';

    raccoon.update(dt);

    const displaySize = getDisplaySize();
    const now = Date.now();

    if (now - lastSpawnTime > difficulty.currentSpawnInterval && obstacles.length < 3) {
        if (canSpawnObstacle(displaySize)) {
            obstacles.push(createObstacle(displaySize));
            ensurePassable();
            lastSpawnTime = now;
        }
    }

    const raccoonHitbox = raccoon.getHitbox();

    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obstacle = obstacles[i];
        obstacle.x -= difficulty.currentSpeed * dt;

        // Update bird Swooping trajectory
        if (obstacle.type === ObstacleType.BIRD) {
            // Calculate progress (0 to 1) as it approaches raccoon (x = 100)
            // It should reach lowest point around x = 100 + obstacle width
            const currentX = obstacle.x;
            const targetX = 100; // Raccoon X position

            // Simple quadratic curve for swoop
            // parabola: y = a(x-h)^2 + k
            // vertex (h, k) is at (targetX, targetY)
            const h = targetX + 50; // Lowest point at raccoon
            const k = obstacle.targetY;

            // Adjust 'a' to make it start at correct spawn height
            const startX = obstacle.startX;
            const startY = obstacle.startY || (k - 115); // Approximate start Y if not set

            // Calculate a: y = a(x-h)^2 + k  ->  a = (y-k) / (x-h)^2
            const dist = startX - h;
            const a = (startY - k) / (dist * dist); // Simplified logic

            // Actually, simpler interpolation:
            // Lerp from start height to target height based on distance
            const totalDist = obstacle.startX - 100;
            const currentDist = obstacle.x - 100;

            // Normalized distance (1 at start, 0 at raccoon)
            let t = Math.max(0, currentDist / totalDist);

            // Ease out/in curve: sine wave swoop
            // y = targetY + amplitude * (1 - cos(offset))
            // Let's use a simpler quadratic dip
            // Calculate height difference from startY (high up) to targetY (low down)
            // startY is smaller than targetY, so diff will be negative
            const diff = obstacle.startY - obstacle.targetY;
            obstacle.y = obstacle.targetY + diff * Math.pow(t, 2);
        }

        const obstacleHitbox = getObstacleHitbox(obstacle);
        if (checkCollision(raccoonHitbox, obstacleHitbox)) {
            gameOver();
            return;
        }

        if (!obstacle.passed && obstacle.x + obstacle.width < raccoon.x) {
            obstacle.passed = true;
            score += 10;
            document.getElementById('score').textContent = score;
        }

        if (obstacle.x + obstacle.width < -50) {
            obstacles.splice(i, 1);
        }
    }

    score += dt * 2;
    document.getElementById('score').textContent = Math.floor(score);
}

function draw() {
    const displaySize = getDisplaySize();

    ctx.clearRect(0, 0, displaySize.width, displaySize.height);

    drawBackground(ctx, displaySize, 1 / 60);

    for (const obstacle of obstacles) {
        if (obstacle.type === ObstacleType.TRASHCAN) {
            drawTrashcan(ctx, obstacle);
        } else {
            drawBird(ctx, obstacle);
        }
    }

    raccoon.draw(ctx);
}

function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(gameLoop);
}

// ========================================
// GAME STATE MANAGEMENT
// ========================================

function startGame() {
    state = GameState.PLAYING;
    score = 0;
    gameTime = 0;
    obstacles = [];
    lastSpawnTime = 0;
    lastObstacleType = null;
    backgroundOffset = 0;

    difficulty.currentSpeed = difficulty.baseSpeed;
    difficulty.currentSpawnInterval = difficulty.baseSpawnInterval;

    const displaySize = getDisplaySize();
    raccoon.init(displaySize);
    raccoon.isJumping = false;
    raccoon.isDucking = false;
    raccoon.height = raccoon.normalHeight;
    raccoon.velocityY = 0;

    document.getElementById('score').textContent = '0';
    document.getElementById('speed').textContent = '1.0x';
    document.getElementById('startScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
}

function gameOver() {
    state = GameState.GAME_OVER;

    const finalScore = Math.floor(score);
    if (finalScore > highScore) {
        highScore = finalScore;
        localStorage.setItem('raccoonRunner_highScore', highScore);
    }

    document.getElementById('finalScore').textContent = finalScore;
    document.getElementById('highScore').textContent = 'Best: ' + highScore;
    document.getElementById('gameOverScreen').classList.remove('hidden');
}

// ========================================
// INPUT HANDLING
// ========================================

document.addEventListener('keydown', (e) => {
    if (state === GameState.PLAYING) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
            e.preventDefault();
            raccoon.jump();
        }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') {
            e.preventDefault();
            raccoon.duck(true);
        }
    }

    if (state === GameState.MENU && (e.code === 'Space' || e.code === 'Enter')) {
        startGame();
    }

    if (state === GameState.GAME_OVER && (e.code === 'Space' || e.code === 'Enter')) {
        startGame();
    }
});

document.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        raccoon.duck(false);
    }
});

// Touch controls
// Mobile Button Controls
const jumpBtn = document.getElementById('jumpBtn');
const duckBtn = document.getElementById('duckBtn');

function handleJump(e) {
    e.preventDefault(); // Prevent scrolling/zooming
    if (state === GameState.PLAYING) {
        raccoon.jump();
    } else if (state === GameState.MENU || state === GameState.GAME_OVER) {
        startGame();
    }
}

function handleDuckStart(e) {
    e.preventDefault();
    if (state === GameState.PLAYING) {
        raccoon.duck(true);
    }
}

function handleDuckEnd(e) {
    e.preventDefault(); // Prevent mouseup firing click
    raccoon.duck(false);
}

if (jumpBtn && duckBtn) {
    jumpBtn.addEventListener('touchstart', handleJump, { passive: false });
    jumpBtn.addEventListener('mousedown', handleJump);

    duckBtn.addEventListener('touchstart', handleDuckStart, { passive: false });
    duckBtn.addEventListener('mousedown', handleDuckStart);

    duckBtn.addEventListener('touchend', handleDuckEnd);
    duckBtn.addEventListener('mouseup', handleDuckEnd);
    duckBtn.addEventListener('mouseleave', handleDuckEnd);
}

// Keep canvas click for starting game only if not playing
canvas.addEventListener('click', () => {
    if (state === GameState.MENU || state === GameState.GAME_OVER) {
        startGame();
    }
});

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);

// ========================================
// INITIALIZATION
// ========================================

function init() {
    const displaySize = getDisplaySize();
    raccoon.init(displaySize);
    document.getElementById('highScore').textContent = 'Best: ' + highScore;
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

window.addEventListener('load', init);
